/*
 * converter.js
 * Walks the rendered DOM of the preview and emits LVGL C (v8.3 / v9.x).
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const SYM=H2L.SYM;
/* =====================================================================
   Converter: walks the rendered DOM and writes LVGL C
   ===================================================================== */
const INLINE=new Set(['b','i','strong','em','span','small','u','s','sub','sup','br','mark','code','a','font','abbr','time']);
function convert(doc,o){
  const win=doc.defaultView,body=doc.body,v9=o.ver==='9';
  const API={scr:v9?'lv_screen_active()':'lv_scr_act()',btn:v9?'lv_button_create':'lv_btn_create',img:v9?'lv_image_create':'lv_img_create',imgSrc:v9?'lv_image_set_src':'lv_img_set_src',imgDecl:v9?'LV_IMAGE_DECLARE':'LV_IMG_DECLARE',rm:v9?'lv_obj_remove_flag':'lv_obj_clear_flag',shx:v9?'shadow_offset_x':'shadow_ofs_x',shy:v9?'shadow_offset_y':'shadow_ofs_y'};
  const out=[],globals=[],events=new Map(),images=new Map(),fonts=new Set(),warns=new Set(),marks=[],used=new Set(),cnt={};
  const fontList=(o.fonts.length?o.fonts:[14]).slice().sort((a,b)=>a-b);
  let ind='    ';
  const P=s=>out.push(ind+s);
  const st=(v,prop,val,sel='0')=>P(`lv_obj_set_style_${prop}(${v}, ${val}, ${sel});`);
  const px=s=>parseFloat(s)||0;
  const CS=el=>win.getComputedStyle(el);
  const probe=doc.createElement('i');probe.dataset.lv='none';probe.style.display='none';body.appendChild(probe);
  function col(s){
    if(!s)return null;s=s.trim();
    if(!/^rgba?\(/.test(s)){probe.style.color='';probe.style.color=s;if(!probe.style.color)return null;s=CS(probe).color}
    const m=s.match(/rgba?\(([^)]+)\)/);if(!m){warns.add(`Color "${s}" isn't in RGB space; use hex or rgb() for it.`);return null}
    const p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};
  }
  const hex=c=>'lv_color_hex(0x'+[c.r,c.g,c.b].map(x=>Math.round(x).toString(16).padStart(2,'0')).join('').toUpperCase()+')';
  const opa=a=>a>=.999?'LV_OPA_COVER':a<=0?'LV_OPA_TRANSP':String(Math.round(a*255));
  const cstr=s=>'"'+s.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\r?\n/g,'\\n').replace(/\t/g,' ')+'"';
  const R=el=>{const r=el.getBoundingClientRect();const x=Math.round(r.left),y=Math.round(r.top);return{x,y,w:Math.round(r.right)-x,h:Math.round(r.bottom)-y}};
  const RR=r=>{const x=Math.round(r.left),y=Math.round(r.top);return{x,y,w:Math.round(r.right)-x,h:Math.round(r.bottom)-y}};
  const PFX={obj:'cont',label:'lbl',button:'btn',checkbox:'cb',checklabel:'cb',switch:'sw',slider:'slider',bar:'bar',arc:'arc',spinner:'spinner',led:'led',roller:'roller',dropdown:'dd',textarea:'ta',image:'img',symbol:'icon'};
  function name(el,kind){
    if(el&&el.id){const b='ui_'+el.id.replace(/\W/g,'_');let n=b,i=2;while(used.has(n))n=b+'_'+i++;used.add(n);globals.push(n);return{v:n,d:''}}
    const p=PFX[kind]||kind;cnt[p]=(cnt[p]||0)+1;const n=p+'_'+cnt[p];used.add(n);return{v:n,d:'lv_obj_t * '};
  }
  function origin(el){
    const r=el.getBoundingClientRect(),cs=CS(el),bd=(el===body||!v9)?0:1;
    return{x:r.left+px(cs.paddingLeft)+bd*px(cs.borderLeftWidth),y:r.top+px(cs.paddingTop)+bd*px(cs.borderTopWidth)};
  }
  function place(v,r,pEl,ctx,w,h){
    if(!ctx.flexItem){const or=origin(pEl);P(`lv_obj_set_pos(${v}, ${Math.round(r.x-or.x)}, ${Math.round(r.y-or.y)});`)}
    if(w!==null&&h!==null)P(`lv_obj_set_size(${v}, ${w}, ${h});`);
    else if(w!==null)P(`lv_obj_set_width(${v}, ${w});`);
    else if(h!==null)P(`lv_obj_set_height(${v}, ${h});`);
  }
  function nearest(fs){let best=fontList[0];for(const f of fontList)if(Math.abs(f-fs)<Math.abs(best-fs))best=f;return best}
  function text(v,cs,align){
    const c=col(cs.color);if(c){st(v,'text_color',hex(c));if(c.a<1)st(v,'text_opa',opa(c.a))}
    const fs=px(cs.fontSize),f=nearest(fs);fonts.add(f);
    st(v,'text_font','&lv_font_montserrat_'+f);
    if(Math.abs(f-fs)>=1)warns.add(`Font size ${Math.round(fs*10)/10}px uses montserrat_${f}; add size ${Math.round(fs)} to your enabled fonts for an exact match.`);
    if(+cs.fontWeight>=600)warns.add('Bold text renders at regular weight. For real bold, generate a font with the LVGL font converter and swap it in.');
    if(align){const ta=cs.textAlign;if(ta==='center')st(v,'text_align','LV_TEXT_ALIGN_CENTER');else if(ta==='right'||ta==='end')st(v,'text_align','LV_TEXT_ALIGN_RIGHT')}
    if(cs.letterSpacing!=='normal'&&Math.round(px(cs.letterSpacing)))st(v,'text_letter_space',Math.round(px(cs.letterSpacing)));
    const d=cs.textDecorationLine||'';const dd=[];if(d.includes('underline'))dd.push('LV_TEXT_DECOR_UNDERLINE');if(d.includes('line-through'))dd.push('LV_TEXT_DECOR_STRIKETHROUGH');
    if(dd.length)st(v,'text_decor',dd.join(' | '));
    if(cs.textShadow&&cs.textShadow!=='none')warns.add('text-shadow is skipped (LVGL labels have no text shadow).');
  }
  function pad(v,cs,force){
    const p=['Top','Right','Bottom','Left'].map(s=>Math.round(px(cs['padding'+s])));
    if(p.every(x=>x===p[0])){if(p[0]||force)st(v,'pad_all',p[0])}
    else ['top','right','bottom','left'].forEach((s,i)=>{if(p[i]||force)st(v,'pad_'+s,p[i])});
  }
  function radius(cs,r){
    const s=cs.borderTopLeftRadius;let v=px(s);if(s.includes('%'))v=v*Math.min(r.w,r.h)/100;
    if(v<=0)return 0;if(v*2>=Math.min(r.w,r.h)-1)return'LV_RADIUS_CIRCLE';return Math.round(v);
  }
  function hasBox(cs){const bg=col(cs.backgroundColor);return(bg&&bg.a>0)||(cs.backgroundImage&&cs.backgroundImage!=='none')||['Top','Right','Bottom','Left'].some(s=>cs['border'+s+'Style']!=='none'&&px(cs['border'+s+'Width'])>0)}
  function box(v,cs,r,themed){
    const bg=col(cs.backgroundColor),gi=cs.backgroundImage;let grad=null;
    if(gi&&gi!=='none'){
      if(/^linear-gradient/.test(gi)){
        const cols=gi.match(/rgba?\([^)]*\)/g)||[];
        if(cols.length>=2){
          const head=gi.slice(gi.indexOf('(')+1,gi.indexOf('rgb'));let dir='VER',swap=false;
          const dg=head.match(/(-?[\d.]+)deg/);
          if(dg){const a=((+dg[1]%360)+360)%360;if(a>45&&a<135)dir='HOR';else if(a>225&&a<315){dir='HOR';swap=true}else if(a<=45||a>=315)swap=true}
          else if(/to right/.test(head))dir='HOR';else if(/to left/.test(head)){dir='HOR';swap=true}else if(/to top/.test(head))swap=true;
          let a=col(cols[0]),b=col(cols[cols.length-1]);if(swap)[a,b]=[b,a];grad={a,b,dir};
          if(cols.length>2)warns.add('Gradients use their first and last color only.');
        }
      }else warns.add(/url\(/.test(gi)?'Background images are skipped. Put the picture in an <img> so it becomes lv_image.':'Only linear gradients convert; radial and conic ones are skipped.');
    }
    if(grad){st(v,'bg_color',hex(grad.a));st(v,'bg_grad_color',hex(grad.b));st(v,'bg_grad_dir','LV_GRAD_DIR_'+grad.dir);st(v,'bg_opa',opa(grad.a.a))}
    else if(bg&&bg.a>0){st(v,'bg_color',hex(bg));st(v,'bg_opa',opa(bg.a))}
    else if(themed)st(v,'bg_opa','LV_OPA_TRANSP');
    const S=['Top','Right','Bottom','Left'],bw=S.map(s=>cs['border'+s+'Style']!=='none'?Math.round(px(cs['border'+s+'Width'])):0),m=Math.max(...bw);
    if(m>0){
      const i=bw.findIndex(x=>x>0),bc=col(cs['border'+S[i]+'Color']);
      st(v,'border_width',m);if(bc){st(v,'border_color',hex(bc));if(bc.a<1)st(v,'border_opa',opa(bc.a))}
      if(bw.some(x=>x!==m)){st(v,'border_side',S.filter((s,j)=>bw[j]>0).map(s=>'LV_BORDER_SIDE_'+s.toUpperCase()).join(' | '));if(bw.some(x=>x>0&&x!==m))warns.add('Borders with different widths per side use the widest one.')}
    }else if(themed)st(v,'border_width',0);
    const rd=radius(cs,r);if(rd||themed)st(v,'radius',rd);
    const bs=cs.boxShadow;
    if(bs&&bs!=='none'){
      const parts=bs.split(/,(?![^(]*\))/);if(parts.length>1)warns.add('Only the first box-shadow of a list converts.');
      const m2=parts[0].match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?(\s+inset)?/);
      if(m2&&!m2[6]){const c=col(m2[1]);st(v,'shadow_width',Math.round(+m2[4]));if(+m2[2])st(v,API.shx,Math.round(+m2[2]));if(+m2[3])st(v,API.shy,Math.round(+m2[3]));if(m2[5]&&+m2[5])st(v,'shadow_spread',Math.round(+m2[5]));if(c){st(v,'shadow_color',hex(c));st(v,'shadow_opa',opa(c.a))}}
      else if(m2)warns.add('Inset shadows are skipped.');
    }else if(themed)st(v,'shadow_width',0);
    if(cs.outlineStyle!=='none'&&px(cs.outlineWidth)>0){const oc=col(cs.outlineColor);st(v,'outline_width',Math.round(px(cs.outlineWidth)));if(oc){st(v,'outline_color',hex(oc));if(oc.a<1)st(v,'outline_opa',opa(oc.a))}if(px(cs.outlineOffset))st(v,'outline_pad',Math.round(px(cs.outlineOffset)))}
    if(+cs.opacity<1)st(v,'opa',opa(+cs.opacity));
    if(cs.overflow.includes('hidden')&&rd)st(v,'clip_corner','true');
    if(cs.transform&&cs.transform!=='none'&&!cs.animationName.startsWith('__'))warns.add('CSS transforms are skipped; widgets keep their on-screen box.');
  }
  const varCol=(cs,n)=>{const s=cs.getPropertyValue(n).trim();return s?col(s):null};
  const accent=cs=>varCol(cs,'--on')||(cs.accentColor&&cs.accentColor!=='auto'?col(cs.accentColor):null);
  function ev(v,el,clickFlag){
    const add=(a,code)=>{const s=el.getAttribute(a);if(!s)return;const m=s.match(/^\s*([A-Za-z_]\w*)/);if(!m)return;events.set(m[1],code);if(clickFlag&&code!=='LV_EVENT_VALUE_CHANGED')P(`lv_obj_add_flag(${v}, LV_OBJ_FLAG_CLICKABLE);`),clickFlag=false;P(`lv_obj_add_event_cb(${v}, ${m[1]}, ${code}, NULL);`)};
    add('onclick','LV_EVENT_CLICKED');add('onchange','LV_EVENT_VALUE_CHANGED');add('oninput','LV_EVENT_VALUE_CHANGED');add('data-onpress','LV_EVENT_PRESSED');add('data-onlongpress','LV_EVENT_LONG_PRESSED');add('data-onrelease','LV_EVENT_RELEASED');
  }
  function common(v,el,cs,ctx,clickFlag){
    if(cs.visibility==='hidden')P(`lv_obj_add_flag(${v}, LV_OBJ_FLAG_HIDDEN);`);
    if(ctx.flexItem&&+cs.flexGrow>0)P(`lv_obj_set_flex_grow(${v}, ${Math.max(1,Math.round(+cs.flexGrow))});`);
    if(ctx.ignore)P(`lv_obj_add_flag(${v}, LV_OBJ_FLAG_IGNORE_LAYOUT);`);
    if(ctx.flexItem&&['Top','Right','Bottom','Left'].some(s=>px(cs['margin'+s])))warns.add('Margins on flex items are lost in flex mode; use gap on the parent, or switch to absolute mode.');
    ev(v,el,clickFlag);
  }
  const FA={'flex-start':'START',start:'START',normal:'START',stretch:'START',baseline:'START',left:'START',center:'CENTER','flex-end':'END',end:'END',right:'END','space-between':'SPACE_BETWEEN','space-around':'SPACE_AROUND','space-evenly':'SPACE_EVENLY'};
  function flexOn(v,cs){
    const col_=cs.flexDirection.startsWith('column'),rev=cs.flexDirection.endsWith('reverse'),wrap=cs.flexWrap!=='nowrap';
    let f='LV_FLEX_FLOW_'+(col_?'COLUMN':'ROW')+(wrap?'_WRAP':'')+(rev?'_REVERSE':'');
    P(`lv_obj_set_flex_flow(${v}, ${f});`);
    const a=x=>'LV_FLEX_ALIGN_'+(FA[x]||'START');
    P(`lv_obj_set_flex_align(${v}, ${a(cs.justifyContent)}, ${a(cs.alignItems)}, ${a(wrap?cs.alignContent:cs.alignItems)});`);
    const rg=Math.round(px(cs.rowGap)),cg=Math.round(px(cs.columnGap));st(v,'pad_row',rg);st(v,'pad_column',cg);
  }
  const isSwitch=el=>el.getAttribute('role')==='switch'||el.classList.contains('switch');
  const scrolls=cs=>/auto|scroll/.test(cs.overflowX+' '+cs.overflowY);
  /* lv_obj_remove_style_all() also removes the theme's scrollbar, so it has to be styled explicitly */
  function scrollbar(v,el,cs){
    const hor=el.scrollWidth>el.clientWidth+1,ver=el.scrollHeight>el.clientHeight+1;
    if(hor!==ver)P(`lv_obj_set_scroll_dir(${v}, ${hor?'LV_DIR_HOR':'LV_DIR_VER'});`);
    if(cs.scrollbarWidth==='none'){P(`lv_obj_set_scrollbar_mode(${v}, LV_SCROLLBAR_MODE_OFF);`);return}
    if(cs.overflowX==='scroll'||cs.overflowY==='scroll')P(`lv_obj_set_scrollbar_mode(${v}, LV_SCROLLBAR_MODE_ON);`);
    const thumb=cs.scrollbarColor&&cs.scrollbarColor!=='auto'?col((cs.scrollbarColor.match(/rgba?\([^)]*\)/)||[])[0]):null;
    const sb='LV_PART_SCROLLBAR';
    st(v,'width',4,sb);st(v,'bg_color',thumb?hex(thumb):'lv_color_hex(0x9E9E9E)',sb);st(v,'bg_opa',thumb?opa(thumb.a):'LV_OPA_COVER',sb);
    st(v,'radius','LV_RADIUS_CIRCLE',sb);st(v,'pad_right',2,sb);st(v,'pad_bottom',2,sb);
  }
  function leafText(el){
    if(!el.innerText.trim())return false;
    for(const d of el.querySelectorAll('*')){
      const t=d.tagName.toLowerCase();if(!INLINE.has(t)||d.dataset.lv||d.dataset.symbol)return false;
      if(t!=='br'&&hasBox(CS(d)))return false;
    }
    return true;
  }
  function kindOf(el,cs){
    const d=(el.dataset.lv||'').toLowerCase();
    if(d)return({none:'skip',container:'obj',btn:'button',img:'image',dd:'dropdown',cb:'checkbox'})[d]||d;
    if(el.dataset.symbol)return'symbol';
    if(cs.display==='contents')return'contents';
    const t=el.tagName.toLowerCase();
    if(['script','style','link','meta','template','br','noscript','title'].includes(t))return'skip';
    if(t==='button')return'button';
    if(t==='img')return'image';
    if(['svg','canvas','video','iframe','picture'].includes(t)){warns.add(`<${t}> can't convert; it becomes an empty box. Export it as a PNG and use <img>.`);return'obj'}
    if(t==='progress'||t==='meter')return'bar';
    if(t==='select')return el.size>1?'roller':'dropdown';
    if(t==='textarea')return'textarea';
    if(t==='input'){const ty=(el.type||'text').toLowerCase();
      if(ty==='checkbox')return isSwitch(el)?'switch':'checkbox';
      if(ty==='radio'){warns.add('Radio buttons become checkboxes; make them exclusive in your event code.');return'checkbox'}
      if(ty==='range')return'slider';if(['button','submit','reset'].includes(ty))return'button';if(ty==='hidden')return'skip';return'textarea'}
    if(t==='label'){const inp=el.querySelector('input[type=checkbox],input[type=radio]');if(inp&&!isSwitch(inp)&&el.querySelectorAll('*').length===1+el.querySelectorAll('br,b,i,span,strong,em').length)return'checklabel'}
    if(leafText(el)&&!scrolls(cs))return'label';
    return'obj';
  }
  function opts(el){
    if(el.dataset.options)return el.dataset.options.split('|');
    return[...el.querySelectorAll('option')].map(x=>x.textContent.trim());
  }
  function walk(el,pv,pEl,flex){
    for(const n of el.childNodes){
      if(n.nodeType===3){
        let t=n.textContent.replace(/\s+/g,' ').trim();if(!t)continue;
        const cs=CS(el);const tt=cs.textTransform;if(tt==='uppercase')t=t.toUpperCase();else if(tt==='lowercase')t=t.toLowerCase();
        const rg=doc.createRange();rg.selectNodeContents(n);const r=RR(rg.getBoundingClientRect());if(!r.w)continue;
        const {v,d}=name(null,'label');P(`${d}${v} = lv_label_create(${pv});`);P(`lv_label_set_text(${v}, ${cstr(t)});`);
        place(v,r,pEl,{flexItem:flex},null,null);text(v,cs,false);marks.push({r,k:'label'});out.push('');
      }else if(n.nodeType===1)emit(n,pv,pEl,flex);
    }
  }
  function emit(el,pv,pEl,flex){
    const cs=CS(el);if(cs.display==='none')return;
    const k=kindOf(el,cs);if(k==='skip')return;
    if(k==='contents'){walk(el,pv,pEl,flex);return}
    const r=R(el);
    const abs=flex&&(cs.position==='absolute'||cs.position==='fixed');
    const ctx={flexItem:flex&&!abs,ignore:abs};
    const {v,d}=name(el,k);let note=k;
    const mk=c=>P(`${d}${v} = ${c}(${pv});`);
    switch(k){
      case'label':{
        const t=el.innerText.replace(/\n{3,}/g,'\n\n').trim();mk('lv_label_create');P(`lv_label_set_text(${v}, ${cstr(t)});`);
        if(hasBox(cs)){place(v,r,pEl,ctx,r.w,r.h);text(v,cs,true);box(v,cs,r,false);pad(v,cs,false)}
        else{
          const rg=doc.createRange();rg.selectNodeContents(el);const tr=RR(rg.getBoundingClientRect());
          const single=tr.h<px(cs.fontSize)*1.9,left=!['center','right','end'].includes(cs.textAlign);
          if(single&&left)place(v,ctx.flexItem?r:tr,pEl,ctx,'LV_SIZE_CONTENT','LV_SIZE_CONTENT');
          else place(v,ctx.flexItem?r:{x:r.x,y:tr.y},pEl,ctx,r.w,'LV_SIZE_CONTENT');
          text(v,cs,true);if(+cs.opacity<1)st(v,'opa',opa(+cs.opacity));
        }
        common(v,el,cs,ctx,true);break}
      case'symbol':{
        const s=el.dataset.symbol.toUpperCase().replace(/\W/g,'_');if(!SYM[s])warns.add(`LV_SYMBOL_${s} isn't a built-in LVGL symbol name.`);
        mk('lv_label_create');P(`lv_label_set_text(${v}, LV_SYMBOL_${s});`);place(v,r,pEl,ctx,'LV_SIZE_CONTENT','LV_SIZE_CONTENT');text(v,cs,false);
        if(hasBox(cs))box(v,cs,r,false);common(v,el,cs,ctx,true);note='symbol';break}
      case'obj':{
        mk('lv_obj_create');P(`lv_obj_remove_style_all(${v});`);place(v,r,pEl,ctx,r.w,r.h);box(v,cs,r,false);pad(v,cs,false);
        if(scrolls(cs))scrollbar(v,el,cs);else P(`${API.rm}(${v}, LV_OBJ_FLAG_SCROLLABLE);`);
        const fl=o.flex&&/flex/.test(cs.display);if(fl)flexOn(v,cs);
        common(v,el,cs,ctx,false);out.push('');marks.push({r,k:'obj'});walk(el,v,el,fl);return}
      case'button':{
        mk(API.btn);place(v,r,pEl,ctx,r.w,r.h);box(v,cs,r,true);pad(v,cs,true);common(v,el,cs,ctx,false);
        const isInput=el.tagName==='INPUT';
        if(isInput||leafText(el)){const t=isInput?el.value:el.innerText.trim();const l=v+'_label';P(`lv_obj_t * ${l} = lv_label_create(${v});`);P(`lv_label_set_text(${l}, ${cstr(t)});`);P(`lv_obj_center(${l});`);text(l,cs,false);marks.push({r,k:'button'});P('')}
        else{const fl=o.flex&&/flex/.test(cs.display);if(fl)flexOn(v,cs);marks.push({r,k:'button'});out.push('');walk(el,v,el,fl)}
        return}
      case'checkbox':case'checklabel':{
        const inp=k==='checklabel'?el.querySelector('input'):el;const t=k==='checklabel'?el.innerText.trim():(el.dataset.text||'');
        mk('lv_checkbox_create');P(`lv_checkbox_set_text(${v}, ${cstr(t)});`);place(v,r,pEl,ctx,'LV_SIZE_CONTENT','LV_SIZE_CONTENT');text(v,cs,false);
        if(inp.checked)P(`lv_obj_add_state(${v}, LV_STATE_CHECKED);`);
        const a=accent(CS(inp));if(a){st(v,'bg_color',hex(a),'LV_PART_INDICATOR | LV_STATE_CHECKED');st(v,'border_color',hex(a),'LV_PART_INDICATOR | LV_STATE_CHECKED')}
        common(v,el,cs,ctx,false);if(k==='checklabel')ev(v,inp,false);note='checkbox';break}
      case'switch':{
        mk('lv_switch_create');place(v,r,pEl,ctx,r.w,r.h);
        const chk=el.checked??(el.dataset.checked!==undefined);if(chk)P(`lv_obj_add_state(${v}, LV_STATE_CHECKED);`);
        const on=accent(cs),off=varCol(cs,'--off');if(on)st(v,'bg_color',hex(on),'LV_PART_INDICATOR | LV_STATE_CHECKED');if(off)st(v,'bg_color',hex(off),'LV_PART_MAIN');
        common(v,el,cs,ctx,false);break}
      case'slider':{
        const mn=Math.round(+(el.min||el.dataset.min||0)),mx=Math.round(+(el.max||el.dataset.max||100)),val=Math.round(+(el.value||el.dataset.value||0));
        mk('lv_slider_create');{const th=el.tagName==='INPUT'?Math.round(px(cs.height))||r.h:r.h;const rs=th<r.h?{x:r.x,y:r.y+Math.round((r.h-th)/2),w:r.w,h:th}:r;place(v,rs,pEl,ctx,r.w,rs.h)}P(`lv_slider_set_range(${v}, ${mn}, ${mx});`);P(`lv_slider_set_value(${v}, ${val}, LV_ANIM_OFF);`);
        const a=accent(cs);if(a){st(v,'bg_color',hex(a),'LV_PART_INDICATOR');st(v,'bg_color',hex(a),'LV_PART_KNOB')}
        const off=varCol(cs,'--off');if(off)st(v,'bg_color',hex(off),'LV_PART_MAIN');
        common(v,el,cs,ctx,false);break}
      case'bar':{
        let mx=+(el.max||el.dataset.max||100),val=el.value!==undefined&&el.tagName!=='DIV'?+el.value:+(el.dataset.value||0);let sc=1;
        if(mx<=1){sc=100}mk('lv_bar_create');place(v,r,pEl,ctx,r.w,r.h);P(`lv_bar_set_range(${v}, 0, ${Math.round(mx*sc)});`);P(`lv_bar_set_value(${v}, ${Math.round(val*sc)}, LV_ANIM_OFF);`);
        if(el.tagName==='PROGRESS'&&!el.hasAttribute('value'))warns.add('A <progress> without value is indeterminate in HTML; it starts at 0 in LVGL.');
        const a=accent(cs);if(a)st(v,'bg_color',hex(a),'LV_PART_INDICATOR');const off=varCol(cs,'--off');if(off)st(v,'bg_color',hex(off),'LV_PART_MAIN');
        const rd=radius(cs,r);if(rd){st(v,'radius',rd,'LV_PART_MAIN');st(v,'radius',rd,'LV_PART_INDICATOR')}
        common(v,el,cs,ctx,false);break}
      case'arc':case'spinner':{
        if(k==='arc')mk('lv_arc_create');else if(v9){mk('lv_spinner_create');P(`lv_spinner_set_anim_params(${v}, ${+el.dataset.time||1000}, ${+el.dataset.arc||200});`)}else P(`${d}${v} = lv_spinner_create(${pv}, ${+el.dataset.time||1000}, ${+el.dataset.arc||60});`);
        place(v,r,pEl,ctx,r.w,r.h);
        const w=Math.round(px(cs.getPropertyValue('--w'))||px(cs.borderTopWidth));if(w){st(v,'arc_width',w,'LV_PART_MAIN');st(v,'arc_width',w,'LV_PART_INDICATOR')}
        const on=varCol(cs,'--on')||col(cs.borderTopColor),off=varCol(cs,'--off')||col(cs.borderBottomColor);
        if(off)st(v,'arc_color',hex(off),'LV_PART_MAIN');if(on)st(v,'arc_color',hex(on),'LV_PART_INDICATOR');
        if(k==='arc'){
          P(`lv_arc_set_range(${v}, ${+el.dataset.min||0}, ${el.dataset.max?+el.dataset.max:100});`);P(`lv_arc_set_value(${v}, ${+el.dataset.value||0});`);
          if(el.dataset.start&&el.dataset.end)P(`lv_arc_set_bg_angles(${v}, ${+el.dataset.start}, ${+el.dataset.end});`);
          if(el.dataset.rotation)P(`lv_arc_set_rotation(${v}, ${+el.dataset.rotation});`);
          if(el.dataset.knob==='false'){P(`lv_obj_remove_style(${v}, NULL, LV_PART_KNOB);`);P(`${API.rm}(${v}, LV_OBJ_FLAG_CLICKABLE);`)}
          else if(on)st(v,'bg_color',hex(on),'LV_PART_KNOB');
        }
        common(v,el,cs,ctx,false);marks.push({r,k});out.push('');walk(el,pv,pEl,flex);return}
      case'led':{
        mk('lv_led_create');place(v,r,pEl,ctx,r.w,r.h);const c=varCol(cs,'--on')||col(cs.backgroundColor);if(c)P(`lv_led_set_color(${v}, ${hex(c)});`);
        P(el.dataset.state==='off'?`lv_led_off(${v});`:`lv_led_on(${v});`);common(v,el,cs,ctx,true);break}
      case'roller':{
        const op=opts(el);const sel=Math.max(0,el.selectedIndex??0);mk('lv_roller_create');P(`lv_roller_set_options(${v}, ${cstr(op.join('\n'))}, LV_ROLLER_MODE_NORMAL);`);
        P(`lv_roller_set_visible_row_count(${v}, ${+el.dataset.rows||el.size||3});`);if(sel)P(`lv_roller_set_selected(${v}, ${sel}, LV_ANIM_OFF);`);
        place(v,r,pEl,ctx,r.w,null);text(v,cs,false);common(v,el,cs,ctx,false);break}
      case'dropdown':{
        const op=opts(el);const sel=el.selectedIndex||0;mk('lv_dropdown_create');P(`lv_dropdown_set_options(${v}, ${cstr(op.join('\n'))});`);if(sel>0)P(`lv_dropdown_set_selected(${v}, ${sel});`);
        place(v,r,pEl,ctx,r.w,r.h);box(v,cs,r,true);text(v,cs,false);common(v,el,cs,ctx,false);break}
      case'textarea':{
        mk('lv_textarea_create');if(el.tagName==='INPUT')P(`lv_textarea_set_one_line(${v}, true);`);
        if(el.type==='password')P(`lv_textarea_set_password_mode(${v}, true);`);
        if(el.placeholder)P(`lv_textarea_set_placeholder_text(${v}, ${cstr(el.placeholder)});`);
        P(`lv_textarea_set_text(${v}, ${cstr(el.value||'')});`);
        place(v,r,pEl,ctx,r.w,r.h);box(v,cs,r,true);text(v,cs,false);common(v,el,cs,ctx,false);break}
      case'image':{
        const src=el.getAttribute('src')||'';const base=(src.split(/[\/\\]/).pop()||'').replace(/\.[^.]*$/,'').replace(/\W/g,'_')||'image';
        const sym='img_'+base;images.set(sym,src||'(no src)');mk(API.img);P(`${API.imgSrc}(${v}, &${sym});`);place(v,r,pEl,ctx,r.w,r.h);
        if(+cs.opacity<1)st(v,'opa',opa(+cs.opacity));const rd=radius(cs,r);if(rd){st(v,'radius',rd);st(v,'clip_corner','true')}
        common(v,el,cs,ctx,true);break}
      default:{
        warns.add(`data-lv="${k}" isn't a widget this tool knows; it became a plain container.`);
        mk('lv_obj_create');P(`lv_obj_remove_style_all(${v});`);place(v,r,pEl,ctx,r.w,r.h);box(v,cs,r,false);common(v,el,cs,ctx,false);out.push('');walk(el,v,el,false);return}
    }
    marks.push({r,k:note});out.push('');
  }

  /* screen */
  const bcs=CS(body);let bbg=col(bcs.backgroundColor);if(!bbg||!bbg.a)bbg=col(CS(doc.documentElement).backgroundColor);
  P(`lv_obj_t * scr = ${API.scr};`);
  if(bbg&&bbg.a){st('scr','bg_color',hex(bbg));st('scr','bg_opa','LV_OPA_COVER')}
  if(bcs.backgroundImage&&/gradient/.test(bcs.backgroundImage))box('scr',bcs,{w:o.w,h:o.h},false);
  pad('scr',bcs,true);P(`${API.rm}(scr, LV_OBJ_FLAG_SCROLLABLE);`);
  const bfl=o.flex&&/flex/.test(bcs.display);if(bfl)flexOn('scr',bcs);out.push('');
  walk(body,'scr',body,bfl);
  probe.remove();
  while(out.length&&!out[out.length-1].trim())out.pop();

  /* files */
  const p=o.prefix,ver=v9?'9.x':'8.3',hg=p.toUpperCase()+'_H';
  const fl=[...fonts].sort((a,b)=>a-b);
  const cfile=`/**
 * ${p}.c  -  generated by HTML -> LVGL
 * Target: LVGL ${ver}, ${o.w} x ${o.h}
 *
 * Fonts used: enable these in lv_conf.h
${fl.map(f=>` *   #define LV_FONT_MONTSERRAT_${f} 1`).join('\n')}
 */
#include "${p}.h"
${images.size?'\n'+[...images].map(([s,src])=>`${API.imgDecl}(${s});   /* ${src.replace(/\*\//g,'')} -> LVGL image converter, C array named ${s} */`).join('\n')+'\n':''}${globals.length?'\n'+globals.map(g=>`lv_obj_t * ${g};`).join('\n')+'\n':''}
void ${p}_init(void)
{
${out.join('\n')}
}
`;
  const hfile=`/**
 * ${p}.h  -  generated by HTML -> LVGL (LVGL ${ver})
 * Call ${p}_init() once after lv_init() and your display/touch setup.
 */
#ifndef ${hg}
#define ${hg}

#ifdef __cplusplus
extern "C" {
#endif

#include "lvgl.h"

void ${p}_init(void);
${globals.length?'\n/* Widgets that had an id in the HTML */\n'+globals.map(g=>`extern lv_obj_t * ${g};`).join('\n')+'\n':''}${events.size?'\n/* Event handlers: implement in '+p+'_events.c */\n'+[...events.keys()].map(e=>`void ${e}(lv_event_t * e);`).join('\n')+'\n':''}
#ifdef __cplusplus
}
#endif

#endif /* ${hg} */
`;
  const efile=`/**
 * ${p}_events.c  -  event handler stubs. Fill these in; regenerating
 * ${p}.c and ${p}.h won't touch this file's contents.
 */
#include "${p}.h"
${events.size?[...events].map(([e,code])=>`
/* ${code} */
void ${e}(lv_event_t * e)
{
    lv_obj_t * obj = ${v9?'lv_event_get_target_obj(e)':'lv_event_get_target(e)'};
    LV_UNUSED(obj);
${code==='LV_EVENT_VALUE_CHANGED'?`    /* e.g. bool on = lv_obj_has_state(obj, LV_STATE_CHECKED);
       or int32_t v = lv_slider_get_value(obj); */
`:''}}`).join('\n'):'\n/* No events yet. Add onclick="my_handler" (or onchange) to an element. */'}
`;
  return{c:cfile,h:hfile,e:efile,warns:[...warns],marks,count:marks.length,fonts:fl,events:events.size,images:images.size};
}

H2L.convert=convert;
})(window.H2L=window.H2L||{});

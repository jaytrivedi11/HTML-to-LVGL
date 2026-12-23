/*
 * designer.js
 * Visual editing on top of the preview: widget palette, select, drag, resize
 * and a properties panel. The HTML source stays the single source of truth;
 * every visual change is written back into it.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const $=i=>document.getElementById(i);
const PALETTE=[
  ['Row','<div data-layout="row" style="display:flex;flex-direction:row;align-items:center;gap:8px;padding:8px;width:260px;min-height:56px"></div>'],
  ['Column','<div data-layout="column" style="display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:8px;width:150px;min-height:160px"></div>'],
  ['Stack','<div data-layout="stack" style="position:relative;width:160px;height:120px"></div>'],
  ['Label','<span>Label</span>'],
  ['Button','<button style="width:110px;height:40px;border:0;border-radius:8px;background:#2196f3;color:#ffffff">Button</button>'],
  ['Switch','<input type="checkbox" role="switch">'],
  ['Slider','<input type="range" min="0" max="100" value="50" style="width:140px">'],
  ['Bar','<progress max="100" value="40" style="width:140px;height:10px"></progress>'],
  ['Checkbox','<label><input type="checkbox"> Option</label>'],
  ['Dropdown','<select style="width:120px;height:32px;border:1px solid #c5ccd8;border-radius:6px;background:#ffffff;color:#212121"><option>One</option><option>Two</option></select>'],
  ['Text area','<input type="text" placeholder="Type here" style="width:150px;height:34px;border:1px solid #c5ccd8;border-radius:6px;background:#ffffff;color:#212121;padding:0 8px">'],
  ['Arc','<div data-lv="arc" data-value="40" style="width:110px;height:110px"></div>'],
  ['Spinner','<div data-lv="spinner" style="width:48px;height:48px"></div>'],
  ['LED','<div data-lv="led" style="width:18px;height:18px"></div>'],
  ['Icon','<span data-symbol="WIFI" style="font-size:20px"></span>'],
  ['Panel','<div style="width:140px;height:90px;border-radius:10px;background:#8893a533"></div>'],
  ['Image','<img src="logo.png" alt="" style="width:64px;height:64px">'],
];
const BOXES=/^(BODY|DIV|SECTION|HEADER|FOOTER|NAV|MAIN|ASIDE|ARTICLE|FORM|UL|OL|LI)$/;
const INLINE=/^(B|I|STRONG|EM|SMALL|U|S|SUB|SUP|BR|MARK|CODE|OPTION)$/;
let sel=-1,drag=null,undoStack=[],redoStack=[];

const doc=()=>$('pv').contentDocument;
const scale=()=>$('pv').getBoundingClientRect().width/($('pv').offsetWidth||1);
const live=()=>doc()?.body?[...doc().body.querySelectorAll('*')].filter(e=>!e.closest('#__lvov')):[];
const parse=()=>new DOMParser().parseFromString('<!DOCTYPE html><body>'+$('src-html').value,'text/html');
const serialize=d=>d.body.innerHTML.replace(/ (checked|selected|disabled|multiple)=""/g,' $1');
const selected=()=>sel<0?null:live()[sel]||null;
const styleOf=el=>doc().defaultView.getComputedStyle(el);

/* ---------- source editing ---------- */
function remember(){undoStack.push($('src-html').value);if(undoStack.length>200)undoStack.shift();redoStack=[]}
function commit(d,now){$('src-html').value=serialize(d);now?H2L.app.build():H2L.app.schedule()}
/* apply fn to the source element and to the live one, so geometry stays current between rebuilds */
function edit(i,fn){const d=parse(),s=d.body.querySelectorAll('*')[i],l=live()[i];if(!s)return;remember();fn(s);if(l)fn(l);commit(d);draw()}
function setStyle(i,props){edit(i,e=>{for(const [k,v] of Object.entries(props))e.style.setProperty(k,v)})}
function history(from,to){if(!from.length)return;to.push($('src-html').value);$('src-html').value=from.pop();H2L.app.build()}

/* ---------- picking ---------- */
function normalize(el){
  if(!el||el===doc().body||el===doc().documentElement)return null;
  const b=el.closest('button,select,label');
  if(b&&(b.tagName!=='LABEL'||(b.querySelectorAll('input').length===1&&b.querySelector('input').getAttribute('role')!=='switch')))return b;
  while(el.parentElement&&INLINE.test(el.tagName))el=el.parentElement;
  return el===doc().body?null:el;
}
function point(e){const r=$('pv').getBoundingClientRect(),s=scale();return{x:(e.clientX-r.left)/s,y:(e.clientY-r.top)/s}}
const pick=p=>normalize(doc().elementFromPoint(p.x,p.y));
function containerAt(p,skip){
  let el=doc().elementFromPoint(p.x,p.y)||doc().body;
  while(el&&el!==doc().body&&(!BOXES.test(el.tagName)||el.dataset.lv||el.dataset.symbol||(skip&&skip.contains(el))||(el.children.length===0&&el.textContent.trim())))el=el.parentElement;
  return !el||el===doc().documentElement?doc().body:el;
}
/* In "CSS flex" layout mode, flex/grid items keep flowing and are reordered; in absolute mode everything moves freely. */
const flexMode=()=>$('mode').value==='flex';
/* Rows and columns arrange their children themselves, in both layout modes. */
const lines=el=>/^(row|column)$/.test(el?.dataset.layout||'');
const isFlow=el=>{const p=el.parentElement,c=styleOf(el);return!!p&&(lines(p)||flexMode()&&/flex|grid/.test(styleOf(p).display))&&c.position!=='absolute'&&c.position!=='fixed'};
/* the sibling a flex/grid item should be inserted before */
function insertionPoint(box,p,skip){
  const column=/flex/.test(styleOf(box).display)&&styleOf(box).flexDirection.startsWith('column');
  for(const c of box.children){
    if(c===skip||c.id==='__lvov')continue;
    const r=c.getBoundingClientRect();
    if(column?p.y<r.top+r.height/2:(p.y<r.top||(p.y<=r.bottom&&p.x<r.left+r.width/2)))return c;
  }
  return null;
}

/* ---------- operations ---------- */
function freeId(tag){const used=new Set([...parse().body.querySelectorAll('[id]')].map(e=>e.id));let n=1;while(used.has(tag+n))n++;return tag+n}
function add(k,p){
  const [name,markup]=PALETTE[k],box=containerAt(p),all=live(),d=parse(),src=[...d.body.querySelectorAll('*')];
  const parent=box===doc().body?d.body:src[all.indexOf(box)];if(!parent)return;
  const tmp=d.createElement('div');tmp.innerHTML=markup;const el=tmp.firstElementChild;
  el.id=freeId(name.toLowerCase().replace(/\W/g,''));
  remember();
  if(lines(box)||flexMode()&&/flex|grid/.test(styleOf(box).display)){
    const before=insertionPoint(box,p);
    if(lines(box)){el.style.flex='none';el.style.margin='0'}
    parent.insertBefore(el,before?src[all.indexOf(before)]:null);
  }else{
    const r=box.getBoundingClientRect(),cs=styleOf(box),body=box===doc().body;
    if(!body&&cs.position==='static')parent.style.position='relative';
    el.style.position='absolute';
    el.style.margin='0';
    el.style.whiteSpace='nowrap';
    el.style.left=Math.max(0,Math.round(p.x-(body?0:r.left+parseFloat(cs.borderLeftWidth))-20))+'px';
    el.style.top=Math.max(0,Math.round(p.y-(body?0:r.top+parseFloat(cs.borderTopWidth))+(body?0:box.scrollTop)-10))+'px';
    parent.append(el,d.createTextNode('\n'));
  }
  sel=[...d.body.querySelectorAll('*')].indexOf(el);
  commit(d,true);
}
function move(i,dx,dy){
  const el=live()[i];if(!el||(!dx&&!dy))return;
  const c=styleOf(el);
  if(c.position==='absolute'||c.position==='fixed'){
    setStyle(i,{position:c.position,margin:'0',width:el.offsetWidth+'px',height:el.offsetHeight+'px',right:'auto',bottom:'auto',left:Math.round(el.offsetLeft+dx)+'px',top:Math.round(el.offsetTop+dy)+'px'});
  }else{
    /* relative offsets move one widget without reflowing its siblings */
    setStyle(i,{position:'relative',left:Math.round((parseFloat(c.left)||0)+dx)+'px',top:Math.round((parseFloat(c.top)||0)+dy)+'px'});
  }
}
/* LVGL clips children to their parent, so a widget dragged out of its container is moved into the one now under it. */
function reparent(i,next){
  const el=live()[i],parent=el.parentElement;if(parent===doc().body)return false;
  const pr=parent.getBoundingClientRect();
  if(next.left>=pr.left&&next.top>=pr.top&&next.left+next.width<=pr.right+.5&&next.top+next.height<=pr.bottom+.5)return false;
  const box=containerAt({x:next.left+next.width/2,y:next.top+next.height/2},el);
  if(box===parent)return false;
  return relocate(i,box,next);
}
/* move a widget into another container, keeping its place on screen (or its slot, in a row or column) */
function relocate(i,box,next,p){
  const el=live()[i],all=live(),d=parse(),src=[...d.body.querySelectorAll('*')],s=src[i],target=box===doc().body?d.body:src[all.indexOf(box)];
  if(!s||!target)return false;
  remember();
  if(lines(box)){
    const before=insertionPoint(box,p,el);
    ['position','left','top','right','bottom'].forEach(k=>s.style.removeProperty(k));
    s.style.margin='0';s.style.flex='none';
    target.insertBefore(s,before?src[all.indexOf(before)]:null);
    sel=[...d.body.querySelectorAll('*')].indexOf(s);commit(d,true);return true;
  }
  const body=box===doc().body,br=box.getBoundingClientRect(),cs=styleOf(box);
  if(!body&&cs.position==='static')target.style.position='relative';
  Object.entries({position:'absolute',margin:'0',right:'auto',bottom:'auto',width:el.offsetWidth+'px',height:el.offsetHeight+'px',
    left:Math.round(next.left-(body?0:br.left+parseFloat(cs.borderLeftWidth)))+'px',
    top:Math.round(next.top-(body?0:br.top+parseFloat(cs.borderTopWidth))+(body?0:box.scrollTop))+'px'}).forEach(([k,v])=>s.style.setProperty(k,v));
  target.appendChild(s);
  sel=[...d.body.querySelectorAll('*')].indexOf(s);commit(d,true);return true;
}
function reorder(i,p){
  const el=live()[i],box=el.parentElement,before=insertionPoint(box,p,el),all=live();
  if(before===el.nextElementSibling)return;
  const d=parse(),src=[...d.body.querySelectorAll('*')],s=src[i];if(!s)return;
  remember();s.parentElement.insertBefore(s,before?src[all.indexOf(before)]:null);
  sel=[...d.body.querySelectorAll('*')].indexOf(s);commit(d,true);
}
function remove(){if(sel<0)return;const d=parse(),s=d.body.querySelectorAll('*')[sel];if(!s)return;remember();s.remove();sel=-1;commit(d,true);draw()}
function duplicate(){
  if(sel<0)return;const d=parse(),s=d.body.querySelectorAll('*')[sel],l=selected();if(!s||!l)return;
  const c=s.cloneNode(true);
  [c,...c.querySelectorAll('[id]')].forEach(e=>{if(e.id)e.id=freeId(e.id.replace(/\d+$/,'')||'item')});
  remember();s.after(c);
  if(!isFlow(l)){
    const abs=styleOf(l).position==='absolute';
    c.style.left=(abs?l.offsetLeft:parseFloat(styleOf(l).left)||0)+12+'px';
    c.style.top=(abs?l.offsetTop:parseFloat(styleOf(l).top)||0)+12+'px';
    if(!abs)c.style.position='relative';else{c.style.position='absolute';c.style.margin='0';c.style.right=c.style.bottom='auto'}
  }
  sel=[...d.body.querySelectorAll('*')].indexOf(c);commit(d,true);
}

/* ---------- selection box ---------- */
function guides(){
  const hit=$('hit'),s=scale();
  hit.querySelectorAll('.guide').forEach(g=>g.remove());
  if(!$('design').checked)return;
  live().filter(e=>e.dataset.layout).forEach(e=>{
    const r=e.getBoundingClientRect(),g=document.createElement('div');g.className='guide';g.dataset.name=e.dataset.layout;
    Object.assign(g.style,{left:r.left*s+'px',top:r.top*s+'px',width:r.width*s+'px',height:r.height*s+'px'});
    hit.prepend(g);
  });
}
function draw(rect){
  if(!rect)guides();
  const box=$('selbox'),el=selected();
  if(!$('design').checked||(!el&&!rect)){box.hidden=true}
  else{
    const r=rect||el.getBoundingClientRect(),s=scale();
    box.hidden=false;
    Object.assign(box.style,{left:r.left*s+'px',top:r.top*s+'px',width:r.width*s+'px',height:r.height*s+'px'});
  }
  if(!rect)panel();
}

/* ---------- properties panel ---------- */
const toHex=c=>{const m=c.match(/[\d.]+/g);return m?'#'+m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,'0')).join(''):'#000000'};
function field(label,value,type,apply,attrs={}){
  const l=document.createElement('label'),i=document.createElement(type==='select'?'select':'input');
  if(type!=='select')i.type=type;
  Object.assign(i,attrs);
  if(type==='checkbox')i.checked=value;else i.value=value;
  i.addEventListener('change',()=>apply(type==='checkbox'?i.checked:i.value));
  l.append(label,i);$('props').appendChild(l);return i;
}
let panelKey='';
function panel(){
  const el=selected(),host=$('props');
  const key=el?sel+el.outerHTML+el.offsetWidth+','+el.offsetHeight+','+el.offsetLeft+','+el.offsetTop:'';
  if(key===panelKey&&host.childElementCount)return;
  if(host.contains(document.activeElement)&&el&&key.startsWith(sel+'<'))  { if(document.activeElement.type!=='button')return; }
  panelKey=key;host.textContent='';
  if(!el){host.textContent=$('design').checked?'Drag a widget from the palette, or click one to select it.':'Design mode is off: the preview is interactive.';return}
  const i=sel,c=styleOf(el),tag=el.tagName,type=el.getAttribute('type'),r=el.getBoundingClientRect();
  const head=document.createElement('b');head.textContent=(el.dataset.layout||el.dataset.lv||(el.dataset.symbol?'symbol':tag.toLowerCase()+(type?' '+type:'')));host.appendChild(head);
  field('id',el.id,'text',v=>edit(i,e=>{v=v.replace(/\W/g,'_');v?e.id=v:e.removeAttribute('id')}));
  if(el.children.length===0&&!/INPUT|SELECT|TEXTAREA|PROGRESS|IMG/.test(tag)&&!el.dataset.lv&&!el.dataset.symbol&&(el.textContent.trim()||/SPAN|P|BUTTON|H\d/.test(tag)))
    field('Text',el.textContent.trim(),'text',v=>edit(i,e=>{e.textContent=v}));
  if(tag==='LABEL'){const t=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).pop();if(t)field('Text',t.textContent.trim(),'text',v=>edit(i,e=>{const n=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).pop();if(n)n.textContent=' '+v}))}
  if(el.dataset.symbol)field('Symbol',el.dataset.symbol,'select',v=>edit(i,e=>e.setAttribute('data-symbol',v)),{innerHTML:Object.keys(H2L.SYM).map(k=>`<option>${k}</option>`).join('')});
  if(tag==='SELECT')field('Options (a|b)',[...el.options].map(o=>o.text).join('|'),'text',v=>edit(i,e=>{e.textContent='';v.split('|').forEach(t=>{const o=e.ownerDocument.createElement('option');o.textContent=t.trim();e.appendChild(o)})}));
  if(tag==='INPUT'&&(type==='text'||!type))field('Placeholder',el.getAttribute('placeholder')||'','text',v=>edit(i,e=>e.setAttribute('placeholder',v)));
  if(tag==='IMG')field('Source',el.getAttribute('src')||'','text',v=>edit(i,e=>e.setAttribute('src',v)));
  if(lines(el)){
    const choice=(label,prop,now,options)=>field(label,options.some(o=>o[0]===now)?now:'flex-start','select',v=>setStyle(i,{[prop]:v}),{innerHTML:options.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')});
    field('Gap',parseInt(c.rowGap)||0,'number',v=>setStyle(i,{gap:v+'px'}),{min:0});
    field('Padding',parseInt(c.paddingTop)||0,'number',v=>setStyle(i,{padding:v+'px'}),{min:0});
    choice('Align','align-items',c.alignItems,[['flex-start','Start'],['center','Center'],['flex-end','End'],['stretch','Stretch']]);
    choice('Spread','justify-content',c.justifyContent,[['flex-start','Start'],['center','Center'],['flex-end','End'],['space-between','Space between'],['space-evenly','Evenly']]);
  }
  const nudge=(dx,dy)=>move(i,dx,dy);
  if(!isFlow(el)){
    field('X',Math.round(r.left),'number',v=>nudge(v-r.left,0));
    field('Y',Math.round(r.top),'number',v=>nudge(0,v-r.top));
  }
  field('W',el.offsetWidth,'number',v=>setStyle(i,{width:Math.max(4,v)+'px',flex:'none'}));
  field('H',el.offsetHeight,'number',v=>setStyle(i,{height:Math.max(4,v)+'px'}));
  field('Text color',toHex(c.color),'color',v=>setStyle(i,{color:v}));
  if(/INPUT/.test(tag)&&/range|checkbox/.test(type)||tag==='PROGRESS'||el.dataset.lv){
    const on=c.getPropertyValue('--on').trim();
    field('Accent',/^#[0-9a-f]{6}$/i.test(on)?on:'#2196f3','color',v=>setStyle(i,{'--on':v}));
  }else field('Background',toHex(c.backgroundColor),'color',v=>setStyle(i,{background:v}));
  field('Radius',parseInt(c.borderTopLeftRadius)||0,'number',v=>setStyle(i,{'border-radius':v+'px'}),{min:0});
  field('Font',parseInt(c.fontSize),'number',v=>setStyle(i,{'font-size':v+'px'}),{min:8,max:48,step:2});
  if(tag==='PROGRESS'||type==='range'||el.dataset.lv==='arc'){
    const data=el.dataset.lv==='arc';
    field('Value',el.getAttribute(data?'data-value':'value')||0,'number',v=>{edit(i,e=>e.setAttribute(data?'data-value':'value',v));H2L.app.build()});
  }
  if(type==='checkbox')field('Checked',el.hasAttribute('checked'),'checkbox',v=>{edit(i,e=>e.toggleAttribute('checked',v));H2L.app.build()});
  const evName=/INPUT|SELECT|TEXTAREA/.test(tag)||el.dataset.lv==='arc'?'onchange':'onclick';
  field(evName,el.getAttribute(evName)||'','text',v=>edit(i,e=>{v=v.replace(/\W/g,'');v?e.setAttribute(evName,v):e.removeAttribute(evName)}),{placeholder:'function name'});
  for(const [text,fn] of [['Duplicate',duplicate],['Delete',remove]]){
    const b=document.createElement('button');b.className='btn';b.textContent=text;b.addEventListener('click',fn);host.appendChild(b);
  }
}

/* ---------- pointer handling ---------- */
function start(e){
  if(e.button!==0||!$('design').checked||!doc()?.body)return;
  e.preventDefault();$('hit').setPointerCapture(e.pointerId);$('hit').focus();
  const p=point(e),handle=e.target.dataset.h;
  if(!handle){const el=pick(p);sel=el?live().indexOf(el):-1;draw()}
  const el=selected();if(!el)return;
  const r=el.getBoundingClientRect();
  drag={p,handle,r:{left:r.left,top:r.top,width:r.width,height:r.height},moved:false};
}
function moving(e){
  if(!drag)return;
  if(!e.buttons)return end();
  const p=point(e),dx=p.x-drag.p.x,dy=p.y-drag.p.y;
  if(!drag.moved&&Math.hypot(dx,dy)<3)return;
  drag.moved=true;
  const r={...drag.r},h=drag.handle;
  if(!h){r.left+=dx;r.top+=dy}
  else{
    if(h.includes('e'))r.width=Math.max(4,r.width+dx);
    if(h.includes('s'))r.height=Math.max(4,r.height+dy);
    if(h.includes('w')){const w=Math.max(4,r.width-dx);r.left+=r.width-w;r.width=w}
    if(h.includes('n')){const t=Math.max(4,r.height-dy);r.top+=r.height-t;r.height=t}
  }
  if(!h){r.left=Math.round(r.left/snap())*snap();r.top=Math.round(r.top/snap())*snap()}
  else{r.width=Math.round(r.width/snap())*snap()||snap();r.height=Math.round(r.height/snap())*snap()||snap()}
  drag.now=r;drag.end=p;draw(r);
}
const snap=()=>$('snap').checked?5:1;
function end(){
  if(!drag)return;
  const g=drag;drag=null;
  if(!g.moved||!g.now){draw();return}
  const el=selected();if(!el)return;
  if(!g.handle){
    const target=containerAt(g.end,el),parent=el.parentElement;
    if(target!==parent&&(target.dataset.layout||parent.dataset.layout))relocate(sel,target,g.now,g.end);
    else if(isFlow(el))reorder(sel,g.end);
    else if(!reparent(sel,g.now))move(sel,g.now.left-g.r.left,g.now.top-g.r.top);
  }else{
    const i=sel,props={width:Math.round(g.now.width)+'px',height:Math.round(g.now.height)+'px',flex:'none'};
    if(el.tagName==='SPAN'&&styleOf(el).display==='inline')props.display='inline-block';
    const dx=g.now.left-g.r.left,dy=g.now.top-g.r.top;
    setStyle(i,props);
    if(dx||dy)move(i,dx,dy);
  }
}
function keys(e){
  if(!$('design').checked)return;
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(mod&&k==='z'){e.preventDefault();e.shiftKey?history(redoStack,undoStack):history(undoStack,redoStack);return}
  if(mod&&k==='y'){e.preventDefault();history(redoStack,undoStack);return}
  if(sel<0)return;
  if(mod&&k==='d'){e.preventDefault();duplicate();return}
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();return}
  if(e.key==='Escape'){sel=-1;draw();return}
  const n=e.shiftKey?10:1,d={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}[e.key];
  if(d){e.preventDefault();const el=selected();if(el&&!isFlow(el))move(sel,d[0],d[1])}
}

/* ---------- palette drag ---------- */
let cancelCarry=null;
/* Listens on the whole window: a release that the palette button never hears
   must not leave the drag label stuck on screen. */
function carry(name,k,start){
  cancelCarry?.();
  const ghost=$('ghost');ghost.textContent=name;
  let last=start,moved=false;
  const place=ev=>{
    const r=$('scrn').getBoundingClientRect();
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)return;
    $('design').checked=true;mode();add(k,point(ev));$('hit').focus();
  };
  const stop=()=>{
    ghost.hidden=true;cancelCarry=null;
    removeEventListener('pointermove',follow,true);removeEventListener('pointerup',release,true);
    removeEventListener('pointercancel',stop,true);removeEventListener('blur',stop);removeEventListener('keydown',escape,true);
  };
  const release=ev=>{stop();if(moved)place(ev)};
  const follow=ev=>{
    /* no button held any more: the release was missed, so drop where it was last held */
    if(!ev.buttons)return release(last);
    last=ev;moved=moved||Math.hypot(ev.clientX-start.clientX,ev.clientY-start.clientY)>3;
    if(!moved)return;
    ghost.hidden=false;ghost.style.left=ev.clientX+10+'px';ghost.style.top=ev.clientY+10+'px';
  };
  const escape=ev=>{if(ev.key==='Escape')stop()};
  addEventListener('pointermove',follow,true);addEventListener('pointerup',release,true);
  addEventListener('pointercancel',stop,true);addEventListener('blur',stop);addEventListener('keydown',escape,true);
  cancelCarry=stop;
}

/* ---------- wiring ---------- */
function init(){
  const bar=$('palette');
  PALETTE.forEach(([name],k)=>{
    const b=document.createElement('button');b.className='pal';b.textContent=name;bar.appendChild(b);
    b.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();carry(name,k,e)}});
    /* keyboard: Enter adds the widget to the middle of the screen */
    b.addEventListener('click',e=>{if(e.detail===0)add(k,{x:doc().body.clientWidth/2,y:doc().body.clientHeight/2})});
  });
  const hit=$('hit');
  hit.addEventListener('pointerdown',start);hit.addEventListener('pointermove',moving);
  hit.addEventListener('pointerup',end);hit.addEventListener('pointercancel',()=>{drag=null;draw()});
  hit.addEventListener('keydown',keys);
  /* the design surface covers the preview, so pass the mouse wheel on to scrolling containers */
  hit.addEventListener('wheel',e=>{
    let el=doc()?.elementFromPoint(point(e).x,point(e).y);
    while(el&&el!==doc().body&&!(el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(styleOf(el).overflowY)))el=el.parentElement;
    if(el&&el!==doc().body){e.preventDefault();el.scrollTop+=e.deltaY;draw()}
  },{passive:false});
  $('design').addEventListener('change',mode);
  $('mode').addEventListener('change',()=>{panelKey='';draw()});
  /* typing in the source changes element order, so drop the selection */
  $('src-html').addEventListener('input',()=>{sel=-1;panelKey='';draw()});
  mode();
}
function mode(){const on=$('design').checked;if(!on)$('hit').querySelectorAll('.guide').forEach(g=>g.remove());$('hit').hidden=!on;if(!on)sel=-1;panelKey='';$('props').textContent='';draw()}

H2L.designer={
  init,
  refresh(){if(sel>=live().length)sel=-1;if(!drag)draw()},
  reset(){sel=-1;undoStack=[];redoStack=[];panelKey='';if($('props'))$('props').textContent='';if($('selbox'))$('selbox').hidden=true}
};
})(window.H2L=window.H2L||{});

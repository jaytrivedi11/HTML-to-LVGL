/*
 * editor.js
 * VS Code style source editors: syntax colours, line numbers, auto-closing
 * tags/brackets and suggestions for HTML, CSS and the LVGL-specific extras.
 * Built on CodeMirror 5. Falls back to the plain textareas if it cannot load.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const CM=window.CodeMirror;if(!CM)return;
const $=i=>document.getElementById(i);

/* ---------- HTML suggestions ---------- */
const symbols=Object.keys(H2L.SYM);
const LV=['arc','spinner','led','roller','dropdown','slider','bar','switch','checkbox','textarea','label','button','image','obj','none'];
const events=['data-onpress','data-onlongpress','data-onrelease','onclick','onchange','oninput'];
const extra={'data-layout':['row','column','stack'],'data-lv':LV,'data-symbol':symbols,'data-value':null,'data-min':null,'data-max':null,'data-options':null,'data-rows':null};
events.forEach(e=>extra[e]=null);
const schema={};
for(const [tag,def] of Object.entries(CM.htmlSchema||{}))schema[tag]={...def,attrs:{id:null,class:null,style:null,...(def.attrs||{}),...extra}};
if(schema.input)schema.input.attrs.role=['switch'];

/* typing a word on an empty line offers ready-made widgets */
const SNIPPETS={
  row:'<div data-layout="row" style="display:flex;gap:8px;align-items:center">\n  \n</div>',
  column:'<div data-layout="column" style="display:flex;flex-direction:column;gap:8px">\n  \n</div>',
  stack:'<div data-layout="stack" style="position:relative;width:160px;height:120px">\n  \n</div>',
  button:'<button id="btn" onclick="on_btn">Button</button>',
  label:'<span id="label">Label</span>',
  switch:'<input type="checkbox" role="switch" id="sw" onchange="on_switch">',
  slider:'<input type="range" id="slider" min="0" max="100" value="50">',
  progress:'<progress id="bar" max="100" value="40"></progress>',
  checkbox:'<label><input type="checkbox" id="cb"> Option</label>',
  select:'<select id="dd">\n  <option>One</option>\n  <option>Two</option>\n</select>',
  textarea:'<input type="text" id="ta" placeholder="Type here">',
  arc:'<div data-lv="arc" id="arc" data-value="40"></div>',
  spinner:'<div data-lv="spinner"></div>',
  led:'<div data-lv="led" id="led"></div>',
  icon:'<span data-symbol="WIFI"></span>',
  div:'<div class="">\n  \n</div>',
  img:'<img src="logo.png">'
};
const classesInCss=()=>[...new Set([...$('src-css').value.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/\.([A-Za-z_][\w-]*)/g)].map(m=>m[1]))];
function htmlHint(cm){
  const cur=cm.getCursor(),line=cm.getLine(cur.line).slice(0,cur.ch);
  const snip=line.match(/^(\s*)([a-z]+)$/);
  if(snip){
    const list=Object.keys(SNIPPETS).filter(k=>k.startsWith(snip[2])).map(k=>({displayText:k+'  (widget)',text:SNIPPETS[k].replace(/\n/g,'\n'+snip[1])}));
    return{list,from:CM.Pos(cur.line,snip[1].length),to:cur};
  }
  const cls=line.match(/\bclass="(?:[^"]*\s)?([\w-]*)$/);
  if(cls)return{list:classesInCss().filter(c=>c.startsWith(cls[1])),from:CM.Pos(cur.line,cur.ch-cls[1].length),to:cur};
  return CM.hint.html(cm,{schemaInfo:schema});
}

/* ---------- CSS suggestions ---------- */
const spec=CM.resolveMode('text/css');
['gap','row-gap','column-gap','accent-color','scrollbar-color','scrollbar-width','inset','aspect-ratio'].forEach(p=>spec.propertyKeywords[p]=true);
function cssHint(cm){
  const cur=cm.getCursor(),line=cm.getLine(cur.line).slice(0,cur.ch),inner=CM.innerMode(cm.getMode(),cm.getTokenAt(cur).state);
  const v=line.match(/(--[\w-]*)$/);
  if(v&&!/var\($/.test(line.slice(0,-v[1].length)))return{list:['--on','--off','--w'].filter(x=>x.startsWith(v[1])),from:CM.Pos(cur.line,cur.ch-v[1].length),to:cur};
  const sel=line.match(/([.#])([\w-]*)$/);
  if(sel&&!/:\s*[^;{]*$/.test(line)&&inner.state.state==='top'){
    const attr=sel[1]==='.'?'class':'id';
    const names=[...new Set([...$('src-html').value.matchAll(new RegExp(`\\b${attr}="([^"]*)"`,'g'))].flatMap(m=>m[1].split(/\s+/)).filter(Boolean))];
    return{list:names.filter(n=>n.startsWith(sel[2])).map(n=>sel[1]+n),from:CM.Pos(cur.line,cur.ch-sel[0].length),to:cur};
  }
  const r=CM.hint.css(cm);
  if(r)r.list.sort((a,b)=>(COMMON.indexOf(a)+1||99)-(COMMON.indexOf(b)+1||99));
  return r;
}
const COMMON=['flex','none','block','column','row','center','space-between','auto','hidden','solid','absolute','relative','bold','background','background-color','border','border-radius','color','display','flex-direction','gap','height','justify-content','align-items','margin','padding','position','width'];

/* ---------- editors ---------- */
function suggest(cm,hint,manual){
  if(!manual&&cm.state.completionActive)return;
  cm.showHint({hint:c=>{
    const r=hint(c);if(!r||!r.list.length)return null;
    /* nothing left to complete: keep Enter as a plain new line */
    const typed=c.getRange(r.from,r.to);
    if(!manual&&r.list.length===1&&(r.list[0].text||r.list[0])===typed)return null;
    return r;
  },completeSingle:false});
}
function shouldSuggest(cm,ch,isCss){
  const cur=cm.getCursor(),token=cm.getTokenAt(cur),line=cm.getLine(cur.line).slice(0,cur.ch);
  if(token.type&&/comment/.test(token.type))return false;
  if(isCss)return /[A-Za-z.#-]$/.test(ch)||(ch===' '&&/:\s$/.test(line))||ch===':'&&inBlock(cm);
  const inTag=/<[^>]*$/.test(line);
  if(inTag)return /[A-Za-z<\/"=-]$/.test(ch)||ch===' ';
  return /^\s*[a-z]{2,}$/.test(line);
}
const inBlock=cm=>CM.innerMode(cm.getMode(),cm.getTokenAt(cm.getCursor()).state).state.state!=='top';

function make(id,mode,hint){
  const area=$(id),isCss=mode==='text/css';
  const cm=CM.fromTextArea(area,{
    mode,theme:'h2l',lineNumbers:true,tabSize:2,indentUnit:2,styleActiveLine:true,matchBrackets:true,
    autoCloseBrackets:true,autoCloseTags:isCss?false:{whenOpening:true,whenClosing:true,indentTags:[]},matchTags:isCss?false:{bothTags:true},
    extraKeys:{
      'Ctrl-Space':c=>suggest(c,hint,true),
      'Ctrl-/':'toggleComment','Cmd-/':'toggleComment',
      Tab:c=>c.somethingSelected()?c.indentSelection('add'):c.replaceSelection('  '),
      'Shift-Tab':'indentLess'
    }
  });
  cm.getWrapperElement().classList.add(isCss?'cm-css-src':'cm-html-src');
  cm.getInputField().setAttribute('aria-label',area.getAttribute('aria-label'));
  /* the rest of the app keeps reading and writing textarea.value */
  Object.defineProperty(area,'value',{
    get:()=>cm.getValue(),
    set:v=>{if(v===cm.getValue())return;const s=cm.getScrollInfo(),c=cm.getCursor();cm.setValue(v);cm.setCursor(c,null,{scroll:false});cm.scrollTo(s.left,s.top)}
  });
  cm.on('change',(c,ch)=>{if(ch.origin!=='setValue')area.dispatchEvent(new Event('input'))});
  cm.on('inputRead',(c,ch)=>{const t=ch.text.join('\n');if(ch.origin==='+input'&&t.length<=2&&shouldSuggest(c,t.slice(-1),isCss))setTimeout(()=>suggest(c,hint),0)});
  if(!isCss)cm.on('keyup',(c,e)=>{if(e.key==='"'&&/<[^>]*=\s*"$/.test(c.getLine(c.getCursor().line).slice(0,c.getCursor().ch)))suggest(c,hint)});
  return cm;
}
const editors={html:make('src-html','text/html',htmlHint),css:make('src-css','text/css',cssHint)};
function show(which){for(const [k,cm] of Object.entries(editors)){cm.getWrapperElement().style.display=k===which?'':'none';if(k===which)cm.refresh()}}
document.querySelectorAll('[data-src]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.src)));
show('html');
H2L.editors=editors;
})(window.H2L=window.H2L||{});

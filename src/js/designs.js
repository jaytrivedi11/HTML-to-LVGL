/*
 * designs.js
 * Design tabs in the menu bar: each tab keeps its own HTML, CSS and screen
 * settings, saved in the browser.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const $=i=>document.getElementById(i);
const KEY='h2lvgl.designs.v1',OLD='h2lvgl.v1';
const FIELDS=['w','h','ver','mode','fonts','prefix'];
let list=[],active=0,onOpen=()=>{};

const read=()=>{const d={html:$('src-html').value,css:$('src-css').value,round:$('round').checked};FIELDS.forEach(k=>d[k]=$(k).value);return d};
function persist(){try{localStorage.setItem(KEY,JSON.stringify({list,active}))}catch(e){}}
function save(){
  const d=list[active];if(!d)return;
  const was=edited(d);Object.assign(d,read());persist();
  if(was!==edited(d))draw();
}
function unique(base){let n=base,i=2;while(list.some(d=>d.name===n))n=`${base} ${i++}`;return n}

function open(i){
  active=i;const d=list[i];
  H2L.designer.reset();
  FIELDS.forEach(k=>{if(d[k]!==undefined)$(k).value=d[k]});
  $('round').checked=!!d.round;
  $('src-html').value=d.html;$('src-css').value=d.css;
  /* undo must not reach back into another design */
  Object.values(H2L.editors||{}).forEach(cm=>cm.clearHistory());
  draw();onOpen();
}
function add(design){save();list.push(design);open(list.length-1)}

function blank(){
  const now=read();
  return{...now,name:unique('Design '+(list.filter(d=>!d.ex).length+1)),
    html:'<!-- Drag widgets onto the preview, or type here -->\n',
    css:'body {\n  background: #101418;\n  color: #e8eef6;\n}\n'};
}
function fromExample(e){
  const now=read();
  return{ex:e.name,name:e.name,html:e.html,css:e.css,w:String(e.w),h:String(e.h),mode:e.mode,round:!!e.round,ver:now.ver,fonts:now.fonts,prefix:now.prefix};
}
/* the built-in examples are permanent tabs, listed before your own designs */
const builtin=d=>H2L.EXAMPLES.find(e=>e.name===d.ex);
const edited=d=>{const e=builtin(d);return!!e&&(d.html!==e.html||d.css!==e.css||+d.w!==e.w||+d.h!==e.h||d.mode!==e.mode||!!d.round!==!!e.round)};
function reset(i){
  const d=list[i];Object.assign(d,fromExample(builtin(d)));open(i);
}
/* makes sure every example has its tab, keeping anything already saved */
function withExamples(saved){
  const current=saved[active],used=new Set();
  const tabs=H2L.EXAMPLES.map(e=>{
    const d=saved.find(x=>x.ex===e.name)||saved.find(x=>!x.ex&&x.name===e.name);
    if(d)used.add(d);
    return d?Object.assign(d,{ex:e.name,name:e.name}):fromExample(e);
  });
  /* drop untouched copies that earlier versions opened from an example */
  const own=saved.filter(d=>!used.has(d)&&!d.ex&&!H2L.EXAMPLES.some(e=>d.name.startsWith(e.name)&&d.html===e.html&&d.css===e.css));
  const all=[...tabs,...own];
  active=Math.max(0,all.indexOf(current));
  return all;
}

function remove(i){
  save();list.splice(i,1);
  open(i<active?active-1:Math.min(active,list.length-1));
}
function rename(tab,i){
  const input=document.createElement('input');
  input.className='rename';input.value=list[i].name;input.maxLength=32;input.setAttribute('aria-label','Design name');
  tab.replaceWith(input);input.focus();input.select();
  let done=false;
  const finish=keep=>{if(done)return;done=true;const v=input.value.trim();if(keep&&v)list[i].name=v;persist();draw()};
  input.addEventListener('blur',()=>finish(true));
  input.addEventListener('keydown',e=>{if(e.key==='Enter')finish(true);if(e.key==='Escape')finish(false);e.stopPropagation()});
}

function draw(){
  const bar=$('designs');bar.textContent='';
  list.forEach((d,i)=>{
    const tab=document.createElement('span');tab.className='dtab'+(i===active?' on':'');
    const name=document.createElement('button');name.className='name';name.textContent=d.name;name.title='Double-click to rename';
    name.addEventListener('click',()=>{if(i!==active){save();open(i)}});
    tab.appendChild(name);bar.appendChild(tab);
    if(d.ex){
      name.dataset.ex=H2L.EXAMPLES.findIndex(e=>e.name===d.ex);name.title='Example';
    }else name.addEventListener('dblclick',()=>{const t=bar.querySelector('.dtab.on');if(t)rename(t,active)});
    /* examples can be restored after editing; your own designs can be deleted */
    if(d.ex&&!(i===active&&edited(d)))return;
    const x=document.createElement('button'),icon=d.ex?'↺':'×',what=d.ex?'Reset':'Delete';x.className='x';x.textContent=icon;x.title=what+' '+d.name;x.setAttribute('aria-label',x.title);
    /* two clicks to confirm; browser confirm() is blocked in sandboxed frames */
    x.addEventListener('click',()=>{
      if(x.dataset.sure)return d.ex?reset(i):remove(i);
      x.dataset.sure=1;x.textContent=what+'?';
      setTimeout(()=>{delete x.dataset.sure;x.textContent=icon},2500);
    });
    tab.appendChild(x);
  });
  bar.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
}

function init(cb){
  onOpen=cb;
  let s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
  if(s&&s.list&&s.list.length){active=s.active||0;list=withExamples(s.list)}
  else{
    let old=null;try{old=JSON.parse(localStorage.getItem(OLD)||'null')}catch(e){}
    const mine=old&&old.html!==undefined?[{...old,name:'My design'}]:[];
    active=0;list=withExamples(mine);if(mine.length)active=list.length-1;
  }
  $('newdesign').addEventListener('click',()=>add(blank()));
  open(active);
}
H2L.designs={init,save};
})(window.H2L=window.H2L||{});

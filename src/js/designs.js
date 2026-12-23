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
function save(){if(!list[active])return;Object.assign(list[active],read());persist()}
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
  return{...now,name:unique('Design '+(list.length+1)),
    html:'<!-- Drag widgets onto the preview, or type here -->\n',
    css:'body {\n  background: #101418;\n  color: #e8eef6;\n}\n'};
}
function fromExample(e){
  const now=read();
  return{name:e.name,html:e.html,css:e.css,w:String(e.w),h:String(e.h),mode:e.mode,round:!!e.round,ver:now.ver,fonts:now.fonts,prefix:now.prefix};
}
/* examples open in their own tab, so they never overwrite your work */
function example(e){
  save();
  const same=list.findIndex(d=>d.html===e.html&&d.css===e.css);
  if(same>=0)return open(same);
  add({...fromExample(e),name:unique(e.name)});
}

function remove(i){
  save();list.splice(i,1);
  if(!list.length)list.push(blank());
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
    name.addEventListener('click',e=>{if(i!==active){save();open(i)}else if(e.detail>1)rename(tab,i)});
    name.addEventListener('dblclick',()=>{const t=bar.querySelector('.dtab.on');if(t)rename(t,active)});
    const x=document.createElement('button');x.className='x';x.textContent='×';x.setAttribute('aria-label','Delete '+d.name);x.title='Delete design';
    /* two clicks to delete; browser confirm() is blocked in sandboxed frames */
    x.addEventListener('click',()=>{
      if(x.dataset.sure)return remove(i);
      x.dataset.sure=1;x.textContent='Delete?';
      setTimeout(()=>{delete x.dataset.sure;x.textContent='×'},2500);
    });
    tab.append(name,x);bar.appendChild(tab);
  });
  bar.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
}

function init(cb){
  onOpen=cb;
  let s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
  if(s&&s.list&&s.list.length){list=s.list;active=Math.min(s.active||0,list.length-1)}
  else{
    let old=null;try{old=JSON.parse(localStorage.getItem(OLD)||'null')}catch(e){}
    list=[old&&old.html!==undefined?{...old,name:'My design'}:fromExample(H2L.EXAMPLES[0])];active=0;
  }
  $('newdesign').addEventListener('click',()=>add(blank()));
  open(active);
}
H2L.designs={init,save,example};
})(window.H2L=window.H2L||{});

/*
 * app.js
 * Editor, preview and output panels: wires the UI to the converter.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const {convert,previewCss:helper,highlightC:hl,EXAMPLES:EX}=H2L;
const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- reference table ---------- */
const MAP=[
 ['div, section, header, nav…','lv_obj','Background, gradient, border, radius, padding, shadow, outline, opacity'],
 ['p, h1–h6, span, any text-only element','lv_label','Color, size, alignment, letter spacing, underline; box styles for badges'],
 ['button, input type=button','lv_button + lv_label','Colors, radius, border, shadow; nested markup becomes children'],
 ['input type=checkbox, or a label wrapping one','lv_checkbox','Label text, checked state, accent-color'],
 ['input type=checkbox role=switch','lv_switch','Checked state; --on / --off colors'],
 ['input type=range','lv_slider','min, max, value; --on / --off colors'],
 ['progress','lv_bar','max, value; --on / --off colors, radius'],
 ['select (size>1 for a roller)','lv_dropdown / lv_roller','Options and selected item'],
 ['input type=text, textarea','lv_textarea','placeholder, value, password mode'],
 ['img src=logo.png','lv_image','Position, size, image descriptor img_logo'],
 ['data-lv="arc"','lv_arc','data-min, data-max, data-value; --w width, --on / --off colors'],
 ['data-lv="spinner" / "led" / "roller"','lv_spinner / lv_led / lv_roller','--on / --off colors, data-options="A|B|C"'],
 ['data-symbol="WIFI"','LV_SYMBOL_WIFI','Any built-in symbol name'],
 ['data-lv="none"','nothing','Preview-only decoration'],
 ['onclick, onchange, data-onpress','lv_obj_add_event_cb','CLICKED, VALUE_CHANGED, PRESSED + stub function'],
];
$('maprows').innerHTML=MAP.map(r=>`<tr><td><code>${esc(r[0])}</code></td><td><code>${esc(r[1])}</code></td><td>${esc(r[2])}</td></tr>`).join('');

/* ---------- screen presets ---------- */
/* width, height, name, round */
const PRE=[[240,240,'240 × 240 round GC9A01',true],[360,360,'360 × 360 round',true],[412,412,'412 × 412 round',true],[466,466,'466 × 466 round AMOLED',true],[240,240,'240 × 240 square'],[240,320,'240 × 320 ILI9341 portrait'],[320,240,'320 × 240 ILI9341 / CYD'],[320,480,'320 × 480 ST7796 portrait'],[480,272,'480 × 272 4.3"'],[480,320,'480 × 320 ILI9488'],[480,480,'480 × 480 ESP32-S3 square'],[800,480,'800 × 480 ESP32-S3 RGB'],[1024,600,'1024 × 600 7"'],[0,0,'Custom']];
$('preset').innerHTML=PRE.map((p,i)=>`<option value="${i}">${p[2]}</option>`).join('');
function syncPreset(){const w=+$('w').value,h=+$('h').value,r=$('round').checked;const i=PRE.findIndex(p=>p[0]===w&&p[1]===h&&!!p[3]===r);$('preset').value=i<0?PRE.length-1:i}
/* widgets that a circular panel would cut off */
function clipped(marks,w){
  const c=w/2,slack=4;
  return marks.filter(m=>!/obj|arc|spinner|led/.test(m.k)&&[[m.r.x,m.r.y],[m.r.x+m.r.w,m.r.y],[m.r.x,m.r.y+m.r.h],[m.r.x+m.r.w,m.r.y+m.r.h]].some(([x,y])=>Math.hypot(x-c,y-c)>c+slack)).length;
}

$('starts').insertAdjacentHTML('beforeend',EX.map((e,i)=>`<button class="mi" data-ex="${i}">${esc(e.name)}</button>`).join(''));

/* ---------- app ---------- */
let cur='c',res=null,timer=0;
function fit(){
  const W=+$('w').value||320,H=+$('h').value||240,st=$('stage');
  const s=Math.min(2,(st.clientWidth-32)/W,(st.clientHeight-32||400)/H);
  $('pv').style.width=W+'px';$('pv').style.height=H+'px';$('pv').style.transform=`scale(${s})`;
  $('scrn').classList.toggle('round',$('round').checked);$('hit').classList.toggle('round',$('round').checked);
  $('scrn').style.width=W*s+'px';$('scrn').style.height=H*s+'px';
  return s;
}
function build(){
  const W=Math.max(64,+$('w').value||320),H=Math.max(64,+$('h').value||240);fit();
  $('pv').srcdoc='<!DOCTYPE html><html><head><meta charset="utf-8">'+
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;700&display=block">'+
    '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">'+
    '<style>'+helper(W,H)+'</style><style>'+$('src-css').value.replace(/<\/style/gi,'')+'</style></head><body>'+$('src-html').value+'</body></html>';
  H2L.designs.save();
}
function schedule(){clearTimeout(timer);timer=setTimeout(build,350)}
$('pv').addEventListener('load',async()=>{
  const d=$('pv').contentDocument;if(!d||!d.body)return;
  d.querySelectorAll('[data-lv=arc]').forEach(e=>{const mn=+e.dataset.min||0,mx=e.dataset.max?+e.dataset.max:100,v=+e.dataset.value||0;e.style.setProperty('--p',Math.max(0,Math.min(1,(v-mn)/((mx-mn)||1))))});
  d.querySelectorAll('input[type=range]').forEach(e=>{const f=()=>{const p=(e.value-e.min)/((e.max-e.min)||1)*100;e.style.backgroundImage=`linear-gradient(to right,var(--on,#2196f3) ${p}%,transparent ${p}%)`};f();e.addEventListener('input',f)});
  try{await d.fonts.ready}catch(e){}
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  if($('pv').contentDocument!==d||!d.defaultView)return;
  run(d);
});
function run(d){
  const o={ver:$('ver').value,flex:$('mode').value==='flex',w:+$('w').value,h:+$('h').value,prefix:($('prefix').value.replace(/\W/g,'_')||'ui'),
    fonts:$('fonts').value.split(/[,\s]+/).map(Number).filter(n=>n>=8&&n<=48&&n%2===0)};
  try{res=convert(d,o)}catch(err){res={c:'/* Conversion failed: '+err.message+' */',h:'',e:'',warns:['Conversion error: '+err.message],marks:[],count:0,fonts:[],events:0,images:0};console.error(err)}
  if($('round').checked){
    const n=clipped(res.marks,o.w);
    if(n)res.warns.push(`${n} widget${n>1?'s reach':' reaches'} outside the round screen and will be cut off.`);
  }
  window.__lvgl=res;
  show();overlay(d);H2L.designer.refresh();
  $('meta').innerHTML=`<span><i class="dot" style="background:${res.warns.length?'#d4a73c':'#6aa84f'}"></i>${res.warns.length?res.warns.length+' notes':'Ready'}</span><span>LVGL <b>${o.ver==='9'?'9.x':'8.3'}</b></span><span><b>${o.w} × ${o.h}</b></span><span><b>${res.count}</b> widgets</span><span><b>${res.events}</b> events</span><span>Fonts <b>${res.fonts.join(', ')||'none'}</b></span>${res.images?`<span><b>${res.images}</b> images</span>`:''}<span>Zoom <b>${Math.round(fit()*100)}%</b></span>`;
  $('warns').innerHTML=res.warns.length?`<h3>Conversion notes</h3><ul>${res.warns.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:`<p class="ok">No issues. Everything on this screen converted.</p>`;
}
function show(){const r=cur==='ref';$('ref').hidden=!r;$('out').hidden=r;$('copy').disabled=r;if(!res||r)return;$('out').firstChild.innerHTML=hl(res[cur]||'')}
function overlay(d){
  d.getElementById('__lvov')?.remove();if(!$('boxes').checked||!res)return;
  const ov=d.createElement('div');ov.id='__lvov';ov.dataset.lv='none';
  ov.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  ov.innerHTML=res.marks.map(m=>`<div style="position:absolute;left:${m.r.x}px;top:${m.r.y}px;width:${m.r.w}px;height:${m.r.h}px;outline:1px dashed rgba(90,150,240,.9);outline-offset:-1px"><span style="position:absolute;left:0;top:0;transform:translateY(-100%);background:#4772b3;color:#fff;font:600 8px/1.3 monospace;opacity:.85;padding:0 3px;white-space:nowrap">${m.k}</span></div>`).join('');
  d.body.appendChild(ov);
}

/* events */
document.querySelectorAll('[data-src]').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('[data-src]').forEach(x=>x.setAttribute('aria-selected',x===b));
  $('src-html').hidden=b.dataset.src!=='html';$('src-css').hidden=b.dataset.src!=='css';
}));
document.querySelectorAll('[data-out]').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('[data-out]').forEach(x=>x.setAttribute('aria-selected',x===b));cur=b.dataset.out;show();
}));
document.querySelectorAll('[data-ex]').forEach(b=>b.addEventListener('click',()=>H2L.designs.example(EX[+b.dataset.ex])));
for(const id of['src-html','src-css'])$(id).addEventListener('input',schedule);
for(const id of['w','h'])$(id).addEventListener('input',()=>{if($('round').checked)$(id==='w'?'h':'w').value=$(id).value;syncPreset();schedule()});
$('round').addEventListener('change',()=>{if($('round').checked){const d=Math.min(+$('w').value,+$('h').value);$('w').value=d;$('h').value=d}syncPreset();build()});
for(const id of['ver','mode','fonts','prefix'])$(id).addEventListener('change',build);
$('preset').addEventListener('change',()=>{const p=PRE[+$('preset').value];if(p[0]){$('w').value=p[0];$('h').value=p[1];$('round').checked=!!p[3];build()}});
$('boxes').addEventListener('change',()=>{const d=$('pv').contentDocument;if(d)overlay(d)});
document.querySelectorAll('textarea.ed').forEach(t=>t.addEventListener('keydown',e=>{
  if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();const s=t.selectionStart;t.setRangeText('  ',s,t.selectionEnd,'end');schedule()}
}));
/* Copy inside the click itself. execCommand also works in sandboxed frames where the async Clipboard API is refused. */
function copyNow(text){
  const t=document.createElement('textarea'),back=document.activeElement;
  t.value=text;t.setAttribute('readonly','');t.style.cssText='position:fixed;left:0;top:0;opacity:0';
  document.body.appendChild(t);t.select();
  let ok=false;try{ok=document.execCommand('copy')}catch(e){}
  t.remove();back?.focus();return ok;
}
const selectCode=()=>{$('out').focus();getSelection().selectAllChildren($('out'))};
$('copy').addEventListener('click',async()=>{
  const text=res?.[cur]||'',b=$('copy');if(!text)return;
  let ok=copyNow(text);
  if(!ok)try{await navigator.clipboard.writeText(text);ok=true}catch(e){}
  if(!ok)selectCode();
  b.textContent=ok?'Copied':'Copy blocked: press Ctrl+C';
  setTimeout(()=>b.textContent='Copy',1600);
});
/* Ctrl/Cmd+A in the output panel selects only the code, so Ctrl/Cmd+C copies the whole file. */
let inOutput=false;
document.addEventListener('pointerdown',e=>{inOutput=!!e.target.closest('.p3')});
document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='a'||!inOutput||cur==='ref')return;
  if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  e.preventDefault();selectCode();
});
new ResizeObserver(()=>{fit();H2L.designer.refresh()}).observe($('stage'));
H2L.app={build,schedule};
H2L.designer.init();

/* boot */
H2L.designs.init(()=>{clearTimeout(timer);syncPreset();build()});

})(window.H2L=window.H2L||{});

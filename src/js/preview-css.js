/*
 * preview-css.js
 * Stylesheet injected into the preview so HTML controls look like LVGL defaults.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const SYM=H2L.SYM;
/* Preview defaults that mimic LVGL's default look */
function helper(W,H){
  return `*{box-sizing:border-box}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{font:500 14px/1.2 Montserrat,sans-serif;color:#212121;background:#fff}
h1,h2,h3,h4,h5,h6,b,strong,th,button{font-weight:500}
button,input,select,textarea{font:inherit;color:inherit}
input[type=range]{-webkit-appearance:none;appearance:none;height:6px;border-radius:3px;background:var(--off,#d5dbe3);margin:6px 0;outline:none}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:var(--on,#2196f3);border:0}
progress{-webkit-appearance:none;appearance:none;height:10px;border:0;border-radius:999px;overflow:hidden;background:var(--off,#d5dbe3)}
progress::-webkit-progress-bar{background:var(--off,#d5dbe3)}
progress::-webkit-progress-value{background:var(--on,#2196f3);border-radius:999px}
input[role=switch]{appearance:none;-webkit-appearance:none;width:50px;height:26px;border-radius:13px;background:var(--off,#d5dbe3);position:relative;margin:0;cursor:pointer}
input[role=switch]::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s}
input[role=switch]:checked{background:var(--on,#2196f3)}
input[role=switch]:checked::after{left:27px}
[data-lv=arc]{position:relative;border-radius:50%}
[data-lv=arc]::before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 225deg,var(--on,#2196f3) 0 calc(var(--p,0)*270deg),var(--off,#e0e4ea) 0 270deg,transparent 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - var(--w,10px)),#000 calc(100% - var(--w,10px)));mask:radial-gradient(farthest-side,transparent calc(100% - var(--w,10px)),#000 calc(100% - var(--w,10px)))}
[data-lv=spinner]{border-radius:50%;border:8px solid var(--off,#e0e4ea);border-top-color:var(--on,#2196f3);animation:__spin 1s linear infinite}
@keyframes __spin{to{transform:rotate(360deg)}}
[data-lv=led]{border-radius:50%;background:var(--on,#ff3b30);box-shadow:0 0 10px var(--on,#ff3b30)}
::-webkit-scrollbar{width:4px;height:4px}
::-webkit-scrollbar-thumb{background:#9e9e9e;border-radius:2px}
[data-symbol]::before{font-family:"Font Awesome 5 Free";font-weight:900;font-style:normal}
${Object.entries(SYM).map(([k,v])=>`[data-symbol=${k}]::before{content:"\\${v}"}`).join('\n')}`;
}

H2L.previewCss=helper;
})(window.H2L=window.H2L||{});

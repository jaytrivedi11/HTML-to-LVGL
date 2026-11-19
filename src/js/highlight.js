/*
 * highlight.js
 * Tiny C syntax highlighter for the output panel.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- C syntax highlighting ---------- */
const KW=/^(void|int|int32_t|bool|const|static|extern|return|if|else|true|false|NULL|#include|#define|#ifndef|#ifdef|#endif|#ifdef|struct)$/;
function hl(src){
  return src.replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*")|(#\w+|\b[A-Za-z_]\w*\b)|(\b0x[0-9A-Fa-f]+\b|\b\d+\b)|([^\w"\/#]+|[\/"#])/g,(m,c,s,w,n,o)=>{
    if(c)return`<span class="c">${esc(c)}</span>`;if(s)return`<span class="s">${esc(s)}</span>`;
    if(w){if(KW.test(w))return`<span class="k">${w}</span>`;if(/^LV_[A-Z0-9_]+$/.test(w))return`<span class="m">${w}</span>`;if(/^lv_\w+/.test(w))return`<span class="f">${w}</span>`;return esc(w)}
    if(n)return`<span class="n">${n}</span>`;return esc(o);
  });
}

H2L.highlightC=hl;
})(window.H2L=window.H2L||{});

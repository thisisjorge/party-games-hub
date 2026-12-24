/* Dicionário sob demanda. São 310 mil palavras (4,4 MB, cerca de 1 MB comprimido) e só quem
   abre a sala precisa delas, porque é o host que confere as palavras. */
(function(){
"use strict";
let promise=null, done=false;
function load(){
  if(promise)return promise;
  promise=new Promise(function(resolve){
    if(window.PGH_WORDBOMB_LEXICON){done=true;resolve(true);return;}
    const s=document.createElement("script"); s.src="data/wordbomb-lexicon.js"; s.async=true;
    s.onload=function(){done=true;resolve(true);};
    s.onerror=function(){s.remove();promise=null;resolve(false);}; // próxima chamada tenta de novo
    document.head.appendChild(s);
  });
  return promise;
}
window.PGHLexico={carregar:load,pronto:function(){return done||!!window.PGH_WORDBOMB_LEXICON;}};
})();

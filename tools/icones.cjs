/* Gera assets/vendor/lucide-hub.js só com os ícones usados no Hub.
   A biblioteca completa (645 KB) fica no repositório como fonte e não vai para a página.
   Rode de novo sempre que usar um ícone novo: npm run icones */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),lucide=require('../assets/vendor/lucide.js');
function usados(){
 const files=['index.html',...fs.readdirSync(path.join(root,'js')).filter(f=>f.endsWith('.js')).map(f=>'js/'+f),...fs.readdirSync(path.join(root,'js/games')).map(f=>'js/games/'+f)];
 const names=new Set();
 for(const f of files)for(const m of fs.readFileSync(path.join(root,f),'utf8').matchAll(/data-lucide=\\?["']([a-z0-9-]+)/g))names.add(m[1]);
 return [...names].sort();
}
const pascal=n=>n.split('-').map(p=>p[0].toUpperCase()+p.slice(1)).join('');
function gerar(){
 const icons={};
 for(const n of usados()){const node=lucide.icons[pascal(n)]||lucide[pascal(n)];if(!node)throw new Error('Ícone desconhecido: '+n);icons[n]=node;}
 return `/**
 * @license lucide v1.43.0 - ISC (licenses/Lucide-ISC.txt)
 * Subconjunto gerado por tools/icones.cjs. Não edite à mão.
 */
(function(){
'use strict';
const icons=${JSON.stringify(icons)};
const NS='http://www.w3.org/2000/svg',base={xmlns:NS,width:24,height:24,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'};
function el(tag,attrs){const e=document.createElementNS(NS,tag);Object.keys(attrs).forEach(k=>e.setAttribute(k,attrs[k]));return e;}
function createIcons(){
 document.querySelectorAll('i[data-lucide]').forEach(function(old){
  const name=old.getAttribute('data-lucide'),node=icons[name];
  if(!node){console.warn('Ícone fora do subconjunto: '+name+'. Rode npm run icones.');return;}
  const svg=el('svg',base);
  Array.from(old.attributes).forEach(a=>svg.setAttribute(a.name,a.value));
  svg.setAttribute('class',('lucide lucide-'+name+' '+(old.getAttribute('class')||'')).trim());
  node.forEach(n=>svg.appendChild(el(n[0],n[1])));
  old.replaceWith(svg);
 });
}
window.lucide={createIcons,icons};
})();
`;
}
module.exports={gerar,usados};
if(require.main===module){const s=gerar();fs.writeFileSync(path.join(root,'assets/vendor/lucide-hub.js'),s);console.log(usados().length+' ícones, '+s.length+' bytes');}

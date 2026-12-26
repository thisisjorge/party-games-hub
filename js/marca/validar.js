/* Modo de marca: endereço e conteúdo do arquivo da marca.
   Usado na página, no build e nos testes. Só devolve campos conhecidos e já conferidos. */
(function(raiz,fabrica){
  if(typeof module==="object"&&module.exports)module.exports=fabrica();
  else raiz.PGHMarcaValidar=fabrica();
})(typeof self!=="undefined"?self:this,function(){
"use strict";
/* Riftle e Jungle Gap usam material de League of Legends e não entram em ação comercial. */
const JOGOS={
  termo:{nome:"Cinco Letras",desc:"Descubra a palavra de 5 letras em até 6 chances.",min:2,max:12,curto:1,normal:3},
  wordbomb:{nome:"Bomba de Palavras",desc:"Escreva uma palavra com as letras da bomba antes que ela estoure.",min:2,max:12,curto:2,normal:5},
  reflex:{nome:"Reflexo",desc:"Espere o sinal e toque antes de todo mundo.",min:2,max:12,curto:1,normal:2},
  stop:{nome:"Stop",desc:"Cinco categorias, uma letra e o relógio correndo.",min:2,max:8,curto:3,normal:8},
  fake:{nome:"Blefe",desc:"Invente uma resposta convincente e ache a verdadeira.",min:3,max:12,curto:2,normal:4},
  virada:{nome:"Folhinha da Virada",desc:"Escreva às cegas e descubra de quem é cada dia do ano que vem.",min:3,max:10,curto:4,normal:9}
};
const PROIBIDOS={riftle:1,jungle:1};
const ESTAMPAS=["lisa","xadrez","listras"];
const SLUG=/^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/;
const LOGO=/^[a-z0-9][a-z0-9-]{0,40}\.(?:svg|png|webp|jpg)$/;
const HEX=/^#[0-9a-fA-F]{6}$/;
const USUARIO=/^[A-Za-z0-9_](?:[A-Za-z0-9._]{0,28}[A-Za-z0-9_])?$/;

function slug(v){ v=String(v==null?"":v).trim().toLowerCase(); return SLUG.test(v)?v:null; }
function mesa(v){ v=String(v==null?"":v).trim().toUpperCase(); return /^[A-Z0-9]{1,6}$/.test(v)?v:null; }
function canal(c){ c/=255; return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4); }
function luz(hex){ return 0.2126*canal(parseInt(hex.slice(1,3),16))+0.7152*canal(parseInt(hex.slice(3,5),16))+0.0722*canal(parseInt(hex.slice(5,7),16)); }
function contraste(a,b){ const x=luz(a),y=luz(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); }
function textoSobre(fundo){ return contraste(fundo,"#ffffff")>=contraste(fundo,"#161616")?"#ffffff":"#161616"; }

function validar(dado){
  const erros=[];
  const ehObjeto=function(o){ return !!o&&typeof o==="object"&&!Array.isArray(o); };
  function campos(o,permitidos,onde){
    if(!ehObjeto(o)){ erros.push(onde+": precisa ser um objeto"); return {}; }
    Object.keys(o).forEach(function(k){ if(permitidos.indexOf(k)<0)erros.push(onde+": campo desconhecido \""+k+"\""); });
    return o;
  }
  function texto(v,max,onde){
    if(typeof v!=="string"||!v.trim()){ erros.push(onde+": escreva um texto"); return ""; }
    v=v.trim();
    if(v.length>max)erros.push(onde+": no máximo "+max+" caracteres (tem "+v.length+")");
    if(/[<>\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/.test(v))erros.push(onde+": use só texto, sem < > nem caracteres invisíveis");
    return v;
  }
  function inteiro(v,min,max,padrao,onde){
    if(v===undefined)return padrao;
    if(!Number.isInteger(v)||v<min||v>max){ erros.push(onde+": use um número inteiro de "+min+" a "+max); return padrao; }
    return v;
  }
  function cor(v,onde){ if(typeof v!=="string"||!HEX.test(v)){ erros.push(onde+": use uma cor no formato #RRGGBB"); return "#000000"; } return v.toLowerCase(); }

  const d=campos(dado,["nome","logo","cores","estampa","chamada","premio","rodada","jogos","instagram","exemplo"],"marca");
  const m={nome:texto(d.nome,40,"nome"),chamada:texto(d.chamada,80,"chamada")};
  if(typeof d.logo!=="string"||!LOGO.test(d.logo))erros.push("logo: use só o nome do arquivo dentro de marcas/logos, como minha-loja.svg");
  else m.logo=d.logo;
  const c=campos(d.cores,["principal","destaque","fundo"],"cores");
  m.cores={principal:cor(c.principal,"cores.principal"),destaque:cor(c.destaque,"cores.destaque"),fundo:cor(c.fundo,"cores.fundo")};
  if(HEX.test(c.principal||"")&&contraste(m.cores.principal,"#ffffff")<3)erros.push("cores.principal: clara demais, os botões somem no cartão branco");
  m.estampa=d.estampa===undefined?"lisa":d.estampa;
  if(ESTAMPAS.indexOf(m.estampa)<0)erros.push("estampa: use "+ESTAMPAS.join(", "));
  const p=campos(d.premio,["nome","regra","validadeMinutos","minJogadores"],"premio");
  m.premio={nome:texto(p.nome,60,"premio.nome"),regra:texto(p.regra,160,"premio.regra"),
    validadeMinutos:inteiro(p.validadeMinutos,5,1440,30,"premio.validadeMinutos"),minJogadores:inteiro(p.minJogadores,2,8,2,"premio.minJogadores")};
  const r=d.rodada===undefined?{}:campos(d.rodada,["partidas","ritmo"],"rodada");
  m.rodada={partidas:inteiro(r.partidas,1,7,3,"rodada.partidas"),ritmo:r.ritmo===undefined?"curto":r.ritmo};
  if(["curto","normal"].indexOf(m.rodada.ritmo)<0)erros.push("rodada.ritmo: use curto ou normal");
  m.jogos=[];
  if(!Array.isArray(d.jogos)||!d.jogos.length)erros.push("jogos: escolha pelo menos um de "+Object.keys(JOGOS).join(", "));
  else d.jogos.forEach(function(j){
    if(typeof j==="string"&&Object.prototype.hasOwnProperty.call(PROIBIDOS,j))erros.push("jogos: \""+j+"\" usa material da Riot Games e não pode entrar em ação de marca");
    else if(typeof j!=="string"||!Object.prototype.hasOwnProperty.call(JOGOS,j))erros.push("jogos: não existe \""+String(j).slice(0,30)+"\"");
    else if(m.jogos.indexOf(j)<0)m.jogos.push(j);
  });
  m.instagram=null;
  if(d.instagram!==undefined&&d.instagram!==null&&d.instagram!==""){
    let u=null;
    if(typeof d.instagram==="string"){
      const achou=/^(?:@|https:\/\/(?:www\.)?instagram\.com\/)([^\/?#]+)\/?$/.exec(d.instagram.trim());
      if(achou&&USUARIO.test(achou[1])&&achou[1].indexOf("..")<0)u=achou[1];
    }
    if(u)m.instagram={usuario:u,url:"https://www.instagram.com/"+u+"/"};
    else erros.push("instagram: use @usuario ou https://www.instagram.com/usuario");
  }
  if(d.exemplo!==undefined&&typeof d.exemplo!=="boolean")erros.push("exemplo: use true ou false");
  m.exemplo=d.exemplo===true;
  return {ok:!erros.length,erros:erros,marca:erros.length?null:m};
}
return {JOGOS:JOGOS,validar:validar,slug:slug,mesa:mesa,contraste:contraste,textoSobre:textoSobre};
});

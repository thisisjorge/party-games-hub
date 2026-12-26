/* Modo de marca: entrada pelo QR da mesa, placar da rodada, prêmio e folha para imprimir.
   Tudo roda no navegador. Quem lê o QR primeiro abre a mesa; os próximos entram nela.
   Textos da marca e apelidos entram sempre como texto, nunca como HTML. */
(function(){
"use strict";
const V=PGHMarcaValidar, Q=new URLSearchParams(location.search);
const PONTOS=[5,3,2], ALFABETO="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const id=V.slug(Q.get("marca")), CH_NICK="pgh_marca_apelido", CH_PREMIO="pgh_marca_premios:"+id;
let marca=null, mesa=V.mesa(Q.get("mesa")), premioAberto=null, relogio=null, cor=0, tentativa=0, naMesa=false, desenhoMesa="", ultimaVista=null, telaAcesa=null;
const $=function(i){return document.getElementById(i);};

function h(tag,attrs){
  const e=document.createElement(tag);
  Object.keys(attrs||{}).forEach(function(k){ const v=attrs[k]; if(v===false||v==null)return;
    if(k==="onclick"||k==="onsubmit"||k==="oninput"||k==="onchange")e[k]=v; else e.setAttribute(k,v===true?"":v); });
  for(let i=2;i<arguments.length;i++)[].concat(arguments[i]).forEach(function(c){ if(c!=null&&c!==false)e.append(c); });
  return e;
}
function pinta(tela){ const s=$("screen-"+tela); s.replaceChildren.apply(s,[].slice.call(arguments,1).flat().filter(Boolean)); return s; }
function mostra(tela){ UI.showScreen(tela); }
function ler(ch,padrao){ try{ const v=JSON.parse(localStorage.getItem(ch)); return v==null?padrao:v; }catch(e){ return padrao; } }
function gravar(ch,v){ try{ localStorage.setItem(ch,JSON.stringify(v)); }catch(e){} }
function hora(ms,seg){ const d=new Date(ms), z=function(n){return String(n).padStart(2,"0");}; return z(d.getHours())+":"+z(d.getMinutes())+(seg?":"+z(d.getSeconds()):""); }
function dia(ms){ return new Date(ms).toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"}); }
function plural(n,um,varios){ return n+" "+(n===1?um:varios); }
function selo(){ return marca.exemplo?h("p",{class:"selo"},"Exemplo: marca fictícia, nenhum prêmio é real."):null; }
function cabeca(){ return h("header",{class:"marca-topo"},h("img",{src:"marcas/logos/"+marca.logo,alt:"",width:72,height:72}),h("b",{},marca.nome)); }
function endereco(m){
  const base=(window.PGH_CONFIG&&PGH_CONFIG.hubUrl)||new URL(".",document.baseURI).href;
  const u=new URL(base); u.search="?marca="+id+(m?"&mesa="+m:""); return u.href;
}
function qr(texto,rotulo){
  const q=PGHQR.desenho(texto), ns="http://www.w3.org/2000/svg", s=document.createElementNS(ns,"svg"), f=document.createElementNS(ns,"rect"), p=document.createElementNS(ns,"path");
  s.setAttribute("viewBox","0 0 "+q.lado+" "+q.lado); s.setAttribute("class","qr"); s.setAttribute("role","img"); s.setAttribute("aria-label",rotulo||"QR code da mesa"); s.setAttribute("shape-rendering","crispEdges");
  f.setAttribute("width",q.lado); f.setAttribute("height",q.lado); f.setAttribute("fill","#fff"); p.setAttribute("d",q.d); p.setAttribute("fill","#000");
  s.append(f,p); return s;
}

/* ---------- entrada ---------- */
function telaEntrada(aviso){
  naMesa=false;
  const campo=h("input",{id:"apelido",maxlength:14,minlength:2,required:true,autocomplete:"nickname",spellcheck:"false",enterkeyhint:"go",placeholder:"Como te chamam?"});
  campo.value=String(ler(CH_NICK,"")).slice(0,14);
  const campoMesa=mesa&&Q.get("mesa")?null:h("input",{id:"mesa",maxlength:6,required:true,autocomplete:"off",placeholder:"Está na mesa ou no balcão",pattern:"[A-Za-z0-9]{1,6}",title:"Só letras e números"});
  if(campoMesa&&mesa)campoMesa.value=mesa;
  const meus=premiosValidos();
  pinta("home",cabeca(),selo(),
    aviso?h("p",{class:"aviso",role:"status"},aviso):null,
    meus.map(function(p){ return h("button",{type:"button",class:"btn vivo",onclick:function(){abrePremio(p);}},"Ver meu prêmio: "+p.premio); }),
    h("h1",{},marca.chamada),
    h("form",{class:"comanda",onsubmit:function(e){ e.preventDefault(); const n=campo.value.trim(); const m=campoMesa?V.mesa(campoMesa.value):mesa;
        if(n.length<2){ UI.toast("Escreva um apelido com 2 letras ou mais","warn"); campo.focus(); return; }
        if(!m){ UI.toast("Escreva o número da mesa","warn"); campoMesa.focus(); return; }
        mesa=m; gravar(CH_NICK,n); entrar(n); }},
      mesa&&!campoMesa?h("p",{class:"mesa-n"},"Mesa "+mesa):null,
      h("label",{for:"apelido"},"Seu apelido"),campo,
      campoMesa?[h("label",{for:"mesa"},"Número da mesa"),campoMesa]:null,
      h("button",{class:"btn",id:"jogar"},"Jogar")),
    h("section",{class:"premio-resumo"},h("h2",{},"Quem ganha a rodada leva"),h("p",{class:"premio-nome"},marca.premio.nome),h("p",{},marca.premio.regra)),
    h("p",{class:"miudo"},"Grátis e sem cadastro. Ganha quem faz mais pontos, sem sorteio."),
    marca.instagram?h("p",{class:"miudo"},h("a",{href:marca.instagram.url,target:"_blank",rel:"noopener noreferrer"},"Instagram: @"+marca.instagram.usuario)):null);
  mostra("home");
}

/* ---------- achar ou abrir a mesa ---------- */
function espera(texto){
  pinta("espera",cabeca(),h("p",{class:"aviso grande",role:"status"},texto),h("button",{type:"button",class:"btn-texto",onclick:function(){ tentativa++; solta(); telaEntrada(); }},"Cancelar"));
  if(PGHStore.screen!=="espera")mostra("espera");
}
function solta(){ PGHStore.roomCode=null; PGHStore.reconnecting=false; Net.disconnect(); PGHStore.players=[]; PGHStore.isHost=false; PGHStore.gamePhase="lobby"; PGHStore.marcaRodada=null; GameManager.cleanup(); }
function dorme(ms){ return new Promise(function(r){setTimeout(r,ms);}); }
function eu(){ return {id:PGHStore.playerId,nickname:PGHStore.profile.nickname,avatar:"data:,"}; }
function sala(n){ return "marca-"+id+"-"+mesa.toLowerCase()+"-"+n; }
async function tentaEntrar(n,ms){
  PGHStore.roomCode=null; let fim;
  const limite=new Promise(function(_,rej){ fim=setTimeout(function(){rej(new Error("SEM_RESPOSTA"));},ms); });
  try{ await Promise.race([Net.joinRoom(sala(n),eu(),false),limite]); return "ok"; }
  catch(e){ solta(); const m=String(e&&e.message);
    return ["ROOM_NOT_FOUND","GAME_RUNNING","ROOM_FULL","ALREADY_CONNECTED","P2P_OFFLINE"].find(function(k){return m.indexOf(k)>=0;})||(/network|SIGNALING|server|socket/i.test(m)?"SEM_REDE":"SEM_RESPOSTA"); }
  finally{ clearTimeout(fim); }
}
async function entrar(nick){
  const minha=++tentativa, segue=function(){return minha===tentativa;};
  PGHStore.profile.nickname=nick; PGHStore.playerId=PGHHelpers.uid("pl_"); PGHStore.marcaRodada=null; desenhoMesa="";
  espera("Procurando a mesa "+mesa+"...");
  for(let volta=0;volta<60&&segue();volta++){
    let livre=0, ocupada=false;
    for(let n=1;n<=2&&segue();n++){
      let r=await tentaEntrar(n,5000);
      // duas pessoas leram o QR no mesmo segundo: a mesa acabou de abrir, então vale repetir antes de desistir dela
      if(r==="SEM_RESPOSTA"&&segue())r=await tentaEntrar(n,8000);
      if(!segue())return;
      if(r==="ok"){ if(PGHStore.isHost)return; entrou(); return; }
      if(r==="ROOM_FULL"){ telaEntrada("Esta mesa já tem 12 pessoas."); return; }
      if(r==="P2P_OFFLINE"||r==="SEM_REDE"){ telaEntrada("Não deu para conectar. Confira a internet e tente de novo."); return; }
      if(r==="GAME_RUNNING"){ ocupada=true; break; }
      if(r==="ROOM_NOT_FOUND"&&!livre)livre=n;
      // SEM_RESPOSTA: quem abriu caiu há pouco; usa a segunda vaga da mesma mesa
    }
    if(ocupada){ espera("A mesa "+mesa+" está no meio de uma partida. Você entra assim que ela terminar."); await dorme(5000); continue; }
    if(!livre){ espera("Quase lá, a mesa está sendo liberada..."); await dorme(4000); continue; }
    try{ PGHStore.roomCode=null; await Net.createHost(sala(livre),eu(),4); if(!segue())return; novaRodada(); PGHLexico.carregar(); entrou(); return; }
    catch(e){ solta(); if(!segue())return; await dorme(400+Math.random()*900); } // alguém abriu no mesmo instante: procura de novo
  }
  if(segue())telaEntrada("Não deu para entrar na mesa. Tente de novo em um minuto.");
}
function entrou(){
  naMesa=true; AudioManager.play("join"); telaMesa(true); mostra("lobby");
  try{ if(navigator.wakeLock)navigator.wakeLock.request("screen").then(function(w){telaAcesa=w;}).catch(function(){}); }catch(e){}
}
async function sair(){
  const outros=PGHStore.players.filter(function(p){return p.connected;}).length>1;
  if(PGHStore.isHost&&outros){ const ok=await UI.arcadeConfirm({title:"Fechar a mesa?",message:"Você abriu esta mesa. Se sair, a rodada termina para todos.",confirmLabel:"Sair",cancelLabel:"Ficar",danger:true,icon:""}); if(!ok)return; }
  tentativa++;
  if(PGHStore.isHost){ try{Net.hostBroadcastRaw(Net.mkMsg("ROOM_CLOSED",{}));}catch(e){} } else Net.sendToHost({type:"PLAYER_LEFT",payload:{}});
  await dorme(300); solta(); try{ if(telaAcesa)telaAcesa.release(); }catch(e){} telaEntrada();
}

/* ---------- rodada (quem abriu a mesa é quem soma) ---------- */
function novaRodada(){
  PGHStore.players.forEach(function(p){p.sessionScore=0;});
  PGHStore.marcaRodada={id:PGHHelpers.uid("r_"),feitas:0,total:marca.rodada.partidas,placar:{},ultima:null,empate:false,fim:null};
}
function somaPartida(pl,standings){
  const r=PGHStore.marcaRodada; if(!r||r.fim)return;
  let lugar=0; const linhas=standings.map(function(s,i){
    if(i===0||s.points!==standings[i-1].points)lugar=i;
    const p=PGHHelpers.getPlayer(s.playerId), feitos=Math.max(0,Math.round(s.points||0)), ganhou=feitos>0?(PONTOS[lugar]||1):0;
    const nome=p?p.nickname:(r.placar[s.playerId]||{}).nome||"Saiu da mesa", linha=r.placar[s.playerId]||(r.placar[s.playerId]={nome:nome,pontos:0});
    linha.pontos+=ganhou; return {id:s.playerId,nome:nome,feitos:feitos,ganhou:ganhou};
  });
  r.feitas++; r.ultima={jogo:pl.gameId,linhas:linhas,palavra:pl.extra&&pl.extra.secret||null}; r.empate=false;
  if(r.feitas<r.total)return;
  const presentes=PGHStore.players.filter(function(p){return p.connected;}).map(function(p){return {id:p.id,nome:p.nickname,pontos:(r.placar[p.id]||{}).pontos||0};}).sort(function(a,b){return b.pontos-a.pontos;});
  if(presentes.length&&presentes[0].pontos>0&&(!presentes[1]||presentes[0].pontos>presentes[1].pontos)){
    const agora=Date.now(); r.fim={vencedor:presentes[0].id,nome:presentes[0].nome,codigo:codigo(),em:agora,ate:agora+marca.premio.validadeMinutos*60000};
  }else r.empate=true; // empate não vira sorteio: joga mais uma
}
function codigo(){ const b=crypto.getRandomValues(new Uint32Array(6)); return Array.from(b,function(n){return ALFABETO[n%ALFABETO.length];}).join("").replace(/^(...)/,"$1-"); }
function aoTerminar(pl,standings){
  if(PGHStore.isHost)somaPartida(pl,standings);
  setTimeout(function(){ // depois que o jogo termina de avisar a sala
    if(!PGHStore.roomCode)return;
    GameManager.cleanup(); document.body.classList.remove("wb-danger");
    if(PGHStore.isHost){ PGHStore.gamePhase="lobby"; Rooms.broadcastFullSync(); }
    telaMesa(true); if(PGHStore.screen==="game")mostra("lobby");
    AudioManager.play("coin"); vePremio();
  },0);
}
function minimo(j){ return Math.max(marca.premio.minJogadores,V.JOGOS[j].min); }
function comeca(j){
  const n=PGHStore.players.filter(function(p){return p.connected;}).length, g=V.JOGOS[j];
  if(n<minimo(j)){ UI.toast(g.nome+" precisa de "+minimo(j)+" pessoas","warn"); return; }
  if(n>g.max){ UI.toast(g.nome+" vai até "+g.max+" pessoas","warn"); return; }
  if(!PGHStore.marcaRodada||PGHStore.marcaRodada.fim)novaRodada();
  PGHStore.selectedGame=j; GameManager.startGame();
}

/* ---------- mesa: placar e cardápio de jogos ---------- */
function telaMesa(forca){
  if(!naMesa||!marca)return;
  const r=PGHStore.marcaRodada||{feitas:0,total:marca.rodada.partidas,placar:{},ultima:null,fim:null}, host=PGHStore.isHost;
  const gente=PGHStore.players.filter(function(p){return p.connected;}), assina=JSON.stringify([r,host,gente.map(function(p){return [p.id,p.nickname];}),premiosValidos().length]);
  if(!forca&&assina===desenhoMesa)return; desenhoMesa=assina;
  const qrAberto=$("chamar")&&$("chamar").open;
  const linhas=gente.map(function(p){ return {id:p.id,nome:p.nickname,pontos:(r.placar[p.id]||{}).pontos||0,host:p.isHost}; }).sort(function(a,b){return b.pontos-a.pontos;});
  const falta=marca.premio.minJogadores-gente.length, dono=(PGHHelpers.hostPlayer()||{}).nickname||"quem abriu a mesa";
  let resultado=null;
  if(r.fim)resultado=h("section",{class:"vencedor"},h("h1",{},r.fim.nome+" ganhou a rodada"),h("p",{class:"premio-nome"},marca.premio.nome),
    h("p",{},"Código ",h("b",{class:"codigo"},r.fim.codigo),". Vale até "+hora(r.fim.ate-PGHStore.clockOffset)+"."),
    h("p",{class:"miudo"},"O código tem que ser igual neste celular e no de quem ganhou."),
    r.fim.vencedor===PGHStore.playerId?h("button",{type:"button",class:"btn vivo",id:"ver-premio",onclick:function(){ const p=guardados().find(function(x){return x.codigo===r.fim.codigo;}); if(p)abrePremio(p); }},"Mostrar meu prêmio"):null);
  else if(r.ultima)resultado=h("section",{class:"ultima"},h("h2",{},r.empate?"Empate na mesa":"Partida "+r.feitas+" de "+r.total),
    r.ultima.palavra?h("p",{},"A palavra era ",h("b",{},r.ultima.palavra),"."):null,
    h("ol",{class:"lista"},r.ultima.linhas.map(function(l){ return h("li",{},h("span",{},l.nome),h("i",{}),h("b",{},l.ganhou?"+"+l.ganhou:"0")); })),
    r.ultima.jogo==="virada"&&window.PGHFolhinha&&PGHFolhinha.tem()?h("button",{type:"button",class:"btn-contorno",id:"salvar-folhinha",onclick:PGHFolhinha.salva},"Salvar a folhinha em imagem"):null,
    r.empate?h("p",{},"Joguem mais uma para desempatar. O prêmio não é sorteado."):null);
  const cardapio=host
    ?h("section",{class:"cardapio"},h("h2",{},r.fim?"Jogar outra rodada":"Escolha o jogo"),
      falta>0?h("p",{class:"aviso"},"Falta"+(falta>1?"m ":" ")+plural(falta,"pessoa","pessoas")+" para começar."):null,
      marca.jogos.map(function(j){ const g=V.JOGOS[j], pode=gente.length>=minimo(j)&&gente.length<=g.max;
        return h("button",{type:"button",class:"prato","data-jogo":j,disabled:!pode,onclick:function(){comeca(j);}},
          h("span",{class:"prato-linha"},h("b",{},g.nome),h("i",{}),h("span",{},"até "+g[marca.rodada.ritmo]+" min")),
          h("small",{},!pode&&falta<=0?(gente.length>g.max?"Vai até "+g.max+" pessoas.":"Precisa de "+minimo(j)+" pessoas."):g.desc)); }))
    :h("section",{class:"cardapio"},h("h2",{},r.fim?"Rodada encerrada":"Aguarde"),h("p",{},dono+" escolhe o próximo jogo. A tela muda sozinha."));
  pinta("lobby",
    h("div",{class:"mesa-topo"},cabeca(),h("button",{type:"button",class:"btn-texto",id:"sair",onclick:sair},"Sair")),selo(),
    h("div",{class:"colunas"},
      h("div",{},resultado,
        h("section",{class:"comanda"},h("p",{class:"mesa-n"},"Mesa "+mesa),
          h("ol",{class:"lista placar",id:"placar"},linhas.map(function(l){ return h("li",{class:l.id===PGHStore.playerId?"eu":null},h("span",{},l.nome+(l.id===PGHStore.playerId?" (você)":"")),h("i",{}),h("b",{},l.pontos)); })),
          h("p",{class:"miudo"},"Rodada de "+plural(r.total,"partida","partidas")+". Em cada uma: 5 pontos para o 1º lugar, 3 para o 2º, 2 para o 3º e 1 para os outros."))),
      h("div",{},cardapio,
        h("details",{class:"chamar",id:"chamar",open:falta>0||qrAberto},h("summary",{},"Chamar mais gente para a mesa"),qr(endereco(mesa)),h("p",{class:"miudo"},"É só ler este código com a câmera do celular.")),
        h("button",{type:"button",class:"btn-texto",onclick:function(e){ const on=!PGHStore.settings.sound; AudioManager.setEnabled(on); e.target.textContent=on?"Desligar o som":"Ligar o som"; }},PGHStore.settings.sound?"Desligar o som":"Ligar o som"))));
}

/* ---------- prêmio ---------- */
function guardados(){ const l=ler(CH_PREMIO,[]); return Array.isArray(l)?l.filter(function(p){return p&&typeof p.codigo==="string"&&Number.isFinite(p.ate);}):[]; }
function premiosValidos(){ return guardados().filter(function(p){return !p.entregue&&p.ate>Date.now();}); }
function salvaPremio(p){ gravar(CH_PREMIO,[p].concat(guardados().filter(function(x){return x.codigo!==p.codigo;})).slice(0,10)); }
function vePremio(){
  const f=(PGHStore.marcaRodada||{}).fim;
  if(!f||f.vencedor!==PGHStore.playerId||ultimaVista===f.codigo)return;
  ultimaVista=f.codigo;
  const p={codigo:f.codigo,nome:PGHStore.profile.nickname,mesa:mesa,premio:marca.premio.nome,regra:marca.premio.regra,em:f.em-PGHStore.clockOffset,ate:f.ate-PGHStore.clockOffset,entregue:null};
  salvaPremio(p); abrePremio(p,true); AudioManager.play("victory");
}
function abrePremio(p,novo){
  premioAberto=p; let confirma=null;
  const tique=h("button",{type:"button",class:"tique",id:"tique","aria-label":"Relógio ao vivo. Toque para trocar a cor.",onclick:function(){ cor=(cor+1)%4; tique.dataset.cor=cor; }},h("span",{id:"relogio"},""),h("small",{},"Toque aqui: a cor muda na hora"));
  tique.dataset.cor=cor;
  const entrega=h("button",{type:"button",class:"btn-contorno",id:"entregar",onclick:function(){
    if(!confirma){ entrega.textContent="Toque de novo para confirmar"; confirma=setTimeout(function(){confirma=null;entrega.textContent="Atendente: marcar como entregue";},4000); return; }
    clearTimeout(confirma); p.entregue=Date.now(); salvaPremio(p); abrePremio(p); }},"Atendente: marcar como entregue");
  pinta("premio",h("article",{class:"bilhete"+(p.entregue?" usado":"")+(novo?" novo":""),id:"bilhete"},cabeca(),selo(),
      h("h1",{},p.nome+" ganhou"),h("p",{class:"premio-nome"},p.premio),
      h("p",{class:"codigo grande",id:"codigo"},p.codigo),
      p.entregue?h("p",{class:"carimbo"},"Entregue às "+hora(p.entregue)):[tique,h("p",{class:"prazo",id:"prazo",role:"status"})],
      h("dl",{},h("dt",{},"Mesa"),h("dd",{},p.mesa),h("dt",{},"Ganhou em"),h("dd",{},dia(p.em)+", "+hora(p.em)),h("dt",{},"Vale até"),h("dd",{},hora(p.ate)),h("dt",{},"Regra"),h("dd",{},p.regra)),
      p.entregue?null:[h("p",{class:"miudo"},"Atendente: confira o relógio andando e o mesmo código no celular de outra pessoa da mesa."),entrega]),
    h("button",{type:"button",class:"btn-texto",id:"voltar",onclick:function(){ premioAberto=null; clearInterval(relogio); if(naMesa){telaMesa(true);mostra("lobby");}else telaEntrada(); }},"Voltar"));
  clearInterval(relogio); if(!p.entregue){ relogio=setInterval(anda,250); }
  mostra("premio"); if(!p.entregue)anda();
}
function anda(){
  const p=premioAberto, r=$("relogio"), z=$("prazo"); if(!p||!r||!z)return;
  const agora=Date.now(), falta=Math.max(0,Math.ceil((p.ate-agora)/1000));
  r.textContent=hora(agora,true);
  const t=falta?"Vale por mais "+(falta>=3600?Math.floor(falta/3600)+" h ":"")+Math.floor(falta%3600/60)+" min "+String(falta%60).padStart(2,"0")+" s":"Prazo encerrado";
  if(z.textContent!==t)z.textContent=t;
  if(!falta&&!$("bilhete").classList.contains("usado")){ $("bilhete").classList.add("usado"); $("entregar").disabled=true; }
}

/* ---------- folha para imprimir ---------- */
function telaFolha(){
  let tam="A5", de=1, ate=1, semNumero=!mesa;
  const regra=document.head.appendChild(document.createElement("style"));
  const area=h("div",{id:"folhas"}), aviso=h("p",{class:"aviso",id:"aviso-endereco"});
  const n=function(idc,rot,v,f){ const i=h("input",{id:idc,type:"number",min:1,max:200,inputmode:"numeric",onchange:function(){f(Math.min(200,Math.max(1,parseInt(i.value,10)||1)));desenha();}}); i.value=v; return h("label",{},rot,i); };
  function folha(m){
    const url=endereco(m);
    const cheia=marca.chamada.length+marca.premio.nome.length+marca.premio.regra.length>170;
    return h("article",{class:"folha "+tam+(cheia?" cheia":""),"data-url":url},h("div",{class:"folha-faixa"}),cabeca(),h("h1",{class:marca.chamada.length>44?"longa":null},marca.chamada),
      h("div",{class:"folha-qr"},qr(url),h("p",{},m?"Mesa "+m:"Jogos da mesa")),
      h("ol",{class:"passos"},h("li",{},"Abra a câmera e aponte para o código."),h("li",{},m?"Escreva seu apelido e toque em Jogar.":"Escreva seu apelido e o número da mesa."),h("li",{},"Chame a mesa: todos leem o mesmo código.")),
      h("div",{class:"folha-premio"},h("span",{},"Quem ganha a rodada leva"),h("b",{},marca.premio.nome),h("small",{},marca.premio.regra)),
      h("p",{class:"folha-pe"},(marca.exemplo?"Exemplo: marca fictícia. ":"")+"Grátis. Ganha quem faz mais pontos, sem sorteio."));
  }
  function desenha(){
    regra.textContent="@page{size:"+(tam==="A5"?"148mm 210mm":"105mm 148mm")+";margin:0}";
    const l=[]; if(semNumero)l.push(null); else for(let i=Math.min(de,ate);i<=Math.max(de,ate)&&l.length<100;i++)l.push(String(i));
    if(mesa&&!semNumero&&de===1&&ate===1&&!/^\d+$/.test(mesa))l.splice(0,1,mesa);
    area.replaceChildren.apply(area,l.map(folha));
    const u=new URL(endereco()), local=u.protocol!=="https:"; aviso.hidden=!local; aviso.textContent=local?"Atenção: este QR code aponta para "+u.host+" e só funciona neste computador. Abra a folha no site publicado antes de imprimir.":"";
  }
  if(mesa&&/^\d+$/.test(mesa))de=ate=Math.min(200,Math.max(1,+mesa));
  const sel=h("select",{id:"tamanho",onchange:function(){tam=sel.value;desenha();}},h("option",{value:"A5"},"A5 (148 x 210 mm)"),h("option",{value:"A6"},"A6 (105 x 148 mm)"));
  const chk=h("input",{type:"checkbox",id:"sem-numero",onchange:function(){semNumero=chk.checked;desenha();}}); chk.checked=semNumero;
  pinta("folha",h("div",{class:"folha-controles"},h("h1",{},"Folha da mesa"),aviso,h("div",{class:"campos"},h("label",{},"Tamanho",sel),n("de","Da mesa",de,function(v){de=v;semNumero=chk.checked=false;}),n("ate","Até a mesa",ate,function(v){ate=v;semNumero=chk.checked=false;}),h("label",{class:"caixa"},chk,"Folha única, sem número")),
    h("button",{type:"button",class:"btn",id:"imprimir",onclick:function(){window.print();}},"Imprimir"),h("p",{class:"miudo"},"Na impressão, escolha o mesmo tamanho de papel, escala 100% e ligue os gráficos de fundo.")),area);
  desenha(); mostra("folha"); document.body.classList.add("imprimindo");
}

/* ---------- começo ---------- */
function erro(texto){ $("screen-espera").replaceChildren(h("h1",{},"Não achei essa página"),h("p",{},texto),h("p",{},h("a",{href:"index.html"},"Ir para o Party Games Hub"))); }
function veste(){
  const s=document.documentElement.style, c=marca.cores;
  Object.keys(c).forEach(function(k){ s.setProperty("--"+k,c[k]); s.setProperty("--sobre-"+k,V.textoSobre(c[k])); });
  document.documentElement.dataset.estampa=marca.estampa;
  document.title=marca.nome+": jogos da mesa";
}
async function abre(){
  // o perfil do Hub (XP, avatar, tokens) fica intocado: aqui só existe o apelido
  PGHStore.settings=PGHStorage.loadSettings(); PGHStore.settings.reducedEffects=matchMedia("(prefers-reduced-motion: reduce)").matches;
  PGHStorage.saveProfile=PGHStorage.saveSession=function(){}; ProfileManager.avatarUrl=function(){return "data:,";};
  PGHStore.profile={nickname:"",level:1};
  if(!id){ erro("O endereço da marca está incompleto. Leia o QR code de novo."); return; }
  try{
    const resp=await fetch("marcas/"+id+".json",{cache:"no-cache"}); if(!resp.ok)throw new Error("sem arquivo");
    const r=V.validar(await resp.json());
    if(!r.ok){ console.error("Marca com erro:\n"+r.erros.join("\n")); erro("O arquivo desta marca tem erros. Quem cuida do site pode conferir com npm run marcas."); return; }
    marca=r.marca;
  }catch(e){ erro("Esta marca não existe ou saiu do ar. Fale com o atendente."); return; }
  veste();
  PGHStore.partidaCurta=marca.rodada.ritmo==="curto";
  Object.keys(V.JOGOS).forEach(function(j){ const g=GameManager.get(j); if(g){ g.name=V.JOGOS[j].nome; g.introWarn=null; } });
  window.PGH_TERMO_WORDS=PGH_TERMO_WORDS.filter(function(p){return ["NEGRO","VERME","TIROS"].indexOf(p)<0;});
  Rooms.renderLobby=function(){telaMesa(false);};
  Rooms.leaveRoom=Rooms.roomClosed=function(){ if(!naMesa)return; const comPremio=premioAberto; tentativa++; solta(); telaEntrada("A mesa foi fechada. Toque em Jogar para abrir outra."); if(comPremio)abrePremio(comPremio); };
  PGHBus.on("room",function(){ telaMesa(false); if(PGHStore.gamePhase==="lobby")vePremio(); });
  PGHBus.on("screen",function(t){ if(t==="game")$("encerrar").hidden=!PGHStore.isHost; });
  $("encerrar").onclick=async function(){ const ok=await UI.arcadeConfirm({title:"Encerrar a partida?",message:"Os pontos desta partida não contam.",confirmLabel:"Encerrar",cancelLabel:"Continuar",danger:true,icon:""}); if(ok&&PGHStore.isHost)GameManager.quitToLobby(); };
  document.addEventListener("pointerdown",function(){AudioManager.unlock();},{passive:true});
  document.addEventListener("keydown",function(e){ // teclado físico no Cinco Letras
    if(GameManager.current!=="termo"||PGHStore.screen!=="game"||e.ctrlKey||e.metaKey||e.altKey)return;
    if(/^[a-zA-Z]$/.test(e.key))TermoPressKey(e.key.toUpperCase()); else if(e.key==="Backspace")TermoPressKey("BACK"); else if(e.key==="Enter"&&!(e.target&&e.target.tagName==="BUTTON"))TermoPressKey("ENTER");
  });
  document.addEventListener("visibilitychange",function(){ if(!document.hidden&&naMesa&&navigator.wakeLock)navigator.wakeLock.request("screen").then(function(w){telaAcesa=w;}).catch(function(){}); });
  if(Q.get("folha"))telaFolha(); else telaEntrada();
}
/* o que os jogos do Hub esperam encontrar e aqui não se usa */
const nada=function(){};
window.Chat={sys:nada,clear:nada,receive:nada,receiveReaction:nada};
window.Achievements={checkTermo:nada,checkWordCombo:nada,checkPostGame:nada};
window.PGHMarca={aoTerminar:aoTerminar};
document.addEventListener("DOMContentLoaded",abre);
})();

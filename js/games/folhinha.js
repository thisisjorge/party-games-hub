/* Folhinha da Virada: cada um escreve um pedaço sem ver a frase, o grupo vota em segredo de quem é
   aquele dia do ano que vem, e tudo vira uma cápsula para salvar e conferir depois. */
(function(){
'use strict';
const C=PGHParty,B=PGH_FOLHINHA,ID='virada',MAX_JOGADORES=10,MAX_TEXTO=40,DIA=86400000,GUARDA='pgh_capsulas_v1';
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const SEMANA=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
const TEMPO={votar:30000,revelar:18000,passar:9000,guardar:40000};
const PONTO={maioria:200,risada:100};
const sorteia=a=>a[Math.floor(Math.random()*a.length)];
const tipos=molde=>[...molde.matchAll(/\{([A-Z])\}/g)].map(m=>m[1]).filter(t=>t!=='Q');
const lista=nomes=>nomes.length<2?(nomes[0]||''):nomes.slice(0,-1).join(', ')+' e '+nomes[nomes.length-1];
const dois=n=>String(n).padStart(2,'0');
/* a data anda sempre como texto AAAA-MM-DD, montada ao meio-dia para não escorregar de fuso */
const data=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d);return m?new Date(+m[1],m[2]-1,+m[3],12):new Date(NaN);};
const chave=t=>{const d=new Date(t);return d.getFullYear()+'-'+dois(d.getMonth()+1)+'-'+dois(d.getDate());};

/* ---------- texto digitado ---------- */
function limpa(v){return (typeof v==='string'||typeof v==='number'?String(v):'').slice(0,400).replace(/[\u0000-\u001f\u007f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,' ').replace(/\s+/g,' ').trim();}
/* confere e encaixa a palavra na frase: quem esquece o "na" ou o "porque" não estraga a folha */
function encaixa(tipo,v){
 let t=Array.from(limpa(v)).slice(0,MAX_TEXTO).join('').trim();
 if(tipo==='N'){t=t.replace(/[.\s]/g,'');return /^\d{1,4}$/.test(t)&&+t>=2?String(+t):null;}
 t=t.replace(/^["“”']+|["“”']+$/g,'').replace(/[.,;:]+$/,'').trim();
 if(Array.from(t).length<2)return null;
 if(tipo==='F')return t;
 const primeira=C.norm(t).split(' ')[0],minuscula=()=>t.charAt(0).toLowerCase()+t.slice(1);
 if(tipo==='A')return /R(-(SE|LO|LA|LHE|ME))?$|^(SE|NAO)$/.test(primeira)?minuscula():'mexer com '+t;
 if(tipo==='C')return /^(UM|UMA|UNS|UMAS|O|A|OS|AS|DOIS|DUAS|MEU|MINHA)$/.test(primeira)?minuscula():t;
 if(tipo==='O')return /^(NO|NA|NOS|NAS|EM|NUM|NUMA|DENTRO|ATRAS|DEBAIXO|EMBAIXO|AO|AOS|A|AS|PERTO|LONGE|SOB|SOBRE|ENTRE|FORA|LA|ALI|AQUI|JUNTO|POR|PELO|PELA)$/.test(primeira)?minuscula():'em '+t;
 if(tipo==='M')return /^(PORQUE|POR|PRA|PARA|PELO|PELA|SO|GRACAS|DEPOIS|ANTES)$/.test(primeira)?minuscula():'por causa de '+t;
 return /^(COM|SEM|DE|DO|DA|NO|NA|EM|NUM|NUMA|A|AO|IGUAL|FEITO|QUE|ENQUANTO|SO|TODO|TODA|MUITO|BEM)$/.test(primeira)?minuscula():'com '+t;
}

/* ---------- frase: lista de pedaços, usada na tela e na imagem ---------- */
function monta(molde,pecas,quem,plural){
 const partes=[];let resto=String(molde).replace(/\[([^|\]]*)\|([^\]]*)\]/g,(_,um,varios)=>plural?varios:um),m;
 const comeca=()=>{const antes=partes.map(p=>p.t).join('');return !antes||/[.!?]\s*$/.test(antes);};
 const maiuscula=t=>t.charAt(0).toUpperCase()+t.slice(1);
 while((m=/\{([A-Z])\}/.exec(resto))){
  if(m.index)partes.push({t:resto.slice(0,m.index)});
  if(m[1]==='Q')partes.push({q:true,t:quem||''});
  else{const v=String(pecas?.[m[1]]??'...');partes.push({p:m[1],t:m[1]==='F'?'“'+v+'”':comeca()?maiuscula(v):v});}
  resto=resto.slice(m.index+m[0].length);
 }
 // a frase dita pode terminar com ? ou !, e aí o ponto final do molde sobra
 if(resto){const ultima=partes[partes.length-1];if(resto==='.'&&ultima?.p==='F'&&/[?!]”$/.test(ultima.t))resto='';if(resto)partes.push({t:resto});}
 return partes;
}

/* ---------- host ---------- */
let usados=new Set();
function compra(qtd,n){ // moldes sem repetir entre partidas da mesma noite
 const serve=t=>tipos(t).length===n&&!usados.has(t);
 if(B.moldes.filter(serve).length<qtd)B.moldes.filter(t=>tipos(t).length===n).forEach(t=>usados.delete(t));
 const r=C.shuffle(B.moldes.filter(serve)).slice(0,qtd);r.forEach(t=>usados.add(t));return r;
}
function plano(n,curto){ // quantas lacunas por pessoa e quantas folhas em cada bloco
 const cada=n<=3?3:n<=6?2:1,total=cada*n,folhas=Math.max(Math.ceil(total/3),Math.min(curto?3:n===6?4:5,Math.floor(total/2)));
 return {cada,folhas,triplas:total-2*folhas};
}
function createInitialState(ids,opts){
 const agora=Date.now(),d=new Date(agora),ano=d.getMonth()>=6?d.getFullYear()+1:d.getFullYear();
 const st={id:PGHHelpers.uid('cap_'),ids:ids.slice(0,MAX_JOGADORES),nomes:{},ano,criada:agora,curto:!!opts?.short,bloco:0,blocos:opts?.short?1:2,folhas:[],atual:-1,scores:{},passes:{},
  meia:d.getMonth()===11&&d.getDate()===31?new Date(d.getFullYear()+1,0,1).getTime():null,parada:false,virou:false,presentes:''};
 st.ids.forEach(id=>st.scores[id]=0);nomeia(st);comecaBloco(st);return st;
}
function nomeia(st){st.ids.forEach(id=>{const p=PGHHelpers.getPlayer(id);if(p?.nickname)st.nomes[id]=limpa(p.nickname).slice(0,14)||'Jogador';else st.nomes[id]||='Jogador';});}
function dias(st,qtd){ // o ano é fatiado: cada bloco pega a sua parte e as folhas saem em ordem
 const ini=Math.max(new Date(st.ano,0,2,12).getTime(),st.criada+DIA),fim=new Date(st.ano,11,30,12).getTime(),fatia=(fim-ini)/(st.blocos*qtd);
 return Array.from({length:qtd},(_,i)=>chave(ini+fatia*((st.bloco-1)*qtd+i+Math.random()*.9)));
}
function comecaBloco(st){
 st.bloco++;const gente=C.shuffle(C.active(st)),quem=gente.length?gente:st.ids,p=plano(quem.length,st.curto);
 const moldes=C.shuffle([...compra(p.triplas,3),...compra(p.folhas-p.triplas,2)]),d=dias(st,moldes.length);
 const folhas=moldes.map((molde,i)=>({d:d[i],molde,lacunas:tipos(molde).map(tipo=>({tipo,pergunta:sorteia(B.lacunas[tipo].perguntas),autor:null,texto:null})),votos:{},donos:[],risos:{},rasgada:false}));
 st.pedidos={};quem.forEach(id=>st.pedidos[id]=[]);
 // distribui em roda, folha por folha: ninguém escreve dois pedaços da mesma frase enquanto houver gente
 let vez=0;folhas.forEach(f=>f.lacunas.forEach(l=>{l.autor=quem[vez++%quem.length];st.pedidos[l.autor].push(l);}));
 st.folhas.push(...folhas);st.inicioBloco=st.folhas.length-folhas.length;st.phase='escrever';st.endsAt=Date.now()+30000+25000*Math.max(...Object.values(st.pedidos).map(l=>l.length));
}
const devendo=st=>C.active(st).filter(id=>(st.pedidos[id]||[]).some(l=>l.texto===null));
function fechaEscrita(st){
 st.folhas.slice(st.inicioBloco).forEach(f=>f.lacunas.forEach(l=>{if(l.texto===null){l.autor=null;l.texto=encaixa(l.tipo,sorteia(B.lacunas[l.tipo].ideias));}}));
 abreFolha(st,st.inicioBloco);
}
function abreFolha(st,i){st.atual=i;st.phase='votar';st.endsAt=Date.now()+TEMPO.votar;const a=C.active(st);st.folhas[i].candidatos=(a.length>1?a:st.ids).slice();}
const semVoto=st=>C.active(st).filter(id=>st.folhas[st.atual].votos[id]===undefined);
function revela(st){
 const f=st.folhas[st.atual],conta={};Object.values(f.votos).forEach(v=>conta[v]=(conta[v]||0)+1);
 const topo=Math.max(0,...Object.values(conta)),eleitos=f.candidatos.filter(id=>topo&&conta[id]===topo);
 // empate de dois ou três: dividem a folha. Mais do que isso, ou ninguém votou: é de todo mundo
 f.conta=conta;f.empate=eleitos.length>1;f.todos=!eleitos.length||eleitos.length>3||eleitos.length===f.candidatos.length;f.donos=f.todos?[]:eleitos;
 Object.entries(f.votos).forEach(([id,v])=>{if(eleitos.includes(v))st.scores[id]=(st.scores[id]||0)+PONTO.maioria;});
 st.phase='revelar';st.endsAt=Date.now()+TEMPO.revelar;
}
function avanca(st,h){
 if(st.phase==='escrever')fechaEscrita(st);
 else if(st.phase==='votar')revela(st);
 else if(st.phase==='revelar'){
  if(st.atual+1<st.folhas.length)abreFolha(st,st.atual+1);
  else if(st.bloco<st.blocos)comecaBloco(st);
  else if(st.meia&&!st.virou&&Date.now()<st.meia-15000){st.phase='guardar';st.endsAt=Date.now()+TEMPO.guardar;}
  else return acaba(st,h);
 }else return acaba(st,h);
 h.broadcastState();
}
function acaba(st,h){
 if(st.phase==='ended')return;st.phase='ended';
 const folhas={};st.folhas.forEach(f=>{if(!f.rasgada)(f.donos||[]).forEach(id=>folhas[id]=(folhas[id]||0)+1);});
 const cheia=Object.entries(folhas).sort((a,b)=>b[1]-a[1])[0];
 const extra={nomes:{...st.nomes},capsula:capsula(st,true),agenda:cheia&&cheia[1]>1?{nome:st.nomes[cheia[0]],n:cheia[1]}:null,meia:st.virou||(st.meia&&Date.now()>=st.meia)?st.meia:null};
 h.finish(C.scores(st),extra);
}
const quemE=(st,f)=>f.todos?'Todo mundo':lista(f.donos.map(id=>st.nomes[id]||'Jogador'));
const pecas=f=>Object.fromEntries(f.lacunas.map(l=>[l.tipo,l.texto]));
function capsula(st,completa){
 const feitas=st.folhas.slice(0,st.phase==='votar'||st.phase==='escrever'?Math.max(0,st.phase==='votar'?st.atual:st.inicioBloco):st.atual+1).filter(f=>!f.rasgada);
 return {id:st.id,ano:st.ano,criada:st.criada,completa:!!completa,nomes:st.ids.map(id=>st.nomes[id]),folhas:feitas.map(f=>({d:f.d,molde:f.molde,pecas:pecas(f),quem:quemE(st,f),plural:f.donos.length>1,risos:Object.keys(f.risos).length}))};
}
function hostAction(st,id,action,v,h){
 const f=st.folhas[st.atual],agora=Date.now(),host=id===PGHStore.playerId;
 if(!st.ids.includes(id)||!C.active(st).includes(id))return;
 if(action==='pular'){if(host&&v?.fase===st.phase&&v?.atual===st.atual)avanca(st,h);return;}
 if(action==='meianoite'){if(host&&st.phase==='guardar'&&st.meia){st.phase='meianoite';st.endsAt=st.meia;h.broadcastState();}return;}
 if(agora>st.endsAt)return;
 if(st.phase==='escrever'&&action==='escrever'){
  const minhas=st.pedidos[id]||[],n=minhas.findIndex(l=>l.texto===null);if(n<0||v?.n!==n||v?.bloco!==st.bloco)return;
  const texto=encaixa(minhas[n].tipo,v?.texto);
  if(texto===null){h.unicast(id,{ok:false,reason:minhas[n].tipo==='N'?'Escreva só um número, de 2 a 9999.':'Escreva pelo menos 2 letras.'});return;}
  minhas[n].texto=texto;if(devendo(st).length)h.broadcastState();else avanca(st,h);
 }else if(st.phase==='votar'&&action==='votar'){
  if(v?.atual!==st.atual||f.votos[id]!==undefined||!f.candidatos.includes(v?.em))return;
  f.votos[id]=v.em;if(semVoto(st).length)h.broadcastState();else avanca(st,h);
 }else if(st.phase==='revelar'&&v?.atual===st.atual){
  if(action==='rir'&&!f.risos[id]&&!f.rasgada){
   f.risos[id]=true;new Set(f.lacunas.map(l=>l.autor)).forEach(a=>{if(a&&a!==id)st.scores[a]=(st.scores[a]||0)+PONTO.risada;});h.broadcastState();
  }else if(action==='passar'&&f.donos.includes(id)&&!st.passes[id]&&!f.rasgada&&f.candidatos.includes(v?.para)&&!f.donos.includes(v.para)){
   st.passes[id]=true;f.donos=f.donos.map(d=>d===id?v.para:d);(f.passou||=[]).push(id);st.endsAt=Math.max(st.endsAt,agora+TEMPO.passar);h.broadcastState();
  }else if(action==='rasgar'&&!f.rasgada&&(host||f.donos.includes(id))){f.rasgada=true;st.endsAt=Math.min(st.endsAt,agora+3500);h.broadcastState();}
 }
}
function hostTick(st,h){
 if(!st||st.phase==='ended')return;const agora=Date.now();
 // quem entra atrasado joga a partir da próxima votação; quem sai não segura mais ninguém
 PGHStore.players.forEach(p=>{if(p.connected&&!st.ids.includes(p.id)&&st.ids.length<MAX_JOGADORES){st.ids.push(p.id);st.scores[p.id]=0;}});
 const presentes=C.active(st).join();
 if(presentes!==st.presentes){st.presentes=presentes;nomeia(st);
  if((st.phase==='escrever'&&presentes&&!devendo(st).length)||(st.phase==='votar'&&presentes&&!semVoto(st).length))return avanca(st,h);
  h.broadcastState();
 }
 // meia-noite de verdade: o jogo para 12 s antes, todo mundo conta junto e a partida segue de onde estava
 if(st.meia&&!st.parada&&st.phase!=='meianoite'&&agora>=st.meia-12000&&agora<st.meia){st.parada=true;st.endsAt=Math.max(st.endsAt,agora)+22000;h.broadcastState();}
 if(st.meia&&!st.virou&&agora>=st.meia){st.virou=true;if(st.phase!=='meianoite')h.broadcastState();}
 if(agora>st.endsAt)avanca(st,h);
}
function getPublicState(st){
 const ps={phase:st.phase,id:st.id,ano:st.ano,bloco:st.bloco,atual:st.atual,total:st.folhas.length,mais:st.bloco<st.blocos,endsAt:st.endsAt,ids:st.ids.slice(),nomes:{...st.nomes},meia:st.meia,capsula:capsula(st,false)};
 if(st.phase==='escrever'){ps.pedidos=Object.fromEntries(Object.entries(st.pedidos).map(([id,l])=>[id,l.map(x=>({tipo:x.tipo,pergunta:x.pergunta}))]));ps.prontas=Object.fromEntries(Object.entries(st.pedidos).map(([id,l])=>[id,l.filter(x=>x.texto!==null).length]));ps.faltam=devendo(st);}
 if(st.phase==='votar'||st.phase==='revelar'){
  const f=st.folhas[st.atual];ps.folha={d:f.d,molde:f.molde,pecas:pecas(f),candidatos:f.candidatos.slice()};
  if(st.phase==='votar'){ps.votaram=Object.keys(f.votos);ps.faltam=semVoto(st);} // só quem votou, nunca em quem
  else Object.assign(ps.folha,{quem:quemE(st,f),plural:f.donos.length>1,donos:f.donos.slice(),todos:f.todos,empate:f.empate,conta:{...f.conta},autores:f.lacunas.map(l=>({texto:l.tipo==='F'?'“'+l.texto+'”':l.texto,autor:l.autor})),risos:Object.keys(f.risos).length,passou:(f.passou||[]).slice(),rasgada:f.rasgada,podePassar:f.donos.filter(id=>!st.passes[id])});
  if(f.rasgada)ps.folha.pecas={}; // folha rasgada some também do aparelho dos outros
  if(f.rasgada)ps.folha.autores=[];
 }
 return ps;
}

/* ---------- tela ---------- */
let vista='',meuVoto=null,ri='',passando=false,rasgando=0,tela=null,festa=0,ultima=null;
const eu=()=>PGHStore.playerId,manda=(a,v)=>GameManager.sendAction(ID,a,v);
const nomeDe=(ps,id)=>C.esc(ps.nomes[id]||'Jogador');
const fraseHTML=(f,quem)=>monta(f.molde,f.pecas,quem,f.plural).map(p=>p.q?(p.t?'<b class="fl-quem">'+C.esc(p.t)+'</b>':'<b class="fl-vazio" role="img" aria-label="espaço em branco"></b>'):p.p?'<mark>'+C.esc(p.t)+'</mark>':C.esc(p.t)).join('');
function papel(f,quem,extra){
 const d=data(f.d),dom=d.getDay()===0;
 return '<article class="fl-papel '+(extra||'')+'"><header class="'+(dom?'fl-domingo':'')+'"><b class="fl-dia">'+d.getDate()+'</b><span><strong>'+(MESES[d.getMonth()]||'')+'</strong>'+(SEMANA[d.getDay()]||'')+'<br>'+d.getFullYear()+'</span></header><p class="fl-frase">'+fraseHTML(f,quem)+'</p></article>';
}
const faltando=ps=>{const l=(ps.faltam||[]).filter(id=>id!==eu()).map(id=>ps.nomes[id]||'Jogador');return !l.length?'':(l.length>1?'Faltam ':'Falta ')+C.esc(lista(l))+'.';};
const pular=(ps,rotulo)=>PGHStore.isHost?'<button type="button" class="fl-link" id="fl-pular">'+rotulo+'</button>':'';

function telaEscrever(ps){
 const minhas=ps.pedidos[eu()]||[],n=ps.prontas[eu()]||0,l=minhas[n];
 if(!l)return '<div class="fl-espera"><h2>'+(minhas.length?'Seus pedaços estão guardados':'Você entrou no meio')+'</h2><p>'+(minhas.length?'Ninguém viu a frase ainda. Nem você.':'Já dá para votar na próxima folha.')+'</p><p id="fl-faltam" class="fl-status"></p></div>'+pular(ps,'Não esperar mais');
 const b=B.lacunas[l.tipo]||B.lacunas.C;
 return '<p class="fl-regra">'+(ps.bloco===1&&n===0?'Escreva sem ver a frase. Ela cai num dia de '+ps.ano+' e o grupo decide de quem é.':'Pedaço '+(n+1)+' de '+minhas.length+'. A frase continua em segredo.')+'</p>'+
  '<form id="fl-form" class="fl-ficha" novalidate><label for="fl-texto">'+C.esc(l.pergunta)+'</label><input id="fl-texto" maxlength="'+(b.numero?4:MAX_TEXTO)+'" '+(b.numero?'inputmode="numeric" ':'')+'autocomplete="off" autocapitalize="none" enterkeyhint="send" placeholder="Ex.: '+C.esc(b.ex)+'"><small>'+C.esc(b.dica)+'</small>'+
  '<div class="fl-acoes"><button type="button" class="btn-arcade ghost" id="fl-ideia">Me dá uma ideia</button><button class="btn-arcade primary" id="fl-envia">Guardar</button></div></form><p id="fl-faltam" class="fl-status"></p>'+pular(ps,'Fechar com o que já tem');
}
function telaVotar(ps){
 const votei=ps.votaram.includes(eu()),dentro=ps.ids.includes(eu());
 return papel(ps.folha,'')+(votei||!dentro
  ?'<div class="fl-espera"><h2>'+(dentro?'Voto guardado':'Você está assistindo')+'</h2>'+(dentro&&meuVoto?.k===ps.id+ps.atual?'<p>Você votou em <b>'+nomeDe(ps,meuVoto.em)+'</b>. Só você sabe.</p>':'')+'<p id="fl-faltam" class="fl-status"></p></div>'
  :'<h2 class="fl-pergunta">De quem é esse dia?</h2><p class="fl-regra">Voto secreto. Quem vota no mais votado ganha '+PONTO.maioria+' pontos.</p><div class="fl-votos">'+ps.folha.candidatos.map(id=>'<button type="button" data-voto="'+C.esc(id)+'">'+nomeDe(ps,id)+(id===eu()?' <small>(você)</small>':'')+'</button>').join('')+'</div><p id="fl-faltam" class="fl-status"></p>')+pular(ps,'Encerrar a votação');
}
function telaRevelar(ps,novo){
 const f=ps.folha;
 if(f.rasgada)return '<div class="fl-espera fl-rasgada"><h2>Folha rasgada</h2><p>Esse dia não entra na cápsula. Segue o jogo.</p></div>'+pular(ps,'Próxima folha');
 const total=Object.values(f.conta).reduce((a,b)=>a+b,0),linhas=Object.entries(f.conta).sort((a,b)=>b[1]-a[1]);
 const passou=f.passou.length?'<p class="fl-aviso">'+C.esc(lista(f.passou.map(id=>ps.nomes[id])))+' passou adiante. Agora é de '+C.esc(f.quem)+'.</p>':'';
 const titulo=f.todos?(total?'Empate geral: é de todo mundo':'Ninguém votou: é de todo mundo'):f.empate&&!f.passou.length?'Empatou: guarda compartilhada':'';
 const acertei=meuVoto?.k===ps.id+ps.atual&&f.conta[meuVoto.em]===Math.max(...Object.values(f.conta));
 const posso=f.podePassar.includes(eu()),dono=f.donos.includes(eu());
 let acao='';
 if(passando&&posso)acao='<div class="fl-passar"><h2 class="fl-pergunta">Empurrar para quem?</h2><div class="fl-votos">'+f.candidatos.filter(id=>!f.donos.includes(id)).map(id=>'<button type="button" data-passa="'+C.esc(id)+'">'+nomeDe(ps,id)+'</button>').join('')+'</div></div>';
 else{
  const jaRi=ri===ps.id+ps.atual;
  acao='<div class="fl-acoes"><button type="button" class="btn-arcade primary" id="fl-ri" '+(jaRi||!ps.ids.includes(eu())?'disabled':'')+'>'+(jaRi?'Risada registrada':'Eu ri')+'</button>'+(posso&&f.donos.length<f.candidatos.length?'<button type="button" class="btn-arcade ghost" id="fl-passa">Passar adiante</button>':'')+'</div>';
 }
 return papel(f,f.quem,novo?'fl-carimba':'')+(titulo?'<p class="fl-aviso">'+titulo+'</p>':'')+passou+(acertei?'<p class="fl-aviso fl-ganhou">Você votou com a maioria: +'+PONTO.maioria+'</p>':'')+acao+
  (linhas.length?'<ul class="fl-barras">'+linhas.map(([id,n])=>'<li><span>'+nomeDe(ps,id)+'</span><i style="width:'+Math.round(n/total*100)+'%"></i><b>'+n+'</b></li>').join('')+'</ul>':'')+
  '<p class="fl-autores"><b>Quem escreveu:</b> '+f.autores.map(a=>C.esc(a.texto)+' ('+(a.autor?nomeDe(ps,a.autor):'sorteio')+')').join(', ')+'. <span id="fl-risos"></span></p>'+
  '<div class="fl-rodape">'+pular(ps,ps.atual+1<ps.total?'Próxima folha':ps.mais?'Segunda parte':'Ver a cápsula')+(dono||PGHStore.isHost?'<button type="button" class="fl-link" id="fl-rasga">Rasgar esta folha</button>':'')+'</div>';
}
function telaGuardar(){
 return '<div class="fl-espera"><h2>A cápsula está pronta</h2><p>Hoje é dia 31. Dá para abrir agora ou deixar lacrada até a meia-noite, com a contagem na tela de todo mundo.</p>'+(PGHStore.isHost?'<div class="fl-acoes"><button type="button" class="btn-arcade primary" id="fl-pular">Abrir agora</button><button type="button" class="btn-arcade ghost" id="fl-meia">Lacrar até 00:00</button></div>':'<p class="fl-status">Quem abriu a sala decide.</p>')+'</div>';
}
function telaMeia(ps){return '<div class="fl-espera fl-lacre"><p>A cápsula abre à meia-noite</p><div class="fl-relogio" id="fl-relogio" role="timer"></div><p>'+ps.capsula.folhas.length+' folhas de '+ps.ano+' lacradas. Deixe esta tela aberta.</p></div>'+pular(ps,'Abrir antes da hora');}

function render(ps){
 const root=document.getElementById('game-root');if(!root||!ps?.id)return;
 const voto=ps.votaram?.includes(eu()),f=ps.folha,chaveVista=JSON.stringify([ps.id,ps.phase,ps.bloco,ps.atual,ps.prontas?.[eu()],voto,f?.donos,f?.rasgada,ps.ids.includes(eu()),passando,ri,ps.pedidos?.[eu()]?.length,PGHStore.isHost]);
 guarda(ps.capsula);acende();
 if(chaveVista!==vista||!root.querySelector('.folhinha')){
  const antes=vista?JSON.parse(vista):[],nova=antes[1]!==ps.phase||antes[3]!==ps.atual;vista=chaveVista;
  if(nova){passando=false;rasgando=0;}
  const titulo=ps.phase==='escrever'?(ps.bloco===1?'Escrevam':'Mais uma rodada'):f?'Folha '+(ps.atual+1)+(ps.mais?'':' de '+ps.total):'Cápsula de '+ps.ano;
  const corpo=ps.phase==='escrever'?telaEscrever(ps):ps.phase==='votar'?telaVotar(ps):ps.phase==='revelar'?telaRevelar(ps,nova||String(antes[6])!==String(f.donos)):ps.phase==='guardar'?telaGuardar():telaMeia(ps);
  root.innerHTML='<section class="folhinha party-game"><div class="fl-topo"><span>'+titulo+'</span><strong id="party-time"></strong></div><p id="fl-queda" class="fl-queda" role="status" hidden>A conexão caiu. Tentando voltar...</p>'+corpo+'</section>';
  liga(root,ps);
  if(nova){if(ps.phase==='revelar')AudioManager.play('reveal');else if(ps.phase==='votar')AudioManager.play('whoosh');window.scrollTo(0,0);}
 }
 const falta=root.querySelector('#fl-faltam');if(falta)falta.innerHTML=faltando(ps);
 const risos=root.querySelector('#fl-risos');if(risos)risos.textContent=f.risos?(f.risos===1?'1 pessoa riu.':f.risos+' pessoas riram.'):'';
 tickUI(ps);
}
function liga(root,ps){
 const q=s=>root.querySelector(s),em=(s,fn)=>{const e=q(s);if(e)e.onclick=fn;};
 em('#fl-pular',e=>{e.currentTarget.disabled=true;manda('pular',{fase:ps.phase,atual:ps.atual});});
 em('#fl-meia',()=>manda('meianoite',{}));
 const form=q('#fl-form');
 if(form){const n=ps.prontas[eu()]||0,l=ps.pedidos[eu()][n],campo=q('#fl-texto');let ideia='';
  form.onsubmit=e=>{e.preventDefault();if(encaixa(l.tipo,campo.value)===null){UI.toast(l.tipo==='N'?'Escreva só um número, de 2 a 9999':'Escreva pelo menos 2 letras','warn');campo.focus();return;}manda('escrever',{bloco:ps.bloco,n,texto:campo.value});AudioManager.play('select');};
  em('#fl-ideia',()=>{const l2=B.lacunas[l.tipo].ideias.filter(i=>i!==ideia);campo.value=ideia=sorteia(l2);});
  if(n>0)campo.focus({preventScroll:true});}
 root.querySelectorAll('[data-voto]').forEach(b=>b.onclick=()=>{root.querySelectorAll('[data-voto]').forEach(x=>x.disabled=true);meuVoto={k:ps.id+ps.atual,em:b.dataset.voto};manda('votar',{atual:ps.atual,em:b.dataset.voto});AudioManager.play('select');});
 em('#fl-ri',()=>{ri=ps.id+ps.atual;manda('rir',{atual:ps.atual});AudioManager.play('reaction');if(GameManager.publicState)render(GameManager.publicState);});
 em('#fl-passa',()=>{passando=true;render(GameManager.publicState);});
 root.querySelectorAll('[data-passa]').forEach(b=>b.onclick=()=>{passando=false;manda('passar',{atual:ps.atual,para:b.dataset.passa});AudioManager.play('whoosh');});
 em('#fl-rasga',e=>{if(Date.now()-rasgando<4000)manda('rasgar',{atual:ps.atual});else{rasgando=Date.now();e.currentTarget.textContent='Toque de novo para rasgar';}});
}
/* relógio, aviso de queda e contagem da virada */
function conta(ms){const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?dois(h)+':':'')+dois(m)+':'+dois(s%60);}
function tickUI(ps){
 const agora=PGHHelpers.hostTime();
 const t=document.getElementById('party-time');if(t)t.textContent=ps.phase==='meianoite'?'':Math.min(999,Math.ceil(Math.max(0,ps.endsAt-agora)/1000))+' s';
 const q=document.getElementById('fl-queda');if(q)q.hidden=!PGHStore.reconnecting;
 const r=document.getElementById('fl-relogio');if(r&&ps.meia)r.textContent=conta(ps.meia-agora);
 virada(ps,agora);
}
function virada(ps,agora){
 let o=document.getElementById('fl-virada');const falta=ps.meia?ps.meia-agora:1e9,mostra=falta<=10000&&falta>-7000;
 if(!mostra){o?.remove();return;}
 if(falta<=0){festeja(ps.ano,ps.meia);return;}
 if(!o){o=document.createElement('div');o.id='fl-virada';o.setAttribute('role','status');document.body.appendChild(o);}
 const texto=String(Math.ceil(falta/1000));
 if(o.textContent!==texto){o.textContent=texto;o.className='fl-conta';AudioManager.play('countdown');}
}
function festeja(ano,meia){ // some sozinha, mesmo que a partida já tenha acabado
 if(festa===meia)return;festa=meia;document.getElementById('fl-virada')?.remove();
 const o=document.createElement('div');o.id='fl-virada';o.className='fl-feliz';o.setAttribute('role','status');o.textContent='Feliz '+ano;document.body.appendChild(o);
 AudioManager.play('victory');UI.confetti(220);setTimeout(()=>o.remove(),6000);
}
/* tela acesa durante a partida: celular que apaga é o que mais derruba gente em festa */
let pedindo=false;
function acende(){if(tela||pedindo||!navigator.wakeLock||document.hidden)return;pedindo=true;navigator.wakeLock.request('screen').then(w=>{tela=w;w.addEventListener('release',()=>{tela=null;});}).catch(()=>{}).finally(()=>{pedindo=false;});}
if(typeof window.addEventListener==='function')window.addEventListener('beforeunload',e=>{if(PGHStore.isHost&&GameManager.current===ID&&PGHStore.gamePhase==='playing'){e.preventDefault();e.returnValue='';}});

/* ---------- cápsula: guardar, ver, salvar em imagem ---------- */
function confere(c){ // o que vem da rede ou do aparelho passa por aqui antes de aparecer
 if(!c||typeof c!=='object'||!Array.isArray(c.folhas))return null;
 const folhas=c.folhas.slice(0,12).filter(f=>f&&!isNaN(data(f.d))&&typeof f.molde==='string'&&f.pecas&&typeof f.pecas==='object').map(f=>{
  const p={};Object.keys(B.lacunas).forEach(k=>{if(f.pecas[k]!=null)p[k]=limpa(f.pecas[k]).slice(0,60);});
  return {d:f.d,molde:f.molde.slice(0,240),pecas:p,quem:limpa(f.quem).slice(0,60)||'Todo mundo',plural:f.plural===true,risos:Math.max(0,Math.min(12,parseInt(f.risos,10)||0)),deu:typeof f.deu==='boolean'?f.deu:null};});
 return {id:limpa(c.id).slice(0,40),ano:parseInt(c.ano,10)||new Date().getFullYear(),criada:Number(c.criada)||Date.now(),completa:c.completa===true,nomes:(Array.isArray(c.nomes)?c.nomes:[]).slice(0,12).map(n=>limpa(n).slice(0,14)),folhas};
}
function guardadas(){try{const l=JSON.parse(localStorage.getItem(GUARDA));return (Array.isArray(l)?l:[]).map(confere).filter(c=>c&&c.id&&c.folhas.length);}catch(e){return [];}}
function grava(l){try{localStorage.setItem(GUARDA,JSON.stringify(l.slice(0,6)));}catch(e){}}
let assinatura='';
function guarda(bruta){
 const s=JSON.stringify(bruta);if(!bruta||s===assinatura)return;assinatura=s;const c=confere(bruta);if(!c)return;ultima=c;
 if(window.PGHMarca)return; // no modo de marca nada fica no aparelho do cliente
 const l=guardadas().filter(x=>x.id!==c.id);if(c.folhas.length)l.unshift(c);grava(l);
}
function capsulaHTML(c,conferir){
 const hoje=chave(Date.now());
 return '<div class="fl-capsula">'+c.folhas.map((f,i)=>{const d=data(f.d);return papel(f,f.quem)+(!conferir?'':f.d>hoje?'<p class="fl-quando">Confira em '+d.getDate()+' de '+MESES[d.getMonth()]+'.</p>':'<div class="fl-quando"><button type="button" data-deu="'+i+'" data-v="1" aria-pressed="'+(f.deu===true)+'">Aconteceu</button><button type="button" data-deu="'+i+'" data-v="0" aria-pressed="'+(f.deu===false)+'">Passou batido</button></div>');}).join('')+'</div>';
}
function quebra(g,partes,larg){ // quebra a frase em linhas mantendo o estilo de cada pedaço
 const linhas=[[]];let x=0;
 partes.forEach(p=>(p.t.match(/\s+|\S+/g)||[]).forEach(bruto=>{
  let peca=bruto;g.font=p.q?'700 40px '+FONTE:'500 40px '+FONTE;
  const espaco=!peca.trim();
  if(!espaco&&x+g.measureText(peca).width>larg&&x>0){linhas.push([]);x=0;}
  while(!espaco&&g.measureText(peca).width>larg){let n=peca.length;while(n>1&&g.measureText(peca.slice(0,n)).width>larg)n--;linhas[linhas.length-1].push({t:peca.slice(0,n),e:p,x:0,w:larg});linhas.push([]);peca=peca.slice(n);x=0;}
  if(espaco&&!x)return;
  const w=g.measureText(espaco?' ':peca).width;linhas[linhas.length-1].push({t:espaco?' ':peca,e:p,x,w});x+=w;
 }));
 linhas.forEach(l=>{while(l.length&&!l[l.length-1].t.trim())l.pop();}); // espaço no fim da linha não leva marca-texto
 return linhas.filter(l=>l.length);
}
const FONTE='"Space Grotesk",system-ui,sans-serif';
async function imagem(c){
 try{await Promise.all(['500 40px '+FONTE,'700 40px '+FONTE].map(f=>document.fonts.load(f,'Ação ê ã')));}catch(e){}
 const L=1080,M=72,cv=document.createElement('canvas'),g=cv.getContext('2d'),coluna=210,larg=L-M*2-coluna;
 const blocos=c.folhas.map(f=>{const linhas=quebra(g,monta(f.molde,f.pecas,f.quem,f.plural),larg);return {f,linhas,alt:Math.max(190,linhas.length*54+64)};});
 g.font='500 34px '+FONTE;const gente=quebra(g,[{t:'De '+lista(c.nomes)+'.'}],L-M*2),topo=360+gente.length*54;
 cv.width=L;cv.height=topo+blocos.reduce((s,b)=>s+b.alt,0)+150;
 g.fillStyle='#f6efdd';g.fillRect(0,0,L,cv.height);g.fillStyle='#b8231f';g.fillRect(0,0,L,34);
 g.fillStyle='#f6efdd';for(let x=90;x<L;x+=180){g.beginPath();g.arc(x,17,9,0,7);g.fill();}
 g.textBaseline='alphabetic';g.fillStyle='#b8231f';g.font='700 236px '+FONTE;g.fillText(String(c.ano),M-10,254);
 g.fillStyle='#1d1a16';g.font='700 44px '+FONTE;g.fillText('Folhinha da Virada',M,322);
 g.font='500 40px '+FONTE;gente.forEach((l,i)=>l.forEach(p=>g.fillText(p.t,M+p.x,382+i*54)));
 let y=topo;blocos.forEach(b=>{
  const d=data(b.f.d);g.strokeStyle='#1d1a16';g.lineWidth=3;g.beginPath();g.moveTo(M,y);g.lineTo(L-M,y);g.stroke();
  g.fillStyle=d.getDay()===0?'#b8231f':'#1d1a16';g.font='700 104px '+FONTE;g.fillText(String(d.getDate()),M-4,y+110);
  g.font='700 32px '+FONTE;g.fillText(MESES[d.getMonth()],M,y+152);
  b.linhas.forEach((l,i)=>l.forEach(p=>{const px=M+coluna+p.x,py=y+66+i*54;
   if(p.e.p){g.fillStyle='#ffd95c';g.fillRect(px-1,py-34,p.w+2,44);}
   g.fillStyle=p.e.q?'#b8231f':'#1d1a16';g.font=(p.e.q?'700':'500')+' 40px '+FONTE;g.fillText(p.t,px,py);}));
  y+=b.alt;});
 const q=new Date(c.criada);g.fillStyle='#1d1a16';g.fillRect(M,y,L-M*2,3);g.font='500 30px '+FONTE;
 g.fillText('Escrita em '+dois(q.getDate())+'/'+dois(q.getMonth()+1)+'/'+q.getFullYear()+'. Confiram cada dia quando ele chegar.',M,y+64);
 if(!window.PGHMarca)g.fillText('Party Games Hub',M,y+106);
 return new Promise((ok,erro)=>cv.toBlob(b=>b?ok(b):erro(new Error('SEM_IMAGEM')),'image/png'));
}
async function salva(c){
 c=confere(c||ultima);if(!c||!c.folhas.length)return;
 try{
  const blob=await imagem(c),nome='folhinha-'+c.ano+'.png',arq=new File([blob],nome,{type:'image/png'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[arq]})){try{await navigator.share({files:[arq]});return;}catch(e){if(e.name==='AbortError')return;}}
  const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  UI.toast('Imagem salva: '+nome,'success');
 }catch(e){console.error(e);UI.toast('Não deu para gerar a imagem. Tire um print da tela.','error');}
}
function abre(id){
 let c=guardadas().find(x=>x.id===id);if(!c)return;const m=UI.openModal('<div id="fl-modal"></div>'),caixa=m.querySelector('#fl-modal');let apaga=0;
 const pinta=()=>{
  const vistas=c.folhas.filter(f=>f.deu!==null),deu=vistas.filter(f=>f.deu).length;
  caixa.innerHTML='<h2 class="fl-titulo">Folhinha de '+c.ano+'</h2><p class="fl-status">'+C.esc(lista(c.nomes))+(vistas.length?'. Já aconteceu: '+deu+' de '+vistas.length+'.':'.')+'</p>'+capsulaHTML(c,true)+'<div class="fl-acoes"><button type="button" class="btn-arcade primary" id="fl-salva">Salvar em imagem</button><button type="button" class="btn-arcade ghost" id="fl-fecha">Fechar</button></div><button type="button" class="fl-link" id="fl-apaga">Apagar deste aparelho</button>';
  caixa.querySelectorAll('[data-deu]').forEach(b=>b.onclick=()=>{const f=c.folhas[b.dataset.deu],v=b.dataset.v==='1';f.deu=f.deu===v?null:v;grava(guardadas().map(x=>x.id===c.id?c:x));pinta();});
  caixa.querySelector('#fl-salva').onclick=()=>salva(c);caixa.querySelector('#fl-fecha').onclick=()=>UI.closeModal();
  caixa.querySelector('#fl-apaga').onclick=e=>{if(Date.now()-apaga<4000){grava(guardadas().filter(x=>x.id!==c.id));UI.closeModal();casa();}else{apaga=Date.now();e.currentTarget.textContent='Toque de novo para apagar';}};
 };pinta();
}
function casa(){ // tela inicial: só aparece para quem já jogou
 const s=document.getElementById('capsulas-home');if(!s)return;const l=guardadas();s.hidden=!l.length;
 s.innerHTML=l.length?'<h2 class="fl-titulo">Suas cápsulas</h2><div class="fl-guardadas">'+l.map(c=>{const q=new Date(c.criada);return '<button type="button" data-cap="'+C.esc(c.id)+'"><b>'+c.ano+'</b><span>'+C.esc(lista(c.nomes))+'<small>'+c.folhas.length+(c.folhas.length>1?' folhas':' folha')+', '+dois(q.getDate())+'/'+dois(q.getMonth()+1)+(c.completa?'':', partida interrompida')+'</small></span></button>';}).join('')+'</div>':'';
 s.querySelectorAll('[data-cap]').forEach(b=>b.onclick=()=>abre(b.dataset.cap));
}
if(window.PGHBus)PGHBus.on('screen',t=>{if(t==='home')casa();});

function renderResult(pl,lugar,res){
 const root=document.getElementById('game-root'),c=confere(pl.extra?.capsula);if(!root||!c)return;guarda(pl.extra.capsula);
 const tabela=(pl.standings||[]).slice().sort((a,b)=>b.points-a.points),nome=id=>C.esc(limpa(pl.extra.nomes?.[id]).slice(0,14)||'Jogador'),primeiros=tabela.filter(s=>s.points===tabela[0]?.points&&s.points>0);
 const melhor=c.folhas.slice().sort((a,b)=>b.risos-a.risos)[0],resto=melhor?.risos?{...c,folhas:c.folhas.filter(f=>f!==melhor)}:c,agenda=pl.extra.agenda,meia=Number(pl.extra.meia)||0;
 root.innerHTML='<section class="folhinha party-game"><h2 class="fl-titulo fl-grande">'+(meia?'Feliz '+c.ano:'A cápsula de '+c.ano)+'</h2>'+
  '<p class="fl-regra">'+(primeiros.length?(primeiros.length>1?'Empate no topo: ':'Mais pontos: ')+'<b>'+primeiros.map(s=>nome(s.playerId)).join(', ')+'</b>. ':'')+(agenda?'Agenda mais cheia: <b>'+C.esc(limpa(agenda.nome).slice(0,14))+'</b>, com '+(parseInt(agenda.n,10)||2)+' folhas. ':'')+'</p>'+
  '<div class="fl-acoes"><button type="button" class="btn-arcade primary" id="fl-salva" '+(c.folhas.length?'':'disabled')+'>Salvar em imagem</button></div>'+
  (melhor?.risos?'<h3 class="fl-sub">A folha que mais fez rir</h3><div class="fl-capsula">'+papel(melhor,melhor.quem)+'</div>'+(resto.folhas.length?'<h3 class="fl-sub">O resto do ano</h3>':''):'')+
  (c.folhas.length?capsulaHTML(resto,false):'<p>Todas as folhas foram rasgadas. O futuro continua em aberto.</p>')+
  '<ol class="fl-placar">'+tabela.map(s=>'<li><span>'+nome(s.playerId)+'</span><b>'+(s.points||0)+'</b></li>').join('')+'</ol>'+
  '<p class="fl-status">A cápsula ficou guardada na tela inicial deste aparelho.'+(res?.xp?' +'+res.xp+' XP.':'')+'</p>'+Daily.resultButtonsHTML()+'</section>';
 root.querySelector('#fl-salva').onclick=()=>salva(c);Daily.bindResultButtons();window.scrollTo(0,0);
 if(meia&&PGHHelpers.hostTime()-meia<15000)festeja(c.ano,meia);
}
const ICONE='<svg class="fl-icone" viewBox="0 0 48 48" aria-hidden="true"><path d="M6 9h36v33l-6-3-6 3-6-3-6 3-6-3-6 3z" fill="#f6efdd"/><path d="M6 6h36v9H6z" fill="#c3281f"/><circle cx="15" cy="10.5" r="2" fill="#f6efdd"/><circle cx="33" cy="10.5" r="2" fill="#f6efdd"/><path d="M15 20h9v5l-3 3h3v7h-9v-3h5v-1.5h-3V27l3-3h-5zM28 20h5v15h-4V24h-2v-3z" fill="#1d1a16"/></svg>';
GameManager.register({id:ID,name:'Folhinha da Virada',tag:'★ VIRADA ★',icon:ICONE,desc:'Escreva às cegas e descubra o que o ano que vem reserva para cada um',players:'3 a 10 · social',minPlayers:3,maxPlayers:MAX_JOGADORES,retoma:true,createInitialState,hostAction,hostTick,getPublicState,render,renderResult,tickUI,
 onActionResult(p){if(p.ok===false)UI.toast(String(p.reason||'').slice(0,120),'warn');},
 cleanup(){vista='';passando=false;rasgando=0;if(typeof document!=='undefined'){document.getElementById?.('fl-virada')?.remove();}if(tela){tela.release().catch(()=>{});tela=null;}}});
window.PGHFolhinha={salva:()=>salva(ultima),tem:()=>!!(ultima&&ultima.folhas.length),guardadas,imagem:()=>imagem(ultima),_teste:{encaixa,monta,plano,confere,tipos}};
})();

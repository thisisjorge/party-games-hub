/* Folhinha da Virada sem navegador: cartas, regras do host, segredo, quedas, empate e meia-noite. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const raiz=path.join(__dirname,'..'),ler=f=>fs.readFileSync(path.join(raiz,f),'utf8');
let agora=new Date(2026,11,28,21).getTime(),checks=0,fim=null,resposta=null,envios=0;
const ok=(v,m)=>{checks++;assert.ok(v,m);},igual=(a,b,m)=>{checks++;assert.deepEqual(JSON.parse(JSON.stringify(a)),b,m);};
class Relogio extends Date{constructor(...a){if(a.length)super(...a);else super(agora);}static now(){return agora;}}
const jogos={},loja={},gente=[];
const ctx={console,Date:Relogio,setTimeout(){},navigator:{},GameManager:{register:g=>jogos[g.id]=g},UI:{toast(){}},PGHStore:{players:gente,playerId:'p0'},
 localStorage:{getItem:k=>loja[k]??null,setItem:(k,v)=>loja[k]=v},PGHHelpers:{getPlayer:id=>gente.find(p=>p.id===id)||null,uid:p=>p+'x'+Math.random(),hostTime:()=>agora}};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['js/games/party-common.js','data/folhinha-cartas.js','js/games/folhinha.js'])vm.runInContext(ler(f),ctx,{filename:f});
const J=jogos.virada,B=ctx.PGH_FOLHINHA,T=ctx.PGHFolhinha._teste,h={unicast:(id,p)=>resposta={id,...p},broadcastState:()=>envios++,finish:(s,e)=>fim={s,e}};
const mesa=n=>{gente.splice(0,99,...Array.from({length:n},(_,i)=>({id:'p'+i,nickname:'Pessoa '+i,connected:true})));fim=null;return gente.map(p=>p.id);};
const passa=st=>{agora=st.endsAt+1;J.hostTick(st,h);};
const exemplo={A:'dançar',C:'um pote',O:'na fila',M:'porque sim',J:'com pressa',F:'oi',N:'12'};
const escreveTudo=st=>{for(const id of st.ids){const l=st.pedidos[id]||[];l.forEach((x,n)=>J.hostAction(st,id,'escrever',{bloco:st.bloco,n,texto:exemplo[x.tipo]},h));}};

/* cartas */
const perguntas=Object.values(B.lacunas).flatMap(l=>l.perguntas),ideias=Object.values(B.lacunas).flatMap(l=>l.ideias);
ok(B.moldes.length>=100&&new Set(B.moldes).size===B.moldes.length,'100 ou mais moldes, sem repetição');ok(new Set(perguntas).size===perguntas.length&&perguntas.length>=50,'perguntas únicas');ok(new Set(ideias).size===ideias.length,'ideias únicas');
const esqueleto=B.moldes.map(m=>m.replace(/\{[A-Z]\}/g,'_').replace(/\[[^\]]*\]/g,'v'));ok(new Set(esqueleto).size===B.moldes.length,'nenhuma frase igual a outra só trocando a lacuna');
for(const m of B.moldes){const t=T.tipos(m);ok(t.length>=2&&t.length<=3&&new Set(t).size===t.length&&(m.match(/\{Q\}/g)||[]).length===1,'molde: '+m);for(const plural of [false,true]){const s=T.monta(m,exemplo,plural?'Ana e Bia':'Ana',plural).map(p=>p.t).join('');ok(!/[[\]{}|]|\s\s|undefined/.test(s)&&/[.”]$/.test(s),'frase: '+s);}}
for(const [k,l] of Object.entries(B.lacunas))for(const i of [...l.ideias,l.ex]){const e=T.encaixa(k,i);ok(e===i,'ideia passa inteira: '+i+' > '+e);}
for(const f of ['data/folhinha-cartas.js','js/games/folhinha.js','css/folhinha.css'])ok(!/[\u2013\u2014]/.test(ler(f)),'sem travessão: '+f);
/* texto digitado */
igual([T.encaixa('O','praia'),T.encaixa('C','Uma bola.'),T.encaixa('A','pastel'),T.encaixa('M','sono'),T.encaixa('J','um chapéu'),T.encaixa('F','"Oi, sumido!"')],['em praia','uma bola','mexer com pastel','por causa de sono','com um chapéu','Oi, sumido!']);
igual([T.encaixa('N','1.500'),T.encaixa('N','abc'),T.encaixa('N','1'),T.encaixa('N','99999'),T.encaixa('C',' x '),T.encaixa('C',null),T.encaixa('F',{})],['1500',null,null,null,null,null,null]);
ok(T.encaixa('F','a'.repeat(5000)).length===40,'limite de 40');ok(!/[\u202e\u200b\n]/.test(T.encaixa('F','oi\u202e\u200b\nsumido')),'sem caractere invisível');
/* plano: toda lacuna tem dono, partida cabe na festa */
for(let n=1;n<=10;n++)for(const curto of [false,true]){const p=T.plano(n,curto);ok(p.triplas>=0&&p.triplas<=p.folhas&&2*(p.folhas-p.triplas)+3*p.triplas===n*p.cada&&p.folhas<=5,'plano '+n+curto);}
/* partida inteira de 3 a 10 */
for(let n=3;n<=10;n++)for(const short of [false,true]){
 const ids=mesa(n),st=J.createInitialState(ids,{short});let folhas=0,voltas=0;
 while(!fim&&voltas++<200){
  if(st.phase==='escrever'){for(const f of st.folhas.slice(st.inicioBloco)){const a=f.lacunas.map(l=>l.autor);ok(new Set(a).size===a.length,'autores diferentes na mesma folha');}const s=JSON.stringify(J.getPublicState(st));ok(!s.includes('molde":"{')||st.bloco>1,'frase em segredo');escreveTudo(st);ok(st.phase==='votar','escrita fecha sozinha');}
  else if(st.phase==='votar'){folhas++;for(const id of ids)J.hostAction(st,id,'votar',{atual:st.atual,em:ids[0]},h);ok(st.phase==='revelar','votação fecha sozinha');}
  else{for(const id of ids)J.hostAction(st,id,'rir',{atual:st.atual},h);passa(st);}
 }
 ok(fim&&folhas===st.folhas.length&&fim.s.length===n&&fim.e.capsula.folhas.length===folhas,'termina com '+n);const d=fim.e.capsula.folhas.map(f=>f.d);ok(d.every(x=>x.startsWith('2027-'))&&JSON.stringify([...d].sort())===JSON.stringify(d)&&new Set(d).size===d.length,'dias em ordem e sem repetir');ok(folhas<=10,'no máximo 10 folhas');
}
/* host confere tudo */
let ids=mesa(4),st=J.createInitialState(ids,{});
J.hostAction(st,'p1','escrever',{bloco:1,n:1,texto:'pulei'},h);ok(st.pedidos.p1.every(l=>l.texto===null),'fora de ordem');J.hostAction(st,'zz','escrever',{bloco:1,n:0,texto:'x y'},h);J.hostAction(st,'p1','pular',{fase:'escrever',atual:-1},h);ok(st.phase==='escrever','convidado não pula');
resposta=null;J.hostAction(st,'p1','escrever',{bloco:1,n:0,texto:' '},h);ok(resposta?.ok===false,'vazio recusado');J.hostAction(st,'p1','escrever',null,h);
J.hostAction(st,'p1','escrever',{bloco:1,n:0,texto:st.pedidos.p1[0].tipo==='N'?'77':'com segredo total'},h);ok(!/segredo total/.test(JSON.stringify(J.getPublicState(st))),'ninguém recebe o texto antes da hora');
passa(st);ok(st.phase==='votar'&&st.folhas.slice(0,4).every(f=>f.lacunas.every(l=>l.texto)),'tempo acabou: sorteio completa');
/* votos: segredo, um só, dois ao mesmo tempo, empate */
J.hostAction(st,'p0','votar',{atual:0,em:'p1'},h);J.hostAction(st,'p0','votar',{atual:0,em:'p2'},h);J.hostAction(st,'p1','votar',{atual:0,em:'intruso'},h);J.hostAction(st,'p1','votar',{atual:3,em:'p2'},h);
let ps=J.getPublicState(st);igual([ps.votaram,st.folhas[0].votos,ps.faltam],[['p0'],{p0:'p1'},['p1','p2','p3']]);ok(!('conta' in ps.folha)&&!('autores' in ps.folha),'nada de placar nem autoria durante o voto');
J.hostAction(st,'p1','votar',{atual:0,em:'p1'},h);J.hostAction(st,'p2','votar',{atual:0,em:'p2'},h);J.hostAction(st,'p3','votar',{atual:0,em:'p2'},h);
ps=J.getPublicState(st);igual([ps.phase,ps.folha.donos,ps.folha.quem,ps.folha.plural,ps.folha.empate],['revelar',['p1','p2'],'Pessoa 1 e Pessoa 2',true,true],'empate divide a folha');igual(st.scores,{p0:200,p1:200,p2:200,p3:200});ok(!JSON.stringify(ps).includes('"votos"'),'voto continua secreto');
/* passar adiante uma vez, rasgar, risada única */
J.hostAction(st,'p0','passar',{atual:0,para:'p3'},h);ok(st.folhas[0].donos.length===2,'só o dono passa');J.hostAction(st,'p1','passar',{atual:0,para:'p3'},h);igual(st.folhas[0].donos,['p3','p2']);
const autores=[...new Set(st.folhas[0].lacunas.map(l=>l.autor).filter(Boolean))],antes={...st.scores};J.hostAction(st,'p0','rir',{atual:0},h);J.hostAction(st,'p0','rir',{atual:0},h);for(const a of autores)ok(st.scores[a]===antes[a]+(a==='p0'?0:100),'uma risada por pessoa, sem rir de si');
J.hostAction(st,'p0','rir',{atual:7},h);J.hostAction(st,'p1','rasgar',{atual:0},h);ok(!st.folhas[0].rasgada,'quem não é dono não rasga');J.hostAction(st,'p2','rasgar',{atual:0},h);ps=J.getPublicState(st);ok(ps.folha.rasgada&&!Object.keys(ps.folha.pecas).length&&ps.capsula.folhas.length===0,'folha rasgada some');
/* ninguém votou e empate geral */
passa(st);passa(st);ok(st.phase==='revelar'&&J.getPublicState(st).folha.quem==='Todo mundo','sem voto: todo mundo');passa(st);ids.forEach((id,i)=>J.hostAction(st,id,'votar',{atual:st.atual,em:ids[(i+1)%4]},h));ok(st.folhas[st.atual].todos,'empate geral: todo mundo');
/* quedas: quem sai não trava, quem volta mantém pontos, quem chega entra */
passa(st);ids.slice(0,3).forEach(id=>J.hostAction(st,id,'votar',{atual:st.atual,em:'p3'},h));ok(st.phase==='votar','falta um');gente[3].connected=false;J.hostTick(st,h);ok(st.phase==='revelar','quem caiu não segura a votação');
const pontos=st.scores.p3;gente.splice(3,1);J.hostTick(st,h);ok(J.getPublicState(st).nomes.p3==='Pessoa 3','nome continua na folha');gente.push({id:'p3',nickname:'Pessoa 3',connected:true},{id:'novo',nickname:'Atrasada <b>',connected:true});J.hostTick(st,h);ok(st.scores.p3===pontos&&st.ids.includes('novo'),'volta com os pontos e atrasado entra');
passa(st);ok(st.phase==='escrever'&&st.pedidos.novo.length>0,'atrasado escreve no segundo bloco');gente.forEach(p=>p.connected=p.id==='p0');escreveTudo(st);J.hostTick(st,h);ok(st.phase==='votar','só o anfitrião: segue');
for(let i=0;i<60&&!fim;i++)passa(st);ok(fim,'termina mesmo com a sala vazia');
/* mais de 10 pessoas na sala: o excedente assiste */
ids=mesa(10);st=J.createInitialState(ids,{});gente.push({id:'p10',nickname:'Onze',connected:true});J.hostTick(st,h);J.hostAction(st,'p10','escrever',{bloco:1,n:0,texto:'oi oi'},h);ok(st.ids.length===10,'décima primeira só assiste');
/* meia-noite: lacre, abertura na hora certa e partida no meio da virada */
agora=new Date(2026,11,31,23,30).getTime();const meia=new Date(2027,0,1).getTime();ids=mesa(3);st=J.createInitialState(ids,{short:true});ok(st.meia===meia&&st.ano===2027,'sabe que é dia 31');
while(st.phase!=='guardar')passa(st);J.hostAction(st,'p1','meianoite',{},h);ok(st.phase==='guardar','só o anfitrião lacra');J.hostAction(st,'p0','meianoite',{},h);ok(st.phase==='meianoite'&&J.getPublicState(st).endsAt===meia,'lacrada até 00:00');agora=meia-1;J.hostTick(st,h);ok(!fim,'não abre antes');agora=meia+101;J.hostTick(st,h);ok(fim&&fim.e.meia===meia,'abre na virada');
agora=meia-20000;ids=mesa(3);st=J.createInitialState(ids,{short:true});J.hostTick(st,h);const resta=st.endsAt-agora;agora=meia-11900;J.hostTick(st,h);ok(st.parada&&st.endsAt>meia+9000&&st.endsAt>=agora+resta-8100+21000,'relógio do jogo espera a virada');agora=meia+50;J.hostTick(st,h);ok(st.virou&&st.phase==='escrever','partida segue depois da virada');while(!fim)passa(st);ok(fim.e.capsula.ano===2027,'ano certo');
agora=new Date(2027,0,1,1).getTime();mesa(3);ok(J.createInitialState(['p0','p1','p2'],{}).ano===2027,'depois da meia-noite continua 2027');
/* cápsula vinda da rede ou do aparelho */
const suja=T.confere({id:'x',ano:'2027',nomes:['<b>oi</b>',{},'\u202eab'],folhas:[{d:'2027-02-03',molde:'{Q} [vai|vão] {A}.',pecas:{A:'x'.repeat(900),__proto__:{z:1},ruim:'1'},quem:'Ana',risos:'99999'},{d:'<img>',molde:'a',pecas:{}},null,{d:'2027-01-01'}]});
ok(suja.folhas.length===1&&suja.folhas[0].pecas.A.length===60&&suja.folhas[0].risos===12&&!('ruim' in suja.folhas[0].pecas),'cápsula conferida');for(const v of [null,1,'x',{},{folhas:'a'}])ok(T.confere(v)===null,'recusa '+JSON.stringify(v));
const html=ler('index.html'),marca=ler('marca/index.html');for(const p of [html,marca])ok(p.indexOf('data/folhinha-cartas.js')>0&&p.indexOf('js/games/party-common.js')<p.indexOf('js/games/folhinha.js')&&p.includes('css/folhinha.css'),'página carrega o jogo');
console.log(JSON.stringify({checks,passed:true,jogo:'folhinha',moldes:B.moldes.length,perguntas:perguntas.length,ideias:ideias.length}));

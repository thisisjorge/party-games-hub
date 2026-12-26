/* Folhinha no modo de marca (3 pessoas) e a votação mais apertada: 10 apelidos longos em tela pequena.
   Uso: npm start em outro terminal e node tests/folhinha-marca.cjs */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const out=process.env.FOLHINHA_QA_OUT||path.join(__dirname,'results-folhinha'),base=process.env.HUB_URL||'http://127.0.0.1:8080/';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({channel:process.env.QA_CHANNEL||'chrome',headless:true}),erros=[];
try{
 const marca=JSON.parse(fs.readFileSync(path.join(__dirname,'../marcas/exemplo.json'),'utf8'));marca.jogos=['virada'];const mesa='V'+Math.floor(Math.random()*9000+1000),ps=[];
 for(const n of ['Ana','Bia','Caio']){const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.route('**/marcas/exemplo.json',r=>r.fulfill({json:marca}));const p=await c.newPage();p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>{if(m.type()==='error')erros.push(m.text());});
  await p.goto(base+'?marca=exemplo&mesa='+mesa);await p.locator('#apelido').fill(n);await p.locator('#jogar').click();await p.locator('#screen-lobby.active').waitFor({timeout:60000});ps.push(p);}
 const [ana,bia,caio]=ps;await ana.locator('[data-jogo=virada]').click();for(const p of ps)await p.locator('#fl-form').waitFor({timeout:30000});await bia.screenshot({path:path.join(out,'20-marca-escrever.png'),fullPage:true});
 for(let i=0;i<20;i++){if(await ana.evaluate(()=>PGHStore.gamePhase!=='playing'))break;
  const f=await ana.evaluate(()=>GameManager.publicState?.phase);
  if(f==='votar'){for(const p of ps)await p.locator('[data-voto]').first().click();await ana.waitForFunction(()=>GameManager.publicState?.phase==='revelar');await bia.locator('.fl-quem').waitFor();await bia.screenshot({path:path.join(out,'21-marca-revelar.png'),fullPage:true});}
  await ana.locator('#fl-pular').click();await ana.waitForTimeout(250);}
 for(const p of ps)await p.locator('#salvar-folhinha').waitFor({timeout:30000});assert.equal(await caio.evaluate(()=>localStorage.getItem('pgh_capsulas_v1')),null,'nada guardado no aparelho');
 assert.ok(await bia.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await bia.screenshot({path:path.join(out,'22-marca-mesa.png'),fullPage:true});for(const p of ps)await p.context().close();
 const casos=[];for(const [w,h] of [[360,640],[390,844],[1440,900]]){const p=await browser.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>erros.push(e.message));await p.goto(base);await p.waitForFunction(()=>window.GameManager&&PGHStore.screen==='profile');
  const r=await p.evaluate(()=>{const ids=Array.from({length:10},(_,i)=>'p'+i);PGHStore.profile={nickname:'QA',avatar:'',level:1};PGHStore.playerId='p0';PGHStore.isHost=true;PGHStore.players=ids.map((id,i)=>({id,nickname:i%2?'WWWWWWWWWWWWWW':'Maria Eduarda',connected:true,sessionScore:0}));PGHStore.gamePhase='playing';UI.showScreen('game');
   const g=GameManager.get('virada'),s=g.createInitialState(ids,{}),h={unicast(){},broadcastState(){},finish(){}};s.folhas.forEach(f=>f.lacunas.forEach(l=>{if(l.tipo!=='N')l.texto='W'.repeat(40);}));s.endsAt=0;g.hostTick(s,h);g.render(g.getPublicState(s));const votar=document.documentElement.scrollWidth-innerWidth;ids.forEach((id,i)=>g.hostAction(s,id,'votar',{atual:0,em:ids[i%3]},h));g.render(g.getPublicState(s));return [votar,document.documentElement.scrollWidth-innerWidth,s.phase];});
  assert.ok(r[0]<=1&&r[1]<=1&&r[2]==='revelar',w+' '+r);await p.screenshot({path:path.join(out,'23-dez-'+w+'.png'),fullPage:true});casos.push(w);await p.close();}
 assert.deepEqual(erros,[]);console.log({ok:true,marca:'3 pessoas',dezJogadores:casos});
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});

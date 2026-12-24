/* Modo de marca de ponta a ponta: folha, QR, duas pessoas na mesma mesa, três partidas e prêmio.
   Uso: npm start em outro terminal e npm run test:marca. Usa o PeerJS Cloud de verdade. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const out=process.env.MARCA_QA_OUT||path.join(__dirname,'results-marca'),base=process.env.HUB_URL||'http://127.0.0.1:8080/';fs.mkdirSync(out,{recursive:true});
const mesa='T'+Math.floor(Math.random()*9000+1000);
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true}),erros=[];
try{
 const abre=async(url,w=390,h=844)=>{const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:w<600,isMobile:w<600});const p=await c.newPage();p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>{if(m.type()==='error')erros.push(m.text());});await p.goto(url,{waitUntil:'load'});return p;};
 const foto=(p,n)=>p.screenshot({path:path.join(out,n+'.png'),fullPage:true});
 const cabe=async(p,n)=>{const r=await p.evaluate(()=>({larg:document.documentElement.scrollWidth-innerWidth,baixos:[...document.querySelectorAll('.screen.active button:not(.kb-key),.screen.active a,.screen.active summary,.screen.active input:not([type=checkbox])')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).map(e=>e.textContent||e.id)}));assert.ok(r.larg<=1,n+': rolagem lateral');assert.deepEqual(r.baixos,[],n+': alvo de toque menor que 44 px');};
 const folha=await abre(base+'?marca=exemplo&folha=1&mesa='+mesa,1440,900);await folha.locator('.folha').waitFor();
 const url=await folha.locator('.folha').getAttribute('data-url');assert.ok(url.endsWith('/?marca=exemplo&mesa='+mesa),url);await foto(folha,'folha-1440');
 // as duas pessoas abrem exatamente o endereço que está no QR
 const ana=await abre(url),bia=await abre(url);
 for(const [p,n] of [[ana,'Ana'],[bia,'Bia <b>']]){await p.locator('#apelido').fill(n);if(n==='Ana'){await foto(p,'entrada-390');await cabe(p,'entrada');}await p.locator('#jogar').click();await p.locator('#screen-lobby.active').waitFor({timeout:60000});}
 await ana.waitForFunction(()=>PGHStore.players.filter(p=>p.connected).length===2);
 assert.equal(await ana.evaluate(()=>PGHStore.isHost),true);assert.equal(await bia.evaluate(()=>PGHStore.isHost),false);
 assert.equal(await bia.locator('#placar b b').count(),0,'apelido não vira HTML');await foto(ana,'mesa-390');await cabe(ana,'mesa');await foto(bia,'mesa-convidada-390');
 const inicia=async j=>{await ana.locator('[data-jogo='+j+']').click();for(const p of [ana,bia])await p.waitForFunction(j=>GameManager.current===j&&!!GameManager.publicState&&PGHStore.gamePhase==='playing',j,{timeout:60000});await foto(bia,j+'-390');await cabe(bia,j);};
 const fim=n=>Promise.all([ana,bia].map(p=>p.waitForFunction(n=>PGHStore.marcaRodada?.feitas===n&&PGHStore.gamePhase==='lobby',n,{timeout:120000})));
 // 1: Cinco Letras. Bia acerta de primeira, Ana erra uma vez antes
 await inicia('termo');const segredo=await ana.evaluate(()=>PGHDebug.hostState().secret);
 const digita=async(p,w)=>{for(const l of w)await p.locator('[data-k="'+l+'"]').click();await p.locator('[data-k=ENTER]').click();};
 await digita(bia,segredo);await digita(ana,segredo==='PRATO'?'LIVRO':'PRATO');await ana.waitForTimeout(300);
 // quem chega no meio espera a vez
 const caio=await abre(url,390,700);await caio.locator('#apelido').fill('Caio');await caio.locator('#jogar').click();await caio.getByText('no meio de uma partida').waitFor({timeout:30000});
 await digita(ana,segredo);await fim(1);assert.deepEqual(await ana.evaluate(()=>PGHStore.marcaRodada.ultima.linhas.map(l=>[l.nome,l.ganhou])),[['Bia <b>',5],['Ana',3]]);await foto(ana,'resultado-390');
 await caio.locator('#screen-lobby.active').waitFor({timeout:30000});await caio.locator('#sair').click();await caio.locator('#screen-home.active').waitFor();await ana.waitForFunction(()=>PGHStore.players.length===2);
 // 2: Reflexo, no tempo real: Bia toca certo, Ana queima
 await inicia('reflex');
 for(let r=1;r<=4;r++){await ana.waitForFunction(r=>GameManager.publicState?.round===r&&GameManager.publicState.phase==='ready',r,{timeout:30000});await ana.locator('[data-tap]').first().dispatchEvent('pointerdown');
  await bia.waitForFunction(()=>document.querySelector('#reflex-board.is-go'),null,{timeout:15000});await bia.waitForTimeout(150);const alvo=await ana.evaluate(()=>['green','fakeout'].includes(GameManager.publicState.variant)?0:PGHDebug.hostState().target);await bia.locator('[data-tap]').nth(alvo).dispatchEvent('pointerdown');}
 await fim(2);
 // 3: Bomba de Palavras: cada uma joga uma palavra, depois a bomba estoura
 await inicia('wordbomb');
 for(let i=0;i<2;i++){const s=await ana.evaluate(()=>({t:GameManager.publicState.currentPlayerId,s:GameManager.publicState.sequence.toLowerCase(),eu:PGHStore.playerId,usadas:PGHDebug.hostState().usedWords}));const w=await ana.evaluate(s=>PGH_WORDBOMB_LEXICON.find(x=>x.includes(s.s)&&!s.usadas.includes(x)),s),p=s.t===s.eu?ana:bia;await p.locator('#wb-input').fill(w);await p.locator('#wb-send').click();await ana.waitForFunction(t=>GameManager.publicState.currentPlayerId!==t,s.t);}
 await fim(3);
 const f=await ana.evaluate(()=>PGHStore.marcaRodada.fim),r=await ana.evaluate(()=>PGHStore.marcaRodada);assert.ok(f,'rodada terminou com vencedor');assert.match(f.codigo,/^[A-Z2-9]{3}-[A-Z2-9]{3}$/);assert.equal(f.nome,'Bia <b>',JSON.stringify(r.placar));
 await bia.locator('#screen-premio.active').waitFor();assert.equal(await bia.locator('#codigo').innerText(),f.codigo);assert.equal(await ana.locator('.vencedor .codigo').innerText(),f.codigo);
 const t1=await bia.locator('#relogio').innerText();await bia.waitForTimeout(1300);assert.notEqual(await bia.locator('#relogio').innerText(),t1,'relógio andando');
 await foto(bia,'premio-390');await cabe(bia,'premio');await foto(ana,'premio-outro-celular-390');const cor=await bia.locator('#tique').evaluate(e=>getComputedStyle(e).backgroundColor);await bia.locator('#tique').click();assert.notEqual(await bia.locator('#tique').evaluate(e=>getComputedStyle(e).backgroundColor),cor,'cor muda ao toque');
 // recarregar não perde o prêmio; o atendente dá baixa com dois toques
 await bia.reload({waitUntil:'load'});await bia.getByRole('button',{name:/Ver meu prêmio/}).click();assert.equal(await bia.locator('#codigo').innerText(),f.codigo);
 await bia.locator('#entregar').click();assert.equal(await bia.locator('.carimbo').count(),0);await bia.locator('#entregar').click();await bia.locator('.carimbo').waitFor();await foto(bia,'entregue-390');
 await bia.reload({waitUntil:'load'});await bia.locator('#jogar').waitFor();assert.equal(await bia.getByRole('button',{name:/Ver meu prêmio/}).count(),0,'prêmio entregue não volta');
 assert.equal(await bia.evaluate(()=>localStorage.getItem('pgh_profile_v1')),null,'perfil do Hub intocado');
 // endereço ruim e marca que não existe
 for(const q of ['?marca=nao-existe','?marca=../config'] ){const p=await browser.newPage();await p.goto(base+q);await p.getByText('Não achei essa página').waitFor();await p.close();}
 const largo=await abre(base+'?marca=exemplo',1440,900);await largo.locator('#mesa').waitFor();await foto(largo,'entrada-1440');await cabe(largo,'entrada 1440');await foto(ana,'fim-390');await ana.setViewportSize({width:1440,height:900});await foto(ana,'mesa-1440');
 const sobras=erros.filter(e=>!/404/.test(e));assert.deepEqual(sobras,[]);console.log({ok:true,mesa,url,codigo:f.codigo,placar:Object.values(r.placar)});
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});

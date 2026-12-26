/* Folhinha da Virada de ponta a ponta, com celulares e computador de verdade na mesma sala.
   Uso: npm start em outro terminal e npm run test:folhinha. Usa o PeerJS Cloud, só com dados de teste. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const out=process.env.FOLHINHA_QA_OUT||path.join(__dirname,'results-folhinha'),base=process.env.HUB_URL||'http://127.0.0.1:8080/';fs.mkdirSync(out,{recursive:true});
const XSS='<img src=x onerror=window.XSS=1>',feito=[];const ok=(v,m)=>{assert.ok(v,m);feito.push(m);};
(async()=>{const browser=await chromium.launch({channel:process.env.QA_CHANNEL||'chrome',headless:true}),erros=[];
try{
 const abre=async(nome,w=390,h=844,avanco=0)=>{const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:w<600,isMobile:w<600,acceptDownloads:true,timezoneId:'America/Sao_Paulo',deviceScaleFactor:w<600?2:1});
  if(avanco)await c.addInitScript(d=>{const R=Date;window.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+d);}static now(){return R.now()+d;}};},avanco);
  const p=await c.newPage();p.nome=nome;p.on('pageerror',e=>erros.push(nome+': '+e.message));await p.goto(base,{waitUntil:'load'});await p.locator('#profile-nickname').fill(nome);await p.locator('#profile-nickname').press('Enter');await p.locator('#screen-home.active').waitFor();return p;};
 const cria=async p=>{await p.locator('#btn-create-room').click();await p.locator('#rc-enter').click({timeout:40000});return p.locator('#lobby-room-code').innerText();};
 const entra=async(p,code)=>{await p.locator('#btn-join-room').click();await p.locator('#join-modal-input').fill(code);await p.locator('#join-go').click();await p.waitForFunction(()=>PGHStore.players.length>1,null,{timeout:40000});};
 const foto=(p,n,full=true)=>p.screenshot({path:path.join(out,n+'.png'),fullPage:full,animations:'disabled'});
 const cabe=async(p,n)=>{const r=await p.evaluate(()=>({larg:document.documentElement.scrollWidth-innerWidth,baixos:[...document.querySelectorAll('.folhinha button,.folhinha input')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).map(e=>e.textContent)}));assert.ok(r.larg<=1,n+' rolagem lateral em '+p.nome);assert.deepEqual(r.baixos,[],n+': toque menor que 44 px');};
 const fase=(ps,v,a)=>Promise.all(ps.map(p=>p.waitForFunction(([v,a])=>GameManager.publicState?.phase===v&&(a===undefined||GameManager.publicState.atual===a),[v,a],{timeout:45000})));
 const palavras={A:'ensinar a vizinha a assobiar',C:'uma geladeira de duas portas',O:'no telhado da escola',M:'porque a pilha acabou',J:'com um balde na cabeça',F:XSS,N:'73'};
 const escreve=async p=>{for(let i=0;i<4;i++){const l=await p.evaluate(()=>{const s=GameManager.publicState;if(s.phase!=='escrever')return null;const n=s.prontas[PGHStore.playerId];return s.pedidos[PGHStore.playerId]?.[n]?.tipo||null;});if(!l)return;
   if(i===0&&l!=='F'){await p.locator('#fl-ideia').click();assert.ok((await p.locator('#fl-texto').inputValue()).length);}
   await p.locator('#fl-texto').fill(palavras[l]);await p.locator('#fl-envia').click();await p.waitForFunction(([b,i])=>GameManager.publicState.phase!=='escrever'||GameManager.publicState.prontas[PGHStore.playerId]>i,[0,i],{timeout:15000});}};
 const inicia=async(host,ps)=>{await host.locator('#machines-grid [data-game=virada]').click();await host.locator('#btn-start-game').click();await fase(ps,'escrever');await host.locator('#fl-form').waitFor({timeout:15000});};

 /* ---------- partida normal: 4 jogadores, 3 tamanhos de tela ---------- */
 const ana=await abre('Ana'),bia=await abre('Bia <b>x'),caio=await abre('Caio',360,640),duda=await abre('Duda',1440,900),mesa=[ana,bia,caio,duda];
 const code=await cria(ana);for(const p of [bia,caio])await entra(p,code);
 await ana.locator('#machines-grid [data-game=virada]').scrollIntoViewIfNeeded();await foto(ana,'00-lobby-390');
 await entra(duda,code);await ana.waitForFunction(()=>PGHStore.players.filter(p=>p.connected).length===4);
 await inicia(ana,mesa);for(const p of mesa)await cabe(p,'escrever');await foto(ana,'01-escrever-390');await foto(caio,'01-escrever-360');await foto(duda,'01-escrever-1440');
 ok(await bia.evaluate(()=>PGHDebug.hostState()===null&&!GameManager.publicState.folha),'convidado não recebe a frase antes da hora');
 await caio.locator('#fl-texto').fill('rascunho');await escreve(ana);ok(await caio.locator('#fl-texto').inputValue()==='rascunho','rascunho não some quando outro envia');await foto(ana,'02-espera-390');
 for(const p of [bia,caio,duda])await escreve(p);await fase(mesa,'votar',0);for(const p of mesa)await cabe(p,'votar');await foto(bia,'03-votar-390');await foto(caio,'03-votar-360');await foto(duda,'03-votar-1440');
 const id=Object.fromEntries(await Promise.all(mesa.map(async p=>[p.nome,await p.evaluate(()=>PGHStore.playerId)])));
 const vota=(p,n)=>p.locator('[data-voto="'+id[n]+'"]').click();
 await vota(ana,'Caio');await ana.getByText('Voto guardado').waitFor();ok(!JSON.stringify(await duda.evaluate(()=>GameManager.publicState)).includes('"votos"'),'ninguém recebe em quem o outro votou');
 await Promise.all([vota(bia,'Caio'),vota(caio,'Bia <b>x'),vota(duda,'Caio')]);await fase(mesa,'revelar',0);ok(await duda.locator('.fl-quem').innerText()==='Caio','três votos ao mesmo tempo: mais votado leva');
 await ana.waitForTimeout(1000);await foto(ana,'04-revelar-390');await foto(caio,'04-revelar-dono-360');await foto(duda,'04-revelar-1440');for(const p of mesa)await cabe(p,'revelar');
 await duda.locator('#fl-ri').click();await bia.locator('#fl-ri').click();await ana.getByText('2 pessoas riram').waitFor();
 await caio.locator('#fl-passa').click();await foto(caio,'05-passar-360');await caio.locator('[data-passa="'+id.Duda+'"]').click();await duda.getByText('Caio passou adiante. Agora é de Duda.').waitFor();ok(await ana.locator('.fl-quem').innerText()==='Duda','passar adiante chega em todos');await foto(duda,'05-passou-1440');
 await ana.locator('#fl-pular').click();await fase(mesa,'votar',1);
 /* empate e nome com HTML */
 await vota(ana,'Bia <b>x');await vota(bia,'Ana');await vota(caio,'Bia <b>x');await vota(duda,'Ana');await fase(mesa,'revelar',1);ok(await caio.locator('.fl-quem').innerText()==='Ana e Bia <b>x','empate divide a folha e apelido não vira HTML');await foto(caio,'06-empate-360');
 await ana.locator('#fl-pular').click();await fase(mesa,'votar',2);
 /* alguém sai de vez no meio da votação */
 await vota(ana,'Caio');await vota(bia,'Caio');await vota(caio,'Ana');await duda.evaluate(()=>Rooms.leaveRoom());await fase([ana,bia,caio],'revelar',2);ok(true,'quem saiu não trava a votação');
 await ana.locator('#fl-pular').click();await fase([ana,bia,caio],'votar',3);
 /* recarregou o celular no meio */
 await vota(ana,'Bia <b>x');await caio.reload({waitUntil:'load'});await caio.locator('#rc-yes').click({timeout:20000});await caio.waitForFunction(()=>GameManager.publicState?.phase==='votar'&&PGHStore.screen==='game',null,{timeout:45000});ok(await caio.evaluate(()=>PGHStore.playerId)===id.Caio,'recarregar devolve a mesma pessoa à mesma votação');ok(await ana.evaluate(()=>PGHStore.gamePhase)==='playing','a partida dos outros não para');
 await foto(caio,'07-voltou-360');await vota(caio,'Bia <b>x');await vota(bia,'Ana');await fase([ana,bia,caio],'revelar',3);
 /* chegou atrasado */
 const edu=await abre('Edu');await entra(edu,code);await edu.waitForFunction(()=>GameManager.publicState?.phase==='revelar'&&PGHStore.screen==='game',null,{timeout:30000});ok(await ana.evaluate(()=>PGHDebug.hostState().ids.length)===5,'atrasado entra na partida');
 const quatro=[ana,bia,caio,edu];await ana.locator('#fl-pular').click();await fase(quatro,'escrever');await edu.locator('#fl-form').waitFor();
 /* rede cai e volta sozinha, sem recarregar */
 await escreve(ana);await bia.evaluate(()=>Net.peer.destroy());await bia.waitForFunction(()=>PGHStore.reconnecting,null,{timeout:20000});await bia.locator('#fl-queda').waitFor({state:'visible'});await foto(bia,'08-queda-390');
 await bia.waitForFunction(()=>!PGHStore.reconnecting,null,{timeout:45000});await ana.waitForFunction(i=>PGHHelpers.getPlayer(i)?.connected,id['Bia <b>x'],{timeout:30000});ok(await bia.evaluate(()=>GameManager.publicState.phase)==='escrever','queda de rede volta sozinha');
 for(const p of [bia,caio,edu])await escreve(p);await fase(quatro,'votar',4);
 const total=await ana.evaluate(()=>GameManager.publicState.total);
 for(let i=4;i<total;i++){await fase(quatro,'votar',i);const alvo=i%2?'Caio':'Ana';for(const p of quatro)await vota(p,alvo);await fase(quatro,'revelar',i);await edu.locator('#fl-ri').click();await caio.locator('#fl-ri').click();
  if(i===5){ // folha rasgada
   await ana.locator('#fl-rasga').click();ok(!await ana.locator('.fl-rasgada').count(),'rasgar pede confirmação');await ana.locator('#fl-rasga').click();await bia.locator('.fl-rasgada').waitFor();}
  await ana.waitForTimeout(150);await ana.evaluate(()=>document.querySelector('#fl-pular')?.click());}
 await Promise.all(quatro.map(p=>p.waitForFunction(()=>PGHStore.gamePhase==='ended',null,{timeout:45000})));await ana.locator('#btn-again').waitFor();for(const p of quatro)await cabe(p,'cápsula');
 await ana.waitForTimeout(600);await foto(ana,'09-capsula-390');await foto(caio,'09-capsula-360');const topo=await bia.screenshot({path:path.join(out,'09-capsula-topo-390.png')});assert.ok(topo);
 const pontos=p=>p.evaluate(()=>PGHStore.players.map(x=>[x.id,x.sessionScore]).sort());assert.deepEqual(await pontos(ana),await pontos(edu));ok(true,'placar igual em todos');
 ok(await caio.evaluate(()=>document.querySelectorAll('.fl-capsula .fl-papel').length)>=7,'cápsula com as folhas, menos a rasgada');
 /* no celular abre o compartilhar do sistema com o arquivo; sem isso, baixa */
 await caio.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async d=>{window.compartilhou=d.files[0].name+' '+d.files[0].type;};});await caio.locator('#fl-salva').click();await caio.waitForFunction(()=>window.compartilhou,null,{timeout:15000});ok(await caio.evaluate(()=>window.compartilhou)==='folhinha-2027.png image/png','celular compartilha a imagem');await caio.evaluate(()=>{navigator.canShare=undefined;});
 const [baixa]=await Promise.all([caio.waitForEvent('download'),caio.locator('#fl-salva').click()]);await baixa.saveAs(path.join(out,'capsula.png'));ok(baixa.suggestedFilename()==='folhinha-2027.png'&&fs.statSync(path.join(out,'capsula.png')).size>30000,'imagem salva');
 for(const p of mesa.concat(edu))ok(await p.evaluate(()=>window.XSS===undefined&&!document.querySelector('.folhinha img')),'texto com HTML não executa: '+p.nome);
 /* host volta ao lobby, convidado vê a cápsula em casa e marca o que aconteceu */
 const xp=await bia.evaluate(()=>PGHStore.profile.gamesPlayed);await bia.reload({waitUntil:'load'});await bia.locator('#rc-yes').click({timeout:20000});await bia.waitForFunction(()=>PGHStore.gamePhase==='ended'&&document.querySelector('#btn-tolobby'),null,{timeout:40000});ok(await bia.evaluate(()=>PGHStore.profile.gamesPlayed)===xp,'recarregar no fim mostra a cápsula sem premiar de novo');
 await ana.locator('#btn-tolobby').click();await edu.locator('#screen-lobby.active').waitFor();await edu.evaluate(()=>Rooms.leaveRoom());await edu.locator('#screen-home.active').waitFor();await edu.locator('[data-cap]').scrollIntoViewIfNeeded();await foto(edu,'10-inicio-390',false);
 await edu.locator('[data-cap]').click();await edu.locator('#fl-modal').waitFor();ok(/Confira em/.test(await edu.locator('#fl-modal').innerText()),'cápsula reaberta no início');await foto(edu,'11-cofre-390',false);
 /* anfitrião some: aviso, retorno ao início e cápsula parcial guardada */
 await caio.locator('#screen-lobby.active').waitFor();await inicia(ana,[ana,bia,caio]);for(const p of [ana,bia,caio])await escreve(p);await fase([ana,bia,caio],'votar',0);for(const p of [ana,bia,caio])await vota(p,'Ana');await fase([bia,caio],'revelar',0);await ana.context().close();
 await bia.locator('#fl-queda').waitFor({state:'visible',timeout:60000});const t0=Date.now();await bia.locator('#screen-home.active').waitFor({timeout:150000});feito.push('sem anfitrião: volta ao início em '+Math.round((Date.now()-t0)/1000)+' s');ok(await bia.locator('[data-cap]').count()===2&&/interrompida/.test(await bia.locator('[data-cap]').first().innerText()),'cápsula parcial fica guardada');
 for(const p of [bia,caio,duda,edu])await p.context().close();

 /* ---------- noite de 31/12: relógio do aparelho adiantado para 23:58:20 ---------- */
 const salto=Date.UTC(2027,0,1,3,0,0)-100000-Date.now();
 const n1=await abre('Noite 1',390,844,salto),n2=await abre('Noite 2',360,640,salto),n3=await abre('Noite 3',1440,900,salto),n4=await abre('Noite 4',390,844,salto),noite=[n1,n2,n3,n4];
 const desloca=Date.UTC(2027,0,1,3,0,0)-75000; // a sala leva um tempo para montar; realinha todos antes de começar
 const code2=await cria(n1);for(const p of noite.slice(1))await entra(p,code2);
 await n1.evaluate(()=>{PGHStore.partidaCurta=true;});const real=Date.now();for(const p of noite)await p.evaluate(([alvo,salto,real])=>{const R=Object.getPrototypeOf(Date),ex=alvo-(real+salto),V=Date;window.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(V.now()+ex);}static now(){return V.now()+ex;}};},[desloca,salto,real]);
 await inicia(n1,noite);for(let i=0;i<20;i++){if(await n1.evaluate(()=>GameManager.publicState.phase==='guardar'))break;await n1.evaluate(()=>document.querySelector('#fl-pular')?.click());await n1.waitForTimeout(200);}
 await fase(noite,'guardar');await foto(n1,'12-guardar-390');await n1.locator('#fl-meia').click();await fase(noite,'meianoite');await foto(n2,'13-lacre-360');await foto(n1,'13-lacre-390');
 await n1.locator('#fl-virada.fl-conta').waitFor({timeout:90000});await n1.waitForTimeout(3000);const cont=await Promise.all(noite.map(p=>p.locator('#fl-virada').innerText()));ok(Math.max(...cont)-Math.min(...cont)<=1,'contagem igual em 4 telas: '+cont);await foto(n1,'14-contagem-390',false);
 await Promise.all(noite.map(p=>p.locator('#fl-virada.fl-feliz').waitFor({timeout:20000})));await n1.waitForTimeout(700);await foto(n1,'15-feliz-390',false);await foto(n3,'15-feliz-1440',false);await Promise.all(noite.map(p=>p.waitForFunction(()=>PGHStore.gamePhase==='ended'&&!document.querySelector('#fl-virada'),null,{timeout:20000})));ok(await n2.locator('.fl-grande').innerText()==='Feliz 2027','cápsula abre sozinha à meia-noite');await foto(n3,'16-capsula-1440');
 assert.deepEqual(erros,[]);console.log(JSON.stringify({ok:true,verificacoes:feito.length,feito},null,1));
}catch(e){console.error('Passou antes da falha:',feito,'Erros de página:',erros);throw e;}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});

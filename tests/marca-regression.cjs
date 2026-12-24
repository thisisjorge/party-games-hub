/* Modo de marca sem navegador: validação do arquivo, isolamento dos jogos da Riot e QR. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),V=require('../js/marca/validar.js'),QR=require('../js/marca/qr.js');
const raiz=path.join(__dirname,'..'),ler=f=>fs.readFileSync(path.join(raiz,f),'utf8'),base=JSON.parse(ler('marcas/exemplo.json'));let checks=0;
const ok=(v,m)=>{checks++;assert.ok(v,m);},muda=o=>V.validar({...structuredClone(base),...o});
ok(V.validar(base).ok,'exemplo válido');ok(base.exemplo===true,'exemplo com etiqueta');
for(const [nome,o] of Object.entries({
 'html no nome':{nome:'<img src=x onerror=alert(1)>'},'nome vazio':{nome:' '},'nome longo':{nome:'a'.repeat(41)},'texto invertido':{chamada:'oi\u202eoi'},
 'logo externa':{logo:'https://mal.example/x.svg'},'logo com caminho':{logo:'../../config.js'},'logo data':{logo:'data:image/svg+xml,x'},
 'cor css':{cores:{...base.cores,fundo:'red;background:url(//x)'}},'cor clara':{cores:{...base.cores,principal:'#ffff99'}},'cor extra':{cores:{...base.cores,outra:'#000000'}},
 'instagram js':{instagram:'javascript:alert(1)'},'instagram falso':{instagram:'https://instagram.com.mal.example/loja'},'instagram com arroba':{instagram:'https://www.instagram.com@mal.example/'},'instagram http':{instagram:'http://instagram.com/loja'},
 'riftle':{jogos:['riftle']},'jungle':{jogos:['termo','jungle']},'jogo inventado':{jogos:['__proto__']},'sem jogos':{jogos:[]},
 'campo desconhecido':{script:'x'},'prazo':{premio:{...base.premio,validadeMinutos:0}},'um jogador':{premio:{...base.premio,minJogadores:1}},'estampa':{estampa:'"><script>'}
}))ok(!muda(o).ok,'recusa '+nome);
for(const v of [null,[],'x',1,{}])ok(!V.validar(v).ok,'recusa '+JSON.stringify(v));
ok(muda({instagram:'@loja.exemplo_1'}).marca.instagram.url==='https://www.instagram.com/loja.exemplo_1/','instagram por usuário');
ok(muda({instagram:'https://www.instagram.com/loja/'}).marca.instagram.usuario==='loja','instagram por link');
for(const s of ['../x','a/b','A B','','-a','a'.repeat(31),'<b>'])ok(V.slug(s)===null,'endereço recusado: '+s);
ok(V.slug('Exemplo')==='exemplo'&&V.mesa('12b')==='12B'&&V.mesa('1/2')===null,'endereço e mesa');
const pagina=ler('marca/index.html');
ok(!/riftle|jungle|champion|scenario|lucide|daily|smite/i.test(pagina),'página da marca não carrega nada da Riot');
ok(/script-src 'self';/.test(pagina)&&!/<script(?![^>]*\bsrc=)/.test(pagina),'CSP sem script solto');
ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(ler('js/marca/app.js')),'textos entram sem HTML');
for(const f of ['js/marca/app.js','js/marca/validar.js','marca/index.html','marcas/exemplo.json','docs/modo-marca.md'])ok(!/[\u2013\u2014]/.test(ler(f)),'sem travessão: '+f);
for(const n of [1,15,43,85,107,150,213]){const m=QR.matriz('x'.repeat(n));ok(m.length===m[0].length&&m[0][0]&&m[m.length-8][8],'QR '+n);}
assert.throws(()=>QR.matriz('x'.repeat(300)));
console.log(JSON.stringify({checks,passed:true,modo:'marca'}));

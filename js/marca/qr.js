/* QR Code feito no próprio aparelho, sem serviço externo: modo byte, correção M, versões 1 a 10.
   Implementação própria a partir da norma ISO/IEC 18004. "QR Code" é marca da DENSO WAVE. */
(function(raiz,fabrica){
  if(typeof module==="object"&&module.exports)module.exports=fabrica();
  else raiz.PGHQR=fabrica();
})(typeof self!=="undefined"?self:this,function(){
"use strict";
const ECC=[0,10,16,26,18,24,16,18,22,22,26], BLOCOS=[0,1,1,1,2,2,4,4,4,5,5], TOTAL=[0,26,44,70,100,134,172,196,242,292,346];
const ALINHA=[[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
function mult(x,y){ let z=0; for(let i=7;i>=0;i--){ z=(z<<1)^((z>>>7)*0x11d); z^=((y>>>i)&1)*x; } return z&255; }
function divisor(grau){
  const r=new Array(grau).fill(0); r[grau-1]=1; let raiz=1;
  for(let i=0;i<grau;i++){ for(let j=0;j<grau;j++){ r[j]=mult(r[j],raiz); if(j+1<grau)r[j]^=r[j+1]; } raiz=mult(raiz,2); }
  return r;
}
function resto(dados,div){
  const r=div.map(function(){return 0;});
  dados.forEach(function(b){ const f=b^r.shift(); r.push(0); div.forEach(function(c,i){ r[i]^=mult(c,f); }); });
  return r;
}
function utf8(s){ return Array.from(new TextEncoder().encode(s)); }
function matriz(texto){
  const dados=utf8(String(texto)); let v=1;
  for(;;v++){ if(v>10)throw new Error("Texto longo demais para o QR code"); if(4+(v<10?8:16)+dados.length*8<=(TOTAL[v]-ECC[v]*BLOCOS[v])*8)break; }
  const cap=TOTAL[v]-ECC[v]*BLOCOS[v], bits=[];
  const poe=function(val,n){ for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1); };
  poe(4,4); poe(dados.length,v<10?8:16); dados.forEach(function(b){poe(b,8);});
  poe(0,Math.min(4,cap*8-bits.length)); poe(0,(8-bits.length%8)%8);
  for(let p=0xec;bits.length<cap*8;p^=0xec^0x11)poe(p,8);
  const cw=[]; for(let i=0;i<bits.length;i+=8)cw.push(parseInt(bits.slice(i,i+8).join(""),2));
  // blocos curtos primeiro, como manda a norma
  const nb=BLOCOS[v], curtos=nb-TOTAL[v]%nb, tam=Math.floor(TOTAL[v]/nb)-ECC[v], div=divisor(ECC[v]), bl=[], ec=[];
  for(let i=0,k=0;i<nb;i++){ const n=tam+(i<curtos?0:1), parte=cw.slice(k,k+n); k+=n; bl.push(parte); ec.push(resto(parte,div)); }
  const seq=[];
  for(let i=0;i<=tam;i++)bl.forEach(function(b){ if(i<b.length)seq.push(b[i]); });
  for(let i=0;i<ECC[v];i++)ec.forEach(function(b){ seq.push(b[i]); });

  const n=v*4+17, m=[], fixo=[];
  for(let i=0;i<n;i++){ m.push(new Array(n).fill(false)); fixo.push(new Array(n).fill(false)); }
  const poeM=function(x,y,e){ if(x>=0&&y>=0&&x<n&&y<n){ m[y][x]=!!e; fixo[y][x]=true; } };
  for(let i=0;i<n;i++){ poeM(6,i,i%2===0); poeM(i,6,i%2===0); }
  [[3,3],[n-4,3],[3,n-4]].forEach(function(c){ for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){ const d=Math.max(Math.abs(dx),Math.abs(dy)); poeM(c[0]+dx,c[1]+dy,d!==2&&d!==4); } });
  const al=ALINHA[v], u=al.length-1;
  al.forEach(function(x,i){ al.forEach(function(y,j){ if((i===0&&j===0)||(i===0&&j===u)||(i===u&&j===0))return;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)poeM(x+dx,y+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1); }); });
  function formato(masc){ // nível M = 00
    let r=masc; for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);
    const b=((masc<<10)|r)^0x5412, bit=function(i){return (b>>>i)&1;};
    for(let i=0;i<=5;i++)poeM(8,i,bit(i));
    poeM(8,7,bit(6)); poeM(8,8,bit(7)); poeM(7,8,bit(8));
    for(let i=9;i<15;i++)poeM(14-i,8,bit(i));
    for(let i=0;i<8;i++)poeM(n-1-i,8,bit(i));
    for(let i=8;i<15;i++)poeM(8,n-15+i,bit(i));
    poeM(8,n-8,1);
  }
  formato(0);
  if(v>=7){ let r=v; for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1f25); const b=(v<<12)|r;
    for(let i=0;i<18;i++){ const a=n-11+i%3, c=Math.floor(i/3); poeM(a,c,(b>>>i)&1); poeM(c,a,(b>>>i)&1); } }
  let k=0;
  for(let dir=n-1;dir>=1;dir-=2){ if(dir===6)dir=5;
    for(let vert=0;vert<n;vert++)for(let j=0;j<2;j++){ const x=dir-j, sobe=((dir+1)&2)===0, y=sobe?n-1-vert:vert;
      if(!fixo[y][x]&&k<seq.length*8){ m[y][x]=((seq[k>>>3]>>>(7-(k&7)))&1)===1; k++; } } }
  const M=[function(x,y){return (x+y)%2;},function(x,y){return y%2;},function(x){return x%3;},function(x,y){return (x+y)%3;},
    function(x,y){return (Math.floor(x/3)+Math.floor(y/2))%2;},function(x,y){return x*y%2+x*y%3;},function(x,y){return (x*y%2+x*y%3)%2;},function(x,y){return ((x+y)%2+x*y%3)%2;}];
  const aplica=function(i){ for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!fixo[y][x]&&M[i](x,y)===0)m[y][x]=!m[y][x]; };
  function nota(){
    let s=0,escuros=0;
    for(let eixo=0;eixo<2;eixo++)for(let a=0;a<n;a++){
      let linha="",corrida=0,ant=null;
      for(let b=0;b<n;b++){ const e=eixo?m[b][a]:m[a][b]; linha+=e?"1":"0"; if(!eixo&&e)escuros++;
        if(e===ant){corrida++;if(corrida===5)s+=3;else if(corrida>5)s++;}else{ant=e;corrida=1;} }
      for(let i=0;i+11<=n;i++){ const t=linha.substr(i,11); if(t==="10111010000"||t==="00001011101")s+=40; }
    }
    for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){ const e=m[y][x]; if(e===m[y][x+1]&&e===m[y+1][x]&&e===m[y+1][x+1])s+=3; }
    return s+Math.floor(Math.abs(escuros*20-n*n*10)/(n*n))*10;
  }
  let melhor=0,menor=Infinity;
  for(let i=0;i<8;i++){ aplica(i); formato(i); const s=nota(); if(s<menor){menor=s;melhor=i;} aplica(i); }
  aplica(melhor); formato(melhor);
  return m;
}
/* Caminho SVG com a margem branca de 4 módulos exigida para a leitura */
function desenho(texto){
  const m=matriz(texto); let d="";
  m.forEach(function(l,y){ l.forEach(function(e,x){ if(e)d+="M"+(x+4)+" "+(y+4)+"h1v1h-1z"; }); });
  return {lado:m.length+8,d:d};
}
return {matriz:matriz,desenho:desenho};
});

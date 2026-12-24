/* Confere todos os arquivos de marcas/. Uso: npm run marcas */
const fs=require('node:fs'),path=require('node:path'),V=require('../js/marca/validar.js');
const pasta=path.resolve(__dirname,'../marcas');
function conferir(){
 let ok=true;
 for(const f of fs.readdirSync(pasta).filter(f=>f.endsWith('.json'))){
  const id=f.slice(0,-5),erros=[];
  if(V.slug(id)!==id)erros.push('nome do arquivo: use só letras minúsculas, números e hífen');
  try{
   const r=V.validar(JSON.parse(fs.readFileSync(path.join(pasta,f),'utf8')));erros.push(...r.erros);
   if(r.marca){
    const logo=path.join(pasta,'logos',r.marca.logo);
    if(!fs.existsSync(logo))erros.push('logo: não achei marcas/logos/'+r.marca.logo);
    else{
     if(fs.statSync(logo).size>200*1024)erros.push('logo: arquivo com mais de 200 KB');
     if(logo.endsWith('.svg')&&/<script|<foreignObject|\son\w+\s*=|(?:href|src)\s*=\s*["'](?!#|data:image\/)|<!ENTITY/i.test(fs.readFileSync(logo,'utf8')))erros.push('logo: o SVG tem script ou link externo');
    }
   }
  }catch(e){erros.push('arquivo JSON com erro: '+e.message);}
  if(erros.length){ok=false;console.error('ERRO marcas/'+f+'\n  - '+erros.join('\n  - '));}
  else console.log('ok    marcas/'+f+'  ->  /?marca='+id);
 }
 return ok;
}
module.exports={conferir};
if(require.main===module&&!conferir())process.exit(1);

// Runs the nightly step of every feature folder (any folder beside index.html that holds a nightly.cjs), one after
// another. A step that fails, hangs or writes nothing leaves its last good files in place, and the rest still run.
//     node nightly/run.cjs site/data cache [FEATURE ...]        only these features; the others keep their files and reports
// See README.md in this folder.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const LIMIT=25e6;        // bytes one feature may publish, so that no step can fill the site
const MINUTES=20;
const size=dir=>fs.readdirSync(dir,{withFileTypes:true}).reduce((n,f)=>n+(f.isDirectory()?size(path.join(dir,f.name)):fs.statSync(path.join(dir,f.name)).size),0);
const features=root=>fs.readdirSync(root,{withFileTypes:true}).filter(f=>f.isDirectory()&&/^[a-z][a-z0-9-]*$/.test(f.name)&&fs.existsSync(path.join(root,f.name,'nightly.cjs'))).map(f=>f.name).sort();

function run(data,cache,{root=path.join(__dirname,'..'),limit=LIMIT,minutes=MINUTES,only=[]}={}){
  [data,cache,root]=[data,cache,root].map(p=>path.resolve(p));
  const report=path.join(data,'nightly.json'),steps={};
  let before={};
  try{before=JSON.parse(fs.readFileSync(report)).steps||{}}catch{}
  const names=features(root);
  for(const name of Object.keys(before))if(!names.includes(name)&&/^[a-z][a-z0-9-]*$/.test(name))fs.rmSync(path.join(data,name),{recursive:true,force:true});
  for(const name of names){
    if(only.length&&!only.includes(name)){if(before[name])steps[name]=before[name];continue}
    const out=path.join(cache,'nightly',name),home=path.join(data,name),began=Date.now();
    console.log('== nightly step:',name);
    let error=null,bytes=before[name]?.bytes||0;
    try{
      fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
      const done=spawnSync(process.execPath,[path.join(__dirname,'step.cjs'),name,root,data,cache,out],{stdio:'inherit',timeout:minutes*60000,killSignal:'SIGKILL'});
      if(done.error?.code==='ETIMEDOUT')throw Error('stopped after '+minutes+' minutes');
      if(done.status!==0)throw Error('failed');
      const total=size(out);
      if(!total)throw Error('wrote nothing');
      if(total>limit)throw Error('wrote '+(total/1e6).toFixed(1)+' MB, over the '+limit/1e6+' MB limit');
      fs.rmSync(home,{recursive:true,force:true});fs.cpSync(out,home,{recursive:true});
      bytes=total;
    }catch(e){
      error=e.message;
      console.log(`::warning::Nightly step ${name} ${error}. ${fs.existsSync(home)?'Its last good files stay.':'It has no earlier files.'}`);
    }
    fs.rmSync(out,{recursive:true,force:true});
    steps[name]={ok:!error,updated:error?before[name]?.updated||null:new Date().toISOString(),seconds:Math.round((Date.now()-began)/1000),bytes,...(error&&{error})};
  }
  fs.writeFileSync(report,JSON.stringify({built:new Date().toISOString(),steps}));
  return steps;
}
if(require.main===module)run(process.argv[2],process.argv[3],{only:process.argv.slice(4)});
module.exports={run,features};

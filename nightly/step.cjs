// Runs one feature's nightly.cjs in its own process. Started by run.cjs.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {Records}=require('./records.cjs');
const [name,root,data,cache,out]=process.argv.slice(2);
(async()=>{
  const step=require(path.join(root,name,'nightly.cjs'));
  if(typeof step!=='function')throw Error('nightly.cjs must export a function');
  const previous=path.join(data,name);
  await step({
    data,out,
    previous:fs.existsSync(previous)?previous:null,
    stations:JSON.parse(fs.readFileSync(path.join(data,'index.json'))).stations,
    records:new Records(path.join(cache,'daily-records'))
  });
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

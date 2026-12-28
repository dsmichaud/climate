'use strict';
// Feature steps run apart from each other: one that fails keeps its last good files and the rest still publish.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'steps-')),data=path.join(root,'site','data'),cache=path.join(root,'cache');
const put=(f,s)=>{f=path.join(root,f);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
const get=f=>fs.readFileSync(path.join(data,f),'utf8');
const run=options=>{const program=`const {run}=require(${JSON.stringify(path.join(__dirname,'..','nightly','run.cjs'))});run(...${JSON.stringify([data,cache,{root,...options}])})`;
  const out=execFileSync(process.execPath,['-e',program],{encoding:'utf8',stdio:['ignore','pipe','ignore']});return {out,steps:JSON.parse(get('nightly.json')).steps}};
put('site/data/index.json','{"stations":{"KAAA":{"meta":{}}}}');
put('snow/nightly.cjs',"const fs=require('fs');module.exports=async({out,stations,previous,records})=>{if(typeof records.update!=='function')throw 1;fs.writeFileSync(out+'/a.json',JSON.stringify([Object.keys(stations),!!previous]))}");
put('alpha/nightly.cjs',"const fs=require('fs');module.exports=async({out})=>{fs.writeFileSync(out+'/v.txt','good')}");
put('plain/index.html','no step here');
let r=run();
assert.deepEqual(Object.keys(r.steps),['alpha','snow']);assert.ok(r.steps.alpha.ok&&r.steps.snow.ok);
assert.equal(get('snow/a.json'),'[["KAAA"],false]');assert.equal(get('alpha/v.txt'),'good');
const updated=r.steps.alpha.updated;
for(const [body,why,options] of [
  ["fs.writeFileSync(out+'/v.txt','half');throw Error('boom')",'failed'],
  ["fs.writeFileSync(out+'/v.txt','half');process.kill(process.pid,'SIGKILL')",'failed'],
  ["for(;;);",'stopped after 0.03 minutes',{minutes:.03}],
  ["",'wrote nothing'],
  ["fs.writeFileSync(out+'/v.txt','x'.repeat(5000))",'wrote 0.0 MB, over the 0.001 MB limit',{limit:1000}]]){
  put('alpha/nightly.cjs',"const fs=require('fs');module.exports=async({out})=>{"+body+"}");
  r=run(options);
  assert.equal(r.steps.alpha.ok,false);assert.equal(r.steps.alpha.error,why);assert.equal(r.steps.alpha.updated,updated,'the date of the last good files');
  assert.equal(get('alpha/v.txt'),'good');assert.ok(r.steps.snow.ok);assert.equal(get('snow/a.json'),'[["KAAA"],true]');
  assert.match(r.out,/::warning::Nightly step alpha/);
}
fs.rmSync(path.join(root,'alpha'),{recursive:true});r=run();
assert.deepEqual(Object.keys(r.steps),['snow']);assert.ok(!fs.existsSync(path.join(data,'alpha')),'files of a removed feature go');
fs.rmSync(root,{recursive:true});
console.log('PASS: nightly steps publish apart from each other.');

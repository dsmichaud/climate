// One copy of the hourly quality rules, used by the page and the nightly build. Run: node tests/test-quality.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),Q=require('../quality.js');
const page=read('index.html'),nightly=read('hourly.cjs');
{ // nobody keeps a second copy
  for(const [name,src] of Object.entries({page,nightly}))for(const f of ['createGrid','ingestIEM','finalize','qcGrid','wxClass'])
    assert.doesNotMatch(src,new RegExp(`(function ${f}\\(|(const|let) ${f} ?=)`),name+' defines its own '+f);
  assert.match(nightly,/require\('\.\/quality\.js'\)/);assert.match(nightly,/createGrid\(1991,last\+1,0,id\)/,'the nightly build names the station');
  assert.match(page,/createGrid\(ya, yb, 0, icao\)/,'the page names the station');
  assert.match(read('refresh.py'),/'quality\.js'/,'the build publishes it');
  const at=f=>page.indexOf(`<script src="./${f}?v=`);
  assert(at('filled-reports.js')>0&&at('quality.js')>at('filled-reports.js'),'the page loads the filled-zero check first');
}
{ // a browser gets the same rules as Node
  const ctx=vm.createContext({});for(const f of ['filled-reports.js','quality.js'])vm.runInContext(read(f),ctx);
  assert.deepEqual(Object.keys(vm.runInContext('Quality',ctx)),Object.keys(Q));
}
const csv=rows=>'station,valid,tmpf,dwpf,drct,sknt,gust,p01i,wxcodes,mslp\n'+rows.map(r=>'X,'+r.join(',')).join('\n')+'\n';
{ // report to grid to checked grid: the hour's nearest report counts, and a lone wind spike goes
  const g=Q.createGrid(2003,2003,0,'KPSM');
  Q.ingestIEM(g,csv([['2003-04-03 00:53','40','30','0','5','M','0','M','1010'],['2003-04-03 01:20','99','30','0','9','M','0','M','1010'],
    ['2003-04-03 01:53','40','30','0','57','M','0','M','1010'],['2003-04-03 02:53','40','30','0','7','M','0','M','1010']]));
  Q.finalize(g);const h=Q.dayIndex(g,2003,3,3)*24,flags=Q.qcGrid(g);
  assert.equal(g.T[h+1],40);assert.equal(g.T[h+2],40);assert(Number.isNaN(g.W[h+2]));assert(g.W[h+3]>8);
  assert.deepEqual(flags.map(f=>f.v),['wind']);
}
{ // the South Pole keeps its cold; elsewhere it is an error
  const cold=id=>{const g=Q.createGrid(2015,2015,0,id);g.T.fill(-108.4,0,48);Q.finalize(g);Q.qcGrid(g);return g.T[5]};
  assert(cold('NZSP')<-108);assert(Number.isNaN(cold('KPSM')));
}
console.log('PASS: one copy of the quality rules, the same in the browser and the nightly build.');

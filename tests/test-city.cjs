'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),z=require('node:zlib'),root=path.join(__dirname,'..');
const step=require('../city/nightly.cjs'),D=require('../digest.js'),{date,parts}=require('../history-ranks.js'),{slot,Best}=step;
const map=JSON.parse(fs.readFileSync(path.join(root,'country/map.json')));
{ // the shipped normals
  const n=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(root,'city/normals.json.gz')))),ids=new Set(map.cities.map(c=>c[0]));
  assert.deepEqual([n.from,n.to],[1991,2020]);assert.ok(Object.keys(n.cities).length>400);
  for(const [sid,c] of Object.entries(n.cities)){assert.ok(ids.has(sid));assert.deepEqual(c.months.map(m=>m.length),[12,12,12,12]);assert.deepEqual(c.days.map(d=>d.length),[366,366]);assert.ok(c.months[0].every((v,i)=>v>c.months[1][i]),sid)}
  assert.deepEqual([slot(0,1),slot(1,29),slot(11,31)],[0,59,365]);
}
{ // ties go to the latest, and the next value is kept
  const b=new Best(1);for(const [v,t] of [[5,1],[7,2],[6,3],[7,4],[6,5],[3,6]])b.add(v,t);assert.deepEqual(b.out(),[7,4,1,2,[6,5]]);assert.equal(new Best(1).out(),null);
}
{ // records of days, months and years
  const from=date(2000,0,1),end=date(2003,11,30),f={};
  for(const k of ['hi','lo','p','snow'])f[k]={base:from,data:Array.from({length:end-from+1},()=>({hi:50,lo:30,p:.1,snow:0})[k])};
  const set=(k,y,m,d,v)=>f[k].data[date(y,m,d)-from]=v;
  set('hi',2001,6,4,99);set('hi',2002,6,4,99);set('lo',2000,1,29,-5);set('snow',2001,11,20,9);set('snow',2002,0,5,4);
  for(let d=1;d<=4;d++)set('p',2002,3,d,null);set('p',2001,3,1,null);set('p',2000,3,1,0);
  const c=step.city(f,end);
  assert.deepEqual([c.dates[0][0][slot(6,4)],c.dates[0][1][slot(6,4)]],[99,2002]);assert.deepEqual([c.dates[2][0][59],c.dates[2][1][59]],[-5,2000]);
  assert.deepEqual(c.days[12][0].slice(0,4),[99,date(2002,6,4),1,date(2001,6,4)]);assert.equal(c.dates[5][0][slot(6,4)],null,'no snow is not a record');
  assert.deepEqual(c.spans[12][4],[13,2002,0,null,null],'snow by winter, July to June');assert.equal(c.spans[0][4][0],4);
  assert.equal(c.spans[3][3][1],2000,'a month with missing days is not the driest');assert.equal(c.spans[3][2][1],2003);
  assert.equal(c.spans[11][0][1],2002,'the unfinished December and year are left out');assert.ok(c.spans[12][2][1]<2003);
  assert.equal(c.recent.hi.length,365);assert.equal(c.recent.from+364,end);
}
{ // the search box
  require('../station-place-search.js');require('../city/search.js');const S=globalThis.CitySearch,names=q=>S.find(q).map(x=>x.t);S.set(map.cities);
  assert.deepEqual(names('chicago'),['Chicago, IL']);assert.deepEqual(names('Portland, Maine'),['Portland, ME']);assert.deepEqual(names('portland me'),['Portland, ME']);
  assert.deepEqual(names('st louis'),['St. Louis, MO']);assert.equal(names('new york').length,3);assert.deepEqual([names('bo'),names('woodruff')],[[],[]]);
  assert.deepEqual(S.add([{t:'KORD'},{t:'KMDW'}],'chicago').map(x=>x.t),['KORD','Chicago, IL','KMDW']);assert.equal(S.find('chicago')[0].go,'city/?city=ORDthr');
  assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/city\/search\.js\?v=1/);assert.match(fs.readFileSync(path.join(root,'sw.js'),'utf8'),/city\/search\.js\?v=1/);
}
(async()=>{
  const now=Date.parse('2026-12-28T14:00:00Z'),through=date(2026,11,27),flat={months:[0,0,0,0].map(()=>Array(12).fill(1)),days:[Array(366).fill(50),Array(366).fill(30)]};
  const rows=(edit={},last=through)=>{const out=[];for(let t=date(2000,0,1);t<=last;t++)out.push([D.iso(t),...(edit[D.iso(t)]||['50','30']),'0.00','M','M']);return out};
  // One city's low stands alone; the other cold night is shared by the cities around it.
  const cold=['50','1'],shared={'2010-02-02':cold},made={A:rows({'2012-06-19':['50','-10'],...shared}),B:rows(shared),C:rows(shared),D:rows(shared,through-40)};
  const few={cities:Object.keys(made).map((s,i)=>[s,s,'NH','Northeast',i,1])},normals={cities:Object.fromEntries('ABCD'.split('').map(s=>[s,flat]))};
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'city-')),records={update:async()=>({}),read:s=>made[s]?{rows:made[s]}:null},log=console.log;console.log=()=>{};
  const run=()=>step({records,out,now,map:few,normals});await run();
  const read=s=>JSON.parse(fs.readFileSync(path.join(out,s+'.json')));
  assert.equal(read('A').name,'A, NH');assert.deepEqual(read('A').doubt,[['lo',date(2012,5,19)]]);assert.ok(!read('B').doubt);
  assert.equal(read('D').through,through-40,'a series that stopped keeps its page');assert.ok(!('snow' in read('A').since));
  delete made.A;await assert.rejects(run,/Only 3 cities/);
  console.log=log;fs.rmSync(out,{recursive:true});
  const html=fs.readFileSync(path.join(root,'city/index.html'),'utf8'),app=fs.readFileSync(path.join(root,'city/app.js'),'utf8');
  for(const [,id] of app.matchAll(/\$\('([a-z]+)'\)/gi))assert.ok(html.includes(`id="${id}"`),id);
  for(const [,src] of html.matchAll(/<script src="\.\.\/([^?"]+)/g))assert.ok(fs.existsSync(path.join(root,src)),src);
  assert.match(fs.readFileSync(path.join(root,'country/app.js'),'utf8'),/\.\.\/city\/\?city=/);
  console.log('PASS: city normals, records, doubtful readings and page files.');
})();

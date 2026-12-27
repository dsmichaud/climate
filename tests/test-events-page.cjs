const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),src=read('index.html');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
{ // whole seasons, months and years against single days
  const ask=vm.runInNewContext(cut('  function periodAsk(','  function query(R')+';periodAsk');
  for(const [q,want] of Object.entries({'coldest winter':' season','snowiest winters':' season','driest summer':' year','top 5 wettest springs':' year','warmest December':' month','warmest december 2015':' month','wettest month since 2000':'','coldest year':''}))assert.equal(ask(q),want,q);
  for(const q of ['top 10 warmest December at 7 am','warmest low in July','coldest night in winter','warmest December 25','highest heat index in May','highest 20 wind gusts','most anomalous high temperatures ever'])assert.equal(ask(q),null,q);
}
{ // one bad hourly wind is set aside; storms, thunder gusts and reported gusts are kept
  const pass=cut('    // One strong hourly wind with calm hours','    for (let h = 0; h < N; h++) {\n      const W = g.W[h];\n      if (W > 100)');
  const run=(W,extra={})=>{const n=W.length,nan=()=>Array(n).fill(NaN),g={W:W.slice(),G:extra.G||nan(),PK:extra.PK||nan(),wxs:extra.wxs||Array(n).fill('')},flags=[];
    vm.runInNewContext(pass,{g,N:n,flag:(...a)=>flags.push(a)});return [flags.length,Number.isNaN(g.W[2])]};
  assert.deepEqual(run([6.9,5.8,65.6,8,8]),[1,true],'57 kt between 6 and 7');
  assert.deepEqual(run([22,30,45,38,25]),[0,false],'real storm');
  assert.deepEqual(run([5,6,45,8,5],{wxs:['','','+TSRA','','']}),[0,false],'thunderstorm');
  assert.deepEqual(run([5,6,45,8,5],{G:[NaN,NaN,62,NaN,NaN]}),[0,false],'gust reported');
  assert.deepEqual(run([NaN,NaN,45,NaN,8]),[0,false],'too few neighbors to judge');
}
{ // every event page has the same four tabs, and the old addresses still open
  const tabs=/const EVENT_TABS = (\[\[.*?\]\]);/,main=src.match(tabs),shell=read('events/shell.js').match(/const tabs=(\[\[.*?\]\]);/);
  assert.deepEqual(eval(main[1]),eval(shell[1]));
  for(const [k] of eval(main[1]))assert.match(src,new RegExp(`function ${k}\\(\\)`),k);
  for(const f of ['events/index.html','events/library.html','events/analogs.html','stories/index.html']){const h=read(f);
    assert.match(h,/shell\.css\?v=\d/,f);assert.match(h,/<body data-tab="(events|find|analogs)"/,f);assert.equal(h.split('shell.js?').length,2,f);assert.doesNotMatch(h,/[Aa]nalog finder|Event discovery|Find analogs/,f)}
  const refresh=read('refresh.py');
  for(const f of ['events/shell.js','events/shell.css','events/data.js'])assert.ok(refresh.includes(`'${f}'`),f+' is published');
  assert.ok(refresh.includes('../events/shell.js?v=1'),'1993 replay gets the bar');
}
{ // famous storms use this station's own reports when it has them
  const make=(tmax,peaks)=>vm.runInNewContext('const NEW_ENGLAND=[];'+cut('  const REPLAY_SITES','  const FAMOUS_COLORS')+cut('  function famousReading(','  function famousRow(')+';famousReading',{
    C:{fT:v=>v+'°F',fS:v=>Math.round(v)+' mph',fVis:v=>v+' mi',fP:v=>v+' in'},A2:{eventValue:()=>Float32Array.from(tmax)},M_:()=>({id:'KPSM'})})({grid:{t0:Date.UTC(2020,0,1)/864e5,nDays:tmax.length}},{key:'t',from:'2020-01-02',to:'2020-01-04',peaks});
  assert.equal(make([1,90,97,95,2],[['KBOS',99]]),'high of 97°F here');
  assert.equal(make([1,90,NaN,95,2],[['KCON',98],['KBOS',99]]),'high of 99°F in Boston');
  assert.equal(make([1],[['KBOS',99],['KPSM',96]]),'high of 96°F here');
}
{ // a measure with too few reports is left out, and named
  const {rank}=require('../events/analog-core.js'),n=24*400,T=Float32Array.from({length:n},(_,i)=>50+20*Math.sin(i/9)+i%7),D=new Float32Array(n).fill(NaN);
  const q={center:3000,radius:12,keys:['T','D'],n};
  assert.throws(()=>rank({T,D},q),/Wind direction/);
  const r=rank({T,D},{...q,partial:true});assert.deepEqual(r.skipped,['D']);assert.ok(r.matches.length);
  assert.throws(()=>rank({T:D,D},{...q,partial:true}),/Too few reports/);
}
console.log('PASS: period questions, lone wind spikes, shared event tabs, famous storm readings, similar stretches.');

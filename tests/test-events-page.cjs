const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),src=read('index.html');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
{ // whole seasons, months and years against single days
  const ask=vm.runInNewContext(cut('  function periodAsk(','  function query(R')+';periodAsk');
  for(const [q,want] of Object.entries({'coldest winter':' season','snowiest winters':' season','driest summer':' year','top 5 wettest springs':' year','warmest December':' month','warmest december 2015':' month','wettest month since 2000':'','coldest year':''}))assert.equal(ask(q),want,q);
  for(const q of ['top 10 warmest December at 7 am','warmest low in July','coldest night in winter','warmest December 25','highest heat index in May','highest 20 wind gusts','most anomalous high temperatures ever'])assert.equal(ask(q),null,q);
}
{ // one bad hourly wind is set aside; storms, thunder gusts and reported gusts are kept
  const {createGrid,qcGrid}=require('../quality.js');
  const run=(W,extra={})=>{const g=createGrid(2003,2003);W.forEach((x,h)=>{g.W[h]=x;g.G[h]=extra.G?.[h]??NaN;g.wxs[h]=extra.wxs?.[h]||''});
    const flags=qcGrid(g);return [flags.length,Number.isNaN(g.W[2])]};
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
  for(const f of ['events/library.html','stories/index.html']){const h=read(f);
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
{ // old addresses of the two tools that moved into the station pages keep their station and choices
  const go=async(f,search)=>{let to='';const code=read('events/'+f).match(/<script>([^]*?)<\/script>/)[1];
    await vm.runInNewContext(code.replace('(async()=>{','globalThis.done=(async()=>{')+';globalThis.done',{URLSearchParams,Date,JSON,location:{search,replace:u=>{to=u}},fetch:async()=>({json:async()=>JSON.parse(read('stories/events.json'))})});return decodeURIComponent(to.replace(/1900-\d{4}/,'Y'))};
  (async()=>{
    assert.equal(await go('index.html','?station=KBOS'),'../#/KBOS/Y/find?several=1');
    assert.equal(await go('index.html','?preset=heat&station=KBOS'),'../#/KBOS/Y/find?preset=heat');
    assert.equal(await go('index.html','?q='+encodeURIComponent('{"station":"KCON","compare":[],"mode":"day","rules":[["high","ge",90]]}')),'../#/KCON/Y/find?q={"mode":"day","rules":[["high","ge",90]]}');
    assert.equal(await go('index.html','?q=%7Bbad&station=<b>'),'../#/KPSM/Y/find?several=1');
    assert.equal(await go('analogs.html','?station=KBOS&event=custom&date=2017-03-14&hour=12&profile=wind'),'../#/KBOS/Y/analogs?stretch=1&date=2017-03-14&hour=12&like=wind');
    assert.match(await go('analogs.html','?event=bob&station=KBOS'),/^\.\.\/#\/KBOS\/Y\/analogs\?stretch=1&date=1991-08-19&hour=\d+&like=storm$/);
    const K=require('../conditions.js');for(const k of Object.values(eval('('+read('events/library.js').match(/presets=(\{.*?\})/)[1]+')')))assert.ok(K.PRESETS.some(p=>p[0]===k),k);
  })().catch(e=>{console.error(e);process.exit(1)});
}
console.log('PASS: period questions, lone wind spikes, shared event tabs, famous storm readings, old addresses.');

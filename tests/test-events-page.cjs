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
  for(const f of ['stories/index.html']){const h=read(f);
    assert.match(h,/shell\.css\?v=\d/,f);assert.match(h,/<body data-tab="(events|famous|find|analogs)"/,f);assert.equal(h.split('shell.js?').length,2,f);assert.doesNotMatch(h,/[Aa]nalog finder|Event discovery|Find analogs/,f)}
  const refresh=read('refresh.py');
  for(const f of ['events/shell.js','events/shell.css','events/data.js'])assert.ok(refresh.includes(`'${f}'`),f+' is published');
  assert.ok(refresh.includes('../events/shell.js?v=1'),'1993 replay gets the bar');
}
{ // famous storms: this station's own reports, or nothing when a day is missing; whole-list checks
  const make=(type,values,to='2020-01-03')=>vm.runInNewContext(cut('  function famousReading(','  const stormDays')+';famousReading',{
    C:{fT:v=>v+'°F',fS:v=>Math.round(v)+' mph',fP:(v,d)=>v.toFixed(d)+' in'},A2:{eventValue:(_,k)=>Float32Array.from(values[k]||[NaN,NaN,NaN])}})({grid:{t0:Date.UTC(2020,0,1)/864e5,nDays:3}},{type,from:'2020-01-02',to});
  assert.equal(make('Heat',{tmax:[99,90,97]}),'high of 97°F here');assert.equal(make('Heat',{tmax:[99,NaN,97]}),'');assert.equal(make('Cold',{tmin:[-9,4,-2]},'2020-01-04'),'');
  assert.equal(make('Tropical',{wavg:[5,6,7],gust:[80,NaN,41],precip:[0,1,2.5]}),'gust of 41 mph and 3.50 in of rain here');assert.equal(make('Severe',{wavg:[5,NaN,7],gust:[1,50,41]}),'');
  assert.equal(make('Snow',{snow:[0,8,4],precip:[0,1,1]}),'12.0 in of snow here');assert.equal(make('Snow',{snow:[0,0,0],precip:[0,.2,.3]}),'0.50 in of rain and melted snow here');
  const list=JSON.parse(read('storms/storms.json')),day=/^\d{4}-\d\d-\d\d$/,ne=list.filter(s=>s.ne).map(s=>s.ne.id),old=JSON.parse(read('stories/events.json'));
  assert.ok(list.length>400);assert.deepEqual(ne.sort(),old.map(e=>e.id).sort(),'every New England account is kept once');
  for(const s of list){assert.ok(day.test(s.from)&&day.test(s.to)&&s.from<=s.to&&Date.parse(s.to)-Date.parse(s.from)<=15*864e5,s.name);assert.ok(Object.keys(s.at).length,s.name+' '+s.from);for(const [st,id] of Object.entries(s.at))assert.ok(/^[A-Z]{2}$/.test(st)&&/^[A-Z0-9]{4}$/.test(id),id);assert.doesNotMatch(s.text||'',/Page \d|billions\/events/)}
  const find=(n,y)=>list.find(s=>s.name===n&&s.from.startsWith(y));assert.equal(find('Hurricane Lili','2002').from,'2002-10-01');assert.ok(find('Hurricane Katrina','2005').at.LA);assert.equal(find('Hurricane Helene','2024').deaths,219);
  assert.ok(read('refresh.py').includes("'storms/storms.json'"));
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
    assert.equal(await go('library.html','?type=Snow&airport=KBOS&find=blizzard&order=new'),'../#/KBOS/Y/famous?type=Snow&q=blizzard');
    assert.match(await go('analogs.html','?event=bob&station=KBOS'),/^\.\.\/#\/KBOS\/Y\/analogs\?stretch=1&date=1991-08-19&hour=\d+&like=storm$/);
  })().catch(e=>{console.error(e);process.exit(1)});
}
console.log('PASS: period questions, lone wind spikes, shared event tabs, famous storm readings, old addresses.');

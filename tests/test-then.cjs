'use strict';
// Ten-year averages: which years count, which stretches are compared, and what the page needs to be published.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const T=require('../decades.js'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const day=(y,m,d)=>Date.UTC(y,m-1,d)/86400000,near=(a,b,e=.011)=>assert.ok(Math.abs(a-b)<e,`${a} is not ${b}`);
/** A made-up station: `f(year, month, day)` gives [high, low, rain, snow]. */
function station(from,until,f){
  const base=day(from,1,1),end=Date.parse(until)/86400000,cols=[[],[],[],[]];
  for(let t=base;t<=end;t++){const x=new Date(t*86400000),v=f(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate());cols.forEach((c,i)=>c.push(v[i]??null))}
  return {id:'KXYZ',version:1,until,fields:Object.fromEntries(['hi','lo','p','snow'].map((k,i)=>[k,{base,data:cols[i]}]))};
}
const row=(S,id)=>S.rows.find(r=>r.id===id),cell=(S,id,i)=>row(S,id).cells[i];

{ // the year in progress joins once it is nearly over
  assert.deepEqual(['2026-12-10','2026-12-27','2026-12-31','2027-01-02'].map(T.lastYear),[2025,2026,2026,2026]);
}
// Winter lows of 10, summer highs of 85. From 2017 every day is 3 warmer, with more 90s in July and fewer lows of 0 in January.
const wobble=y=>(y%2?.5:-.5);
const plain=(y,m,d)=>{const warm=y>=2017?3:0,cold=m<3||m===12,hot=m>5&&m<9,up=wobble(y)+warm;
  return [(cold?35:hot?85:60)+up+(m===7&&d<=(y>=2017?12:4)?10:0),(cold?10:hot?60:40)+up-(m===1&&d<=(y>=2017?1:4)?14:0)-(m===4&&d<=(y>=2017?10:20)||m===10&&d>(y>=2017?25:15)?15:0),d===5?4:0,m===1&&d===2?12:m===12&&d===2?6:0]};
{
  const S=T.build(station(1955,'2026-12-27',plain),{}),n=S.blocks.length-1;
  assert.equal(S.through,'2026-12-27');
  assert.deepEqual([S.blocks[0].from,S.blocks[S.then].from,S.blocks[n].from,S.blocks[n].to],[1957,1957,2017,2026]);
  // 3 warmer all year, 8 more hot days of +10, 3 fewer cold ones of -14 and 20 fewer freezes of -15. The last four days of 2026 are still to come.
  near(cell(S,'mean',n).mean-cell(S,'mean',S.then).mean,3+(8*10+3*14+20*15)/2/365.25,.04);
  assert.equal(cell(S,'hot90',S.then).mean,4);assert.equal(cell(S,'hot90',n).mean,12);
  assert.equal(cell(S,'cold0',S.then).mean,4);assert.equal(cell(S,'cold0',n).mean,1);
  assert.equal(cell(S,'rain',n).mean,48);assert.equal(cell(S,'wet',n).mean,12);
  // the winter of a year holds December before it, and the winter now under way is not counted
  assert.equal(cell(S,'snow',n).mean,18);assert.equal(T.yearly(S,row(S,'snow')).at(-1)[0],2026);
  // from the last spring freeze to the first in fall
  const f=T.freezes(S,S.then);assert.deepEqual([Math.round(f.spring[0]),Math.round(f.spring[1])],[109,99]);assert.ok(f.fall[1]-f.fall[0]>9.9);
  near(cell(S,'season',n).mean-cell(S,'season',S.then).mean,20,.3);
  assert.ok(T.differs(cell(S,'mean',S.then),cell(S,'mean',n)));assert.ok(!T.differs(cell(S,'rain',S.then),cell(S,'rain',n)));
  // thresholds fit the climate, and cold months are listed in winter order
  assert.deepEqual(S.rows.filter(r=>r.group==='d').map(r=>r.id),['hot90','cold32','cold0','wet']);
  assert.deepEqual(T.monthly(S,row(S,'cold0'),S.then).map(m=>m.name),['January']);
  assert.deepEqual(T.monthly(S,row(S,'snow'),S.then).map(m=>m.name),['December','January']);
  assert.deepEqual(T.monthly(S,row(S,'mean'),S.then).map(m=>m.name),T.MONTHS);assert.equal(T.monthly(S,row(S,'season'),0),null);
  assert.deepEqual(S.missing,[]);assert.equal(T.adjusted(S,S.then),null);assert.equal(T.region(S,S.then),null);
}
{ // years before a move are left out, and a stretch needs eight of its ten years with 350 days each
  const S=T.build(station(1940,'2026-12-31',plain),{moved:['1949-06-01','the city office']});
  assert.equal(S.first,1950);assert.equal(S.blocks[S.then].from,1957);
  assert.equal(T.build(station(1940,'2026-12-31',plain),{moved:['1949-01-01','x']}).blocks[0].from,1947,'eight years from January 1');
  const gaps=(y,m,d)=>y>1957&&y<1961&&m===2?[]:plain(y,m,d),G=T.build(station(1957,'2026-12-31',gaps),{});
  assert.equal(cell(G,'mean',0),null);assert.equal(G.blocks[G.then].from,1967);
  assert.equal(T.build(station(2012,'2026-12-31',plain),{}),null,'one stretch has nothing to be compared with');
  const dry=T.build(station(1957,'2026-12-31',(y,m,d)=>plain(y,m,d).slice(0,2)),{});assert.deepEqual(dry.missing,['rain','snow']);assert.equal(row(dry,'rain'),undefined);
}
{ // NOAA's adjustment is averaged over the years it covers, the comparison starts where it does, and its last value holds
  const adj=Array.from({length:59},(_,i)=>i<30?1:i===55?null:0),S=T.build(station(1955,'2026-12-31',plain),{first:1967,adj});
  assert.equal(S.blocks[S.then].from,1967);assert.deepEqual(T.adjusted(S,S.then),{then:1,now:0});assert.equal(T.adjusted(S,0),null);
  // seven usable years are enough for an adjustment but not for an average, so the stretch has neither (Portland, 1937-1946)
  const seven=T.build(station(1957,'2026-12-31',(y,m,d)=>y<1960&&m===2?[]:plain(y,m,d)),{first:1957,adj:Array(70).fill(1)});
  assert.equal(cell(seven,'mean',0),null);assert.equal(T.adjusted(seven,0),null);assert.deepEqual(T.adjusted(seven,1),{then:1,now:1});
  const R=T.build(station(1955,'2026-12-31',plain),{region:{of:['KBOS'],first:1950,anom:Array.from({length:76},(_,i)=>i<30?-1:1.5)}});near(T.region(R,R.then),2.5);
}
{ // the published facts
  const {stations,through}=JSON.parse(read('then/stations.json'));assert.match(through,/^20\d\d-\d\d$/);
  assert.equal(Object.keys(stations).length,20);
  for(const [id,s] of Object.entries(stations)){
    if(s.adj){assert.ok(s.adj.every(v=>v===null||Math.abs(v)<6),id);assert.ok(s.first+s.adj.length-1>=+through.slice(0,4)-1,id)}
    if(s.moved){assert.match(s.moved[0],/^\d{4}-\d\d-\d\d$/);assert.ok(!s.adj||s.first>=+s.moved[0].slice(0,4),id+' is adjusted from its present site on')}
    if(s.near)assert.ok(stations[s.near[0]]&&!stations[s.near[0]].near,id);
  }
}
{ // any station: NOAA's daily rows and its adjustment for the whole network
  const V=require('../decades-view.js'),rows=[];for(let t=day(1955,1,1);t<=day(2026,12,31);t++){const x=new Date(t*86400000),[h,l,p,n]=plain(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate());rows.push({date:x.toISOString().slice(0,10),tmax:h,tmin:l,prcp:p,snow:n})}
  const same=(a,b)=>assert.deepEqual(a.rows.map(r=>[r.id,...r.cells.map(c=>c?.mean)]),b.rows.map(r=>[r.id,...r.cells.map(c=>c?.mean)]));
  same(T.build(V.book(rows.slice().reverse())),T.build(station(1955,'2026-12-31',plain)));
  rows[100]={...rows[100],tmax:20,tmin:50};const B=V.book(rows);assert.equal(B.fields.hi.data[100],null);assert.equal(B.until,'2026-12-31');
  assert.equal(V.book([{date:'2020-01-01',tmax:50,tmin:NaN}]),null);assert.deepEqual(V.info([1950,[[2,1],[1,null],[1,0]],['1953-01']]),{first:1950,adj:[1,1,null,0],shifts:['1953-01']});assert.deepEqual(V.info(),{});
  const net=JSON.parse(read('then/network.json'));assert.ok(Object.keys(net).length>2500);
  for(const [id,[first,runs,shifts]] of Object.entries(net)){assert.ok(/^[A-Z]{2}\w{9}$/.test(id)&&first>=1850&&runs.every(([n,v])=>n>0&&(v===null||Math.abs(v)<10))&&shifts.every(x=>/^\d{4}-\d\d$/.test(x)),id)}
}
{ // shipped, linked and asking for the same script versions as the main page
  const refresh=read('refresh.py'),page=read('then/index.html'),main=read('index.html');
  for(const f of ['index.html','stations.json','network.json'])assert.ok(refresh.includes(`'then/${f}'`),f);
  let to='';require('node:vm').runInNewContext(page.match(/<script>([^]*?)<\/script>/)[1],{URLSearchParams,Date,location:{search:'?station=KBOS&show=cold0&then=1957',replace:u=>{to=u}}});
  assert.match(to,/^\.\.\/#\/KBOS\/1900-\d{4}\/longrec\?decades=1&show=cold0&then=1957$/);
  for(const f of ['decades.js','decades-view.js']){assert.ok(refresh.includes(`'${f}'`),f);assert.ok(main.includes(`./${f}?v=`),f);assert.ok(read('sw.js').includes(`./${f}?v=`),f)}
  assert.ok(main.includes("L('longrec?decades=1', 'Decades compared')"),'station menu');assert.ok(!/["'`]then\/["'`?]/.test(main),'no link to the old page');
}
console.log('PASS: years, stretches, moves, adjustments, months and shipped files for Decades compared.');

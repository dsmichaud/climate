'use strict';
// Snow by winter: which observer a winter comes from, what a blank day means, and the figures the pages show.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const S=require('../snow/snow.js'),DAY=86400000,iso=t=>new Date(t).toISOString().slice(0,10);
const [P,O,G,H]=S.STATIONS.KPSM.sources.map(s=>s.sid);

// A made-up store: 1 in on the 10th of each month from December to March, unless `change` says otherwise.
const row=(d,s)=>[d,'30','20',s==='0.0'?'0.00':'0.10',s,'0'];
function book(start,end,change=()=>undefined){
  const rows=[];
  for(let t=Date.parse(start);t<=Date.parse(end);t+=DAY){const d=iso(t),m=+d.slice(5,7),plain=row(d,d.endsWith('-10')&&(m===12||m<4)?'1.0':'0.0');rows.push(change(d,plain)||plain)}
  return {ll:[-70.8,43],elev:90,through:end,rows};
}
const END='2026-12-26',blank=d=>[d,'M','M','M','M','M'];
function store(edit={}){
  const books={
    [P]:book('1956-04-09',END,d=>d>'1971-01-01'?[d,'30','20','0.00','M','0']:undefined),
    [O]:book('1954-05-19',END,d=>d>'1973-05-31'?blank(d):undefined),
    [G]:book('1973-08-01',END),[H]:book('2003-08-04',END),
    KCON:book('1940-01-01',END),KPWM:book('1940-01-01',END)
  };
  for(const [sid,change] of Object.entries(edit))books[sid].rows=books[sid].rows.map(r=>change(r[0],r)||r);
  return sid=>books[sid]||null;
}
const made=(edit)=>S.build('KPSM',store(edit)),at=(d,end)=>d.winters.find(w=>w.end===end);

{ // each winter has one named observer, in order of preference
  const d=made();
  assert.equal(d.winters[0].end,1955);assert.equal(d.winters.length,72);
  assert.equal(at(d,1956).source,'portsmouth','Pease began in April 1956');
  assert.equal(at(d,1957).source,'pease');assert.equal(at(d,1971).source,'portsmouth','Pease stopped in January 1971');
  assert.equal(at(d,1974).source,'greenland');assert.equal(at(d,2020).source,'greenland');
  assert.ok(d.winters.every(w=>w.whole&&w.total===4));
  // Pease's present instruments measure rain but not snow, so its dry days must not count as measured winters.
  assert.ok(!d.winters.some(w=>w.source==='pease'&&w.end>1970));
  assert.deepEqual([d.now.end,d.now.source,d.now.total,d.now.usual,d.through],[2027,'greenland',1,1,END]);
}
{ // blanks on days without precipitation are dry days, as at Greenland from 2010 to 2013
  const d=made({[G]:(x,r)=>x>'2010-10-01'&&x<'2011-06-01'&&r[4]==='0.0'?[x,'30','20','0.00','M','1']:null});
  assert.deepEqual([at(d,2011).source,at(d,2011).whole,at(d,2011).total],['greenland',true,4]);
}
{ // a winter nobody there measured goes to the next observer
  const d=made({[G]:x=>x>'2014-11-20'&&x<'2015-06-01'?blank(x):null});
  assert.equal(at(d,2015).source,'northhampton');assert.equal(at(d,2015).of,23);
  assert.equal(at(d,2014).source,'greenland');assert.equal(at(d,2014).of,52,'ranks leave the missing winter out');
}
{ // a gap when the neighbors had real snow leaves a winter unranked if no one else measured it
  const snowy=(x,r)=>x==='1974-04-09'?row(x,'1.5'):null;
  const d=made({[G]:x=>x.startsWith('1974-04')?blank(x):null,KCON:snowy,KPWM:snowy}),w=at(d,1974);
  assert.deepEqual([w.source,w.whole,w.rank,w.total,w.lost],['greenland',false,undefined,4,1.5]);
  const deep=(x,r)=>x==='1974-04-09'?row(x,'6.0'):null;
  assert.equal(at(made({[G]:x=>x.startsWith('1974-04')?blank(x):null,KCON:deep,KPWM:deep}),1974),undefined,'left out when a third or more is missing');
  assert.equal(S.period(d,'1974-04-01','1974-04-30').short,true);
  assert.equal(S.period(d,'1974-03-01','1974-03-31').short,false);
}
{ // totals over several days, traces and unknown marks
  assert.deepEqual(['15.0A','T','2.5','M','S','A'].map(S.inches),[15,0,2.5,null,null,null]);
  const w=S.winter([['1961-01-19','','','S','S'],['1961-01-20','','','0.82A','15.0A'],['1961-01-21','','','T','T']],[new Map(),new Map()],1961,'1961-06-30');
  assert.equal(w.total,15);assert.deepEqual(Object.keys(w.gaps),[]);assert.equal(w.days['1961-01-21'],0);
  const u=S.winter([['2020-01-19','','','M','M']],[new Map(),new Map()],2020,'2020-06-30');
  assert.deepEqual(u.gaps,{'2020-01-19':null},'a day nobody can speak for');
}
{ // the lines on station pages
  const d=made();
  assert.equal(S.period(d,'2026-01-01','2026-01-31').total,1);
  assert.deepEqual(S.period(d,'1973-01-01','1973-12-31').names.map(x=>x.at),['Portsmouth','Greenland'],'both observers of a split year');
  assert.equal(S.period(d,'2026-12-20','2027-02-01').through,END);assert.equal(S.period(d,'2027-01-01','2027-01-31'),null);
  assert.equal(S.period(d,'1950-01-01','1950-01-31'),null);
  assert.equal(S.usual(d,'2026-01-01','2026-01-31'),1);assert.equal(S.usual(d,'2025-07-01','2026-06-30'),4);
  assert.equal(S.usual(d,'2024-02-01','2024-02-29'),1);assert.equal(S.usual(d,'2026-01-01','2026-01-20'),null);
  assert.equal(S.usual(d,'2026-07-01','2026-12-27'),1,'this winter so far');
  assert.equal(S.label(2000),'1999–00');assert.equal(S.winterOf('2026-07-01'),2027);
}
{ // a missing source stops the step, so the last good file stays
  const read=store();
  assert.throws(()=>S.build('KPSM',sid=>sid===G?null:read(sid)));assert.throws(()=>S.build('KPSM',sid=>sid==='KCON'?null:read(sid)));
}
{ // every station: official neighbors, one lead observer who can carry an average, and no observer twice
  assert.deepEqual(Object.keys(S.STATIONS),['KPSM','KDAW','KSFM','K1P1','KBVY','KLEB']);
  for(const [id,p] of Object.entries(S.STATIONS)){
    assert.equal(p.sources.filter(s=>s.lead).length,1,id);assert.equal(p.near.length,2,id);assert.equal(p.ll.length,2,id);
    assert.equal(new Set(p.sources.map(s=>s.sid)).size,p.sources.length,id);assert.equal(new Set(p.sources.map(s=>s.id)).size,p.sources.length,id);
    assert.ok(p.sources.length<=6,'the page has six colors');
  }
  assert.deepEqual([S.own('KPSM'),S.own('KLEB'),S.own('KBVY')],[1970,1989,undefined]);
}
{ // Lebanon: its own weather station, then Hanover without the winter its neighbors contradict, then Woodstock
  const [A,V,K]=S.STATIONS.KLEB.sources.map(s=>s.sid),books={
    [A]:book('1948-06-07',END,d=>d>'1989-07-15'?blank(d):undefined),[V]:book('1940-07-01',END),[K]:book('2000-07-01',END),
    KCON:book('1939-04-01',END),KBTV:book('1939-04-01',END)};
  const d=S.build('KLEB',sid=>books[sid]||null);
  assert.deepEqual([1942,1949,1989,1990,2004,2005,2006,2011,2026].map(y=>at(d,y).source),['hanover','lebanon','lebanon','hanover','hanover','woodstock','hanover','woodstock','woodstock']);
  assert.deepEqual([d.now.source,d.now.usual,d.normal.source,d.normal.winters,d.normal.from,d.normal.to],['woodstock',1,'hanover',18,1991,2009]);
  assert.equal(S.usual(d,'2026-01-01','2026-01-31','woodstock'),1);assert.equal(S.usual(d,'1960-01-01','1960-01-31','lebanon'),null);
  assert.equal(d.sources[0].miles,0);
}
{ // "the most since" counts every winter that observer measured, also those given to someone closer
  const p=S.STATIONS.KSFM,cape=p.sources[1].sid,books=Object.fromEntries([...p.near,...p.sources.map(s=>s.sid)].map(sid=>[sid,book('1939-04-01',END,sid===cape?(x,r)=>x==='2020-01-10'?row(x,'9.0'):x==='2026-01-10'?row(x,'5.0'):null:undefined)]));
  const w=S.build('KSFM',sid=>books[sid]).winters.at(-1);
  assert.deepEqual([w.end,w.source,w.since],[2026,'capeneddick',['most',2020]]);
}
{ // the airport need not be in the store, two observers in one place are named once, and a winter nobody measured is left out
  const p=S.STATIONS.K1P1,read=change=>{const books=Object.fromEntries([...p.near,...p.sources.map(s=>s.sid)].map(sid=>[sid,book('1939-04-01',END,change?.[sid])]));return sid=>books[sid]||null};
  const d=S.build('K1P1',read());
  assert.deepEqual(S.period(d,'1951-01-01','1951-12-31').names.map(x=>x.at),['Plymouth']);
  const snowy=(x,r)=>x>'2007-12-01'&&x<'2008-04-01'?row(x,'1.0'):null,gone=x=>x>'2007-12-20'&&x<'2008-04-01'?blank(x):null;
  assert.equal(at(S.build('K1P1',read({KCON:snowy,KBTV:snowy,[p.sources.at(-1).sid]:gone})),2008),undefined);
}
{ // this winter comes from the first observer who has kept up
  const p=S.STATIONS.KBVY,D2=p.sources[0].sid,books=change=>{const b=Object.fromEntries([...p.near,...p.sources.map(s=>s.sid)].map(sid=>[sid,book('1935-07-01',END,sid===D2?change:undefined)]));return sid=>b[sid]||null};
  assert.equal(S.build('KBVY',books()).now.source,'middleton');
  const d=S.build('KBVY',books(x=>x>'2026-11-20'?blank(x):null));
  assert.equal(d.now.source,'boxford','Middleton stopped in November');assert.equal(d.through,END);
}
{ // the main page
  const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.ok(page.includes('src="./snow/snow.js?v=4"'));assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./snow/snow.js?v=4'"));
  assert.ok(page.includes("['Snow by winter','snow/?station='+(SnowHistory.has(m?.id)?m.id:'KPSM')"));assert.ok(page.includes('if (!mSnow.some(Number.isFinite)) R.snowObs = null;'));
}
{ // the main page: an airport's empty winters take the observer's days, its own winters keep its own, and a gap stays a gap
  const vm=require('node:vm'),page=fs.readFileSync(path.join(root,'index.html'),'utf8'),from=page.indexOf('const DailyEvidence ='),code=page.slice(from,page.indexOf('/* -----',from));
  const E=vm.runInNewContext(code+';DailyEvidence',{globalThis:{SnowHistory:S},OfficialCalendar:{today:()=>'2027-01-01',date:(y,m,d)=>iso(Date.UTC(y,m,d))}});
  const t0=Date.UTC(2020,0,1)/DAY,n=366+365,at=Array.from({length:n},(_,d)=>new Date((t0+d)*DAY)),nan=()=>new Float64Array(n).fill(NaN),k=(y,m,d)=>Date.UTC(y,m-1,d)/DAY-t0;
  const g={nDays:n,dayY:at.map(x=>x.getUTCFullYear()),dayM:at.map(x=>x.getUTCMonth()),dayD:at.map(x=>x.getUTCDate()),
    officialDaily:new Map([['2020-01-10',{snow:7}],['2021-01-10',{snow:0}]]),
    snowFill:{through:'2021-03-01',left:[],sources:[{id:'own',airport:true},{id:'o1',at:'Aville'}],winters:[{end:2020,source:'own'},{end:2021,source:'o1'}],days:{'2020-01-10':3,'2021-01-10':5},gaps:{'2021-02-01':1}}};
  const c=E.combine(g,{P:nan(),Tmin:nan(),snow:nan()},{});
  assert.deepEqual([c.snow[k(2020,1,10)],c.snowKind[k(2020,1,10)],c.snow[k(2021,1,10)],c.snowKind[k(2021,1,10)],c.snow[k(2021,1,11)]],[7,1,5,3,0]);
  const r=S.series(g.snowFill,t=>g.officialDaily.get(iso(t*DAY))?.snow,Date.UTC(2021,2,2)/DAY),on=d=>r.data[Date.parse(d)/DAY-r.base];
  assert.deepEqual([on('2020-01-10'),on('2020-01-11'),on('2021-01-10'),on('2021-01-11'),on('2021-02-01')],[7,null,5,0,null]);
  assert.ok(Number.isNaN(c.snow[k(2021,2,1)]));assert.ok(Number.isNaN(c.snow[k(2021,3,2)]));
}
{ // many airports at once, for the Region pages
  const data={sources:[{id:'own',at:'the airport',airport:true,miles:0},{id:'o1',at:'Greenland',miles:3.9}],left:[1963],through:'1964-01-10',
    winters:[{end:1960,source:'own',total:9,whole:true},{end:1961,source:'o1',total:60,whole:true},{end:1962,source:'o1',total:30,whole:false}],now:{end:1964,source:'o1',total:2},
    days:{'1959-12-29':6.1,'1959-12-30':0,'1961-01-20':10,'1961-01-21':2,'1964-01-09':2},gaps:{'1961-01-22':.4,'1961-02-04':8,'1961-02-05':null}};
  const W=S.byWinter(data),at=y=>W[y],ev=(dates,own=dates.map(()=>NaN))=>S.event(at,dates,own);
  assert.deepEqual(W[1960],['',0,{1229:6.1},{}]);assert.equal(W[1963],null);assert.equal(W[1964][4],'1964-01-10');
  assert.deepEqual(ev(['1959-12-29']),{snow:6.1,from:null});assert.equal(ev(['1959-12-30']).snow,0,'no snow is zero, not blank');
  assert.deepEqual(ev(['1961-01-20','1961-01-21','1961-01-22']),{snow:12,from:{name:'Greenland',miles:3.9}},'a gap that hides little');
  for(const d of [['1961-02-04'],['1961-01-22'],['1961-02-03','1961-02-04'],['1961-02-05','1961-02-06'],['1963-01-05']])assert.ok(Number.isNaN(ev(d,d.map(()=>0)).snow),d[0]+': a gap stays blank, whatever zeros the summaries hold');
  assert.deepEqual(ev(['1970-01-01'],[3]),{snow:3,from:null},'the daily summaries where there is no winter on file');
  assert.ok(Number.isNaN(ev(['1970-01-01']).snow));
  assert.ok(Number.isNaN(ev(['1964-01-09','1964-01-10','1964-01-11']).snow),'not yet sent in');assert.deepEqual(ev(['1964-01-10','1964-01-11'],[1,2]),{snow:3,from:null});
  const t=S.totals(data,1960,1963);assert.deepEqual(t,[[['',0],['Greenland',3.9]],[9,60,null,null],[0,1,null,null]]);
  assert.deepEqual(S.mean(t,1960,1960,1962),{snow:34.5,from:{name:'Greenland',miles:3.9,mixed:true}});assert.ok(Number.isNaN(S.mean(t,1960,1960,1963).snow));
}
console.log('PASS: snow by winter.');

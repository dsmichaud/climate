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
  const snowy=(x,r)=>x==='1974-04-09'?row(x,'6.0'):null;
  const d=made({[G]:x=>x.startsWith('1974-04')?blank(x):null,KCON:snowy,KPWM:snowy}),w=at(d,1974);
  assert.deepEqual([w.source,w.whole,w.rank,w.total,w.lost],['greenland',false,undefined,4,6]);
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
{ // the main page
  const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.ok(page.includes('src="./snow/snow.js?v=1"'));assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./snow/snow.js?v=1'"));
  assert.ok(page.includes("['Snow by winter','snow/?station=KPSM'"));assert.ok(page.includes('if (!mSnow.some(Number.isFinite)) R.snowObs = null;'));
}
console.log('PASS: snow by winter.');

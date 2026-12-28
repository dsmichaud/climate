'use strict';
// The store of official daily records: one full download, then recent days only, and never losing a good copy.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Records,reading}=require('../nightly/records.cjs');
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'records-'));
let now=Date.parse('2026-12-28T08:30:00Z'),calls=[],down=false,quiet=[];
// A stand-in for ACIS. Each site has a first day and a function from date to its five readings.
const plain=date=>['50','30','0.10','T','0'];
const sites={KAAA:{uid:1,start:'2000-01-01',day:plain},USC00123456:{uid:2,start:'2010-01-01',day:plain},KNEW:{uid:3,start:'2026-12-01',day:plain}};
const reply=x=>({ok:true,json:async()=>x});
async function request(url,{body}){
  const call=url.split('/').pop(),q=JSON.parse(body);calls.push([call,q]);
  if(down)throw Error('offline');
  const meta=sid=>({name:sid,uid:sites[sid].uid,sids:[sid+' 5','999 1']});
  const days=(sid,a,b)=>{const out=[];for(let t=Date.parse(a);t<=Date.parse(b);t+=DAY)out.push([iso(t),...(iso(t)<sites[sid].start?['M','M','M','M','M']:sites[sid].day(iso(t)))]);return out};
  if(call==='StnData')return reply(sites[q.sid]?{meta:meta(q.sid),data:days(q.sid,sites[q.sid].start,q.edate)}:{error:'Unknown sId'});
  return reply({data:q.sids.filter(s=>sites[s]).map(sid=>({meta:meta(sid),data:days(sid,q.sdate,q.edate).map(r=>r.slice(1))}))});
}
const store=()=>new Records(dir,{request,now:()=>now,wait:async()=>{},log:(...a)=>quiet.push(a.join(' '))});
const log=console.log;
(async()=>{
  console.log=()=>{};
  const all=['KAAA','USC00123456','KNEW','KNOPE'];
  let r=await store().update([...all,'KAAA']);
  assert.deepEqual(r,{fresh:['KAAA','USC00123456','KNEW'],stale:[],missing:['KNOPE']});
  assert.deepEqual(calls.map(c=>c[0]),['StnData','StnData','StnData','StnData'],'an unknown ID is not retried');
  let a=store().read('KAAA');
  assert.equal(a.start,'2000-01-01');assert.equal(a.through,'2026-12-27');assert.equal(a.rows.length,(Date.parse('2026-12-27')-Date.parse('2000-01-01'))/DAY+1);
  assert.deepEqual(a.rows.at(-1),['2026-12-27','50','30','0.10','T','0']);assert.equal(store().read('KNOPE'),null);

  // The same night: nothing is asked for again, except the station still missing.
  calls=[];r=await store().update(all);assert.deepEqual(calls.map(c=>c[1].sid),['KNOPE']);assert.equal(r.fresh.length,3);

  // The next night: one request for the last 60 days. Corrections inside them are taken, a withdrawn value too.
  now+=DAY;calls=[];
  sites.KAAA.day=d=>d==='2026-12-20'?['61','30','0.10','T','0']:d==='2026-12-21'?['M','30','0.10','T','0']:d==='2001-01-01'?['99','30','0.10','T','0']:plain();
  await store().update(['KAAA','USC00123456']);
  assert.equal(calls.length,1);assert.equal(calls[0][0],'MultiStnData');assert.equal(calls[0][1].sdate,'2026-10-29');assert.equal(calls[0][1].edate,'2026-12-28');
  a=store().read('KAAA');const on=d=>a.rows.find(x=>x[0]===d)[1];
  assert.equal(a.through,'2026-12-28');assert.equal(on('2026-12-20'),'61');assert.equal(on('2026-12-21'),'M');assert.equal(on('2001-01-01'),'50');

  // The source is down for ten nights: the copy stays, and the next good night closes the gap.
  down=true;now+=DAY;r=await store().update(['KAAA']);assert.deepEqual(r,{fresh:[],stale:['KAAA'],missing:[]});assert.equal(store().read('KAAA').through,'2026-12-28');
  down=false;now+=9*DAY;calls=[];r=await store().update(['KAAA']);assert.deepEqual(r.fresh,['KAAA']);assert.equal(calls[0][0],'MultiStnData');
  a=store().read('KAAA');assert.equal(a.through,'2027-01-07');assert.equal(a.rows.length,new Set(a.rows.map(x=>x[0])).size);assert.ok(a.rows.every(x=>x[2]==='30'));

  // An empty reply does not wipe recent days.
  now+=DAY;const good=sites.KAAA.day;sites.KAAA.day=()=>['M','M','M','M','M'];
  r=await store().update(['KAAA']);assert.deepEqual(r.stale,['KAAA']);assert.equal(store().read('KAAA').through,'2027-01-07');sites.KAAA.day=good;

  // About a month on, the whole history is read again and picks up the older correction.
  now+=42*DAY;calls=[];await store().update(['KAAA']);assert.equal(calls[0][0],'StnData');assert.equal(store().read('KAAA').rows.find(x=>x[0]==='2001-01-01')[1],'99');
  // A monthly download that comes back cut short is refused, and recent days still arrive.
  now+=42*DAY;calls=[];sites.KAAA.start='2020-01-01';r=await store().update(['KAAA']);
  assert.deepEqual(calls.map(c=>c[0]),['StnData','MultiStnData']);assert.deepEqual(r.fresh,['KAAA']);assert.equal(store().read('KAAA').start,'2000-01-01');sites.KAAA.start='2000-01-01';
  // ACIS ties the ID to another site: the history is read again whole.
  now+=DAY;await store().update(['KAAA']);now+=DAY;sites.KAAA.uid=9;calls=[];r=await store().update(['KAAA']);
  assert.deepEqual(calls.map(c=>c[0]),['MultiStnData','StnData']);assert.deepEqual(r.fresh,['KAAA']);

  // A damaged file is downloaded again. IDs cannot reach outside the folder.
  fs.writeFileSync(path.join(dir,'KAAA.json.gz'),'x');r=await store().update(['KAAA']);assert.deepEqual(r.fresh,['KAAA']);
  assert.throws(()=>store().read('../x'));
  assert.deepEqual(['T','0.10','-5','M','S','1.30A',''].map(reading),[0,.1,-5,null,null,null,null]);
  assert.ok(!fs.readdirSync(dir).some(f=>f.endsWith('.tmp')));
  console.log=log;fs.rmSync(dir,{recursive:true});
  console.log('PASS: daily records download once, follow corrections and survive a source that is down.');
})().catch(e=>{console.log=log;console.error(e);process.exitCode=1});

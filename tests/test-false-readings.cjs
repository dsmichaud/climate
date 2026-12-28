// Readings found false against NOAA records, and Alaska's pressure limits. Run: node tests/test-false-readings.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const body=s=>s.slice(s.indexOf('  function qcGrid(g) {'),s.indexOf('    const robust = (arr) =>'));
assert.equal(body(read('index.html')),body(read('hourly.cjs')),'the page and the nightly build use the same list');
const page=read('index.html'),nightly=read('hourly.cjs');
const cuts={page:page.slice(page.indexOf('  function qcGrid(g) {'),page.indexOf('  const tick = () =>')),
  nightly:nightly.slice(nightly.indexOf('  function qcGrid(g) {'),nightly.indexOf("const fs=require('node:fs')"))};
assert.match(page,/g\.icao=icao;/);assert.match(nightly,/g\.icao=id;/);
for(const [name,src] of Object.entries(cuts)){
  // one day either side of the date, readings given as {field:{hour:value}}
  const run=(icao,date,readings)=>{
    const t=Date.parse(date),nDays=3,nH=72,days=[-1,0,1].map(i=>new Date(t+i*864e5)),y=days[1].getUTCFullYear();
    const g={icao,polar:icao==='NZSP',y0:y,y1:y,nDays,nH,dayY:days.map(d=>d.getUTCFullYear()),dayM:days.map(d=>d.getUTCMonth()),dayD:days.map(d=>d.getUTCDate()),wxs:Array(nH).fill('')};
    for(const k of ['T','Td','W','G','PK','SLP','A','V','P'])g[k]=new Float32Array(nH).fill(NaN);
    for(const [k,v] of Object.entries(readings))for(const [h,x] of Object.entries(v))g[k][24+ +h]=x;
    const flags=vm.runInNewContext(src+';qcGrid(g)',{g,Data:{dayIndex:()=>0},dayIndex:()=>0,isFinite,Math});
    return {g,flags,at:(k,h)=>g[k][24+h]};
  };
  const kt=1.150779;
  // Boston, KBOS 090554Z 01026G85KT ... PK WND 33085/0546: 00:54 local, binned to 1 AM.
  const wind={W:{0:26*kt,1:26*kt,2:21*kt},G:{0:42*kt,1:85*kt,2:37*kt},PK:{0:44*kt,1:85*kt}};
  let r=run('KBOS','2013-02-09',wind);
  assert.ok(Number.isNaN(r.at('G',1))&&Number.isNaN(r.at('PK',1)),name);
  assert.ok(r.at('G',0)>48&&r.at('G',2)>42&&r.at('PK',0)>50&&r.at('W',1)>29,name+': the rest of the storm stays');
  assert.equal(r.flags.length,2);
  assert.ok(run('KPSM','2013-02-09',wind).at('G',1)>97,name+': only Boston');
  assert.ok(run('KBOS','2013-02-10',wind).at('G',1)>97,name+': only that day');
  // South Pole, 040000Z M87, in whichever local time the page uses. The nightly build holds U.S. stations only.
  if(name==='page')for(const h of [0,10,12]){r=run('NZSP','1992-08-04',{T:{[h]:-124.6,[h+6]:-90.4}});assert.ok(Number.isNaN(r.at('T',h)));assert.ok(r.at('T',h+6)<-90)}
  if(name==='page')assert.ok(run('NZSP','2015-07-03',{T:{16:-108.4}}).at('T',16)<-108,name+': confirmed cold stays');
  // Tok and Coldfoot: every sea-level pressure goes, the altimeter setting stays.
  for(const [id,v] of [['PFTO',947.7],['PFTO',1052.4],['PACX',1059.1]]){
    r=run(id,'2026-12-27',{SLP:{10:v,11:v},A:{10:29.39}});assert.ok(Number.isNaN(r.at('SLP',10)));assert.ok(r.at('A',10)>29);
    assert.equal(r.flags.length,1,'one line for the whole record')}
  assert.ok(run('PAOR','2026-12-27',{SLP:{10:1004.2}}).at('SLP',10)>1004,name+': Northway next door stays');
  // Alaska's true records stay; the same values are errors in the other archives.
  const kept=(id,date,v)=>!Number.isNaN(run(id,date,{SLP:{8:v,9:v,10:v}}).at('SLP',9));
  assert.ok(kept('PASY','2020-12-31',924.8)&&kept('PAOR','1989-01-31',1078.4),name);
  assert.ok(!kept('PASY','2020-12-31',915)&&!kept('PAOR','1989-01-31',1090),name);
  assert.ok(!kept('KALB','2025-11-19',923.5)&&!kept('KPSM','2017-03-14',1079.5),name);
}
console.log('PASS: false readings at Boston, the South Pole, Tok and Coldfoot, and Alaska pressure limits.');

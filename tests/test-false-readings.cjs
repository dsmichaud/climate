// Readings found false against NOAA records, and Alaska's pressure limits. Run: node tests/test-false-readings.cjs
'use strict';
const assert=require('node:assert/strict'),{qcGrid}=require('../quality.js');
{
  // one day either side of the date, readings given as {field:{hour:value}}
  const run=(icao,date,readings)=>{
    const t=Date.parse(date),nDays=3,nH=72,days=[-1,0,1].map(i=>new Date(t+i*864e5)),y=days[1].getUTCFullYear();
    const g={icao,polar:icao==='NZSP',t0:t/864e5-1,y0:y,y1:y,nDays,nH,dayY:days.map(d=>d.getUTCFullYear()),dayM:days.map(d=>d.getUTCMonth()),dayD:days.map(d=>d.getUTCDate()),wxs:Array(nH).fill('')};
    for(const k of ['T','Td','W','G','PK','SLP','A','V','P'])g[k]=new Float32Array(nH).fill(NaN);
    for(const [k,v] of Object.entries(readings))for(const [h,x] of Object.entries(v))g[k][24+ +h]=x;
    const flags=qcGrid(g);
    return {g,flags,at:(k,h)=>g[k][24+h]};
  };
  const kt=1.150779;
  // Boston, KBOS 090554Z 01026G85KT ... PK WND 33085/0546: 00:54 local, binned to 1 AM.
  const wind={W:{0:26*kt,1:26*kt,2:21*kt},G:{0:42*kt,1:85*kt,2:37*kt},PK:{0:44*kt,1:85*kt}};
  let r=run('KBOS','2013-02-09',wind);
  assert.ok(Number.isNaN(r.at('G',1))&&Number.isNaN(r.at('PK',1)));
  assert.ok(r.at('G',0)>48&&r.at('G',2)>42&&r.at('PK',0)>50&&r.at('W',1)>29,'the rest of the storm stays');
  assert.equal(r.flags.length,2);
  assert.ok(run('KPSM','2013-02-09',wind).at('G',1)>97,'only Boston');
  assert.ok(run('KBOS','2013-02-10',wind).at('G',1)>97,'only that day');
  // South Pole, 040000Z M87, in whichever local time the page uses.
  for(const h of [0,10,12]){r=run('NZSP','1992-08-04',{T:{[h]:-124.6,[h+6]:-90.4}});assert.ok(Number.isNaN(r.at('T',h)));assert.ok(r.at('T',h+6)<-90)}
  assert.ok(run('NZSP','2015-07-03',{T:{16:-108.4}}).at('T',16)<-108,'confirmed cold stays');
  // Tok and Coldfoot: every sea-level pressure goes, the altimeter setting stays.
  for(const [id,v] of [['PFTO',947.7],['PFTO',1052.4],['PACX',1059.1]]){
    r=run(id,'2026-12-27',{SLP:{10:v,11:v},A:{10:29.39}});assert.ok(Number.isNaN(r.at('SLP',10)));assert.ok(r.at('A',10)>29);
    assert.equal(r.flags.length,1,'one line for the whole record')}
  assert.ok(run('PAOR','2026-12-27',{SLP:{10:1004.2}}).at('SLP',10)>1004,'Northway next door stays');
  // Alaska's true records stay; the same values are errors in the other archives.
  const kept=(id,date,v)=>!Number.isNaN(run(id,date,{SLP:{8:v,9:v,10:v}}).at('SLP',9));
  assert.ok(kept('PASY','2020-12-31',924.8)&&kept('PAOR','1989-01-31',1078.4));
  assert.ok(!kept('PASY','2020-12-31',915)&&!kept('PAOR','1989-01-31',1090));
  assert.ok(!kept('KALB','2025-11-19',923.5)&&!kept('KPSM','2017-03-14',1079.5));
}
console.log('PASS: false readings at Boston, the South Pole, Tok and Coldfoot, and Alaska pressure limits.');

// Readings found false against NOAA records, and Alaska's pressure limits. Run: node tests/test-false-readings.cjs
'use strict';
const assert=require('node:assert/strict'),{qcGrid,createGrid,finalize,dayIndex,falseRain,falseTemperature,falsePressure}=require('../quality.js');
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
{ // Alaska stations that send a false sea-level pressure: only what disagrees with the altimeter goes, so a repair shows by itself
  const at=(id,date,slp,alt)=>{
    const g=createGrid(+date.slice(0,4),+date.slice(0,4),0,id),h=dayIndex(g,+date.slice(0,4),+date.slice(5,7)-1,+date.slice(8))*24+9;
    for(let k=h-1;k<h+2;k++){g.T[k]=10;g.SLP[k]=slp;g.A[k]=alt}
    finalize(g);qcGrid(g);return !Number.isNaN(g.SLP[h])&&!Number.isNaN(g.A[h]);
  };
  for(const [id,slp,alt] of [['PACE',968.3,29.04],['PAMH',1000,29.97],['PAGX',1034.2,29.89],['PAGX',944.4,30.09],['PANV',990.9,28.95],['PANU',976,29.08],['PAAV',987.1,28.87]])
    assert.ok(!at(id,'2026-12-20',slp,alt),id);
  assert.ok(at('PACE','2026-12-20',984,29.04),'a repaired sensor shows');assert.ok(!at('PACE','2026-12-20',984,NaN),'nothing to check it by');
  assert.ok(at('PAMH','2024-01-10',1016,29.95),'right from October 2019 to October 2025');assert.ok(!at('PAMH','2017-01-10',1016,29.95));
  assert.ok(falsePressure('PACE')&&falsePressure('PFTO')&&!falsePressure('KBOS')&&!falsePressure('KSFM')&&!falsePressure('PAOR'));
  const {screen}=require('../regional-extremes.js'),t=Date.parse('2026-12-20T18:00Z'),row=slp=>[{at:t,temp:10,slp}];
  const stations=['PACE','PFYU'].map((id,i)=>({id,lat:65.5+i,lon:-145})),out=screen(stations,new Map([['PACE',row(968)],['PFYU',row(985)]]));
  assert.ok(Number.isNaN(out.rows.get('PACE')[0].slp)&&out.rows.get('PACE')[0].temp===10&&out.rows.get('PFYU')[0].slp===985,'leaderboards');
}
{ // Sanford's gauge
  const rain=(date,p)=>{const y=+date.slice(0,4),g=createGrid(y,y,0,'KSFM'),h=dayIndex(g,y,+date.slice(5,7)-1,+date.slice(8))*24+9;g.T.fill(50,h-3,h+3);g.P[h]=p;g.P[h-1]=.02;g.wxs[h]='RA';finalize(g);qcGrid(g);return g.P[h]};
  for(const [d,p] of [['2002-04-28',1],['2004-11-24',4],['2017-04-01',4.1],['2003-03-27',3.79],['2005-10-05',1],['2019-04-15',0],['2000-12-17',0]])assert.ok(Number.isNaN(rain(d,p)),d);
  for(const [d,p] of [['2002-09-16',.43],['2005-10-05',.2],['2017-04-26',.1],['2021-07-09',1]])assert.ok(Math.abs(rain(d,p)-p)<1e-6,d);
  assert.ok(falseRain('KSFM','2019-04-15')&&!falseRain('KSFM','2019-10-15')&&!falseRain('KPSM','2019-04-15'));
}
{ // Dover and Lebanon: the thermometer goes, with the day's high and low from every source. Dew point, rain and the days beside it stay.
  const near=['2012-01-18','2012-01-19','2012-01-22','2012-01-23'],y=2012,g=createGrid(y,y,0,'KDAW'),at=d=>dayIndex(g,y,0,+d.slice(8));
  for(const d of near)for(let h=0;h<24;h++){g.T[at(d)*24+h]=30;g.Td[at(d)*24+h]=10;g.P[at(d)*24+h]=.01}
  g.officialDaily=new Map(near.map(d=>[d,{tmax:47,tmin:6,prcp:.05}]));g.directDaily=Object.fromEntries(near.map(d=>[d,[47,6]]));g.iemDaily={tmax:new Float64Array(g.nDays).fill(47),tmin:new Float64Array(g.nDays).fill(6),snow:[],depth:[],precip:[]};
  finalize(g);const flags=qcGrid(g);
  for(const d of near){const bad=d==='2012-01-19'||d==='2012-01-22',row=g.officialDaily.get(d),i=at(d);
    assert.deepEqual([g.T[i*24+12],row.tmax,row.tmin,g.iemDaily.tmax[i],g.iemDaily.tmin[i]].map(Number.isNaN),Array(5).fill(bad),d);
    assert.equal(!g.directDaily[d],bad);assert.equal(row.prcp,.05);assert.ok(g.Td[i*24+12]===10&&g.P[i*24+12]>0)}
  assert.equal(flags.filter(f=>f.v==='temperature').length,1,'one line for the stretch');
  for(const [d,bad] of [['2011-01-25',0],['2011-01-28',1],['2011-02-04',1],['2011-02-05',0],['2026-02-13',1],['2026-02-28',0]])assert.equal(falseTemperature('KLEB',d),!!bad,d);
  for(const [d,bad] of [['1999-08-01',0],['1999-08-02',1],['1999-09-13',1],['1999-09-14',0],['1999-09-19',0]])assert.equal(falseTemperature('KSFM',d),!!bad,d);
  assert.ok(!falseRain('KSFM','1999-08-10'));
  assert.ok(!falseTemperature('KBOS','2013-02-09')&&!falseTemperature('KSFM','2001-01-01'),'one false reading is not a false day');
  const F=require('../false-days.cjs');
  assert.deepEqual(F.blankRows('KDAW',[['2012-01-18','43','19','T','0'],['2012-01-19','47','6','0.05','0']]),[['2012-01-18','43','19','T','0'],['2012-01-19','M','M','0.05','0']]);
  assert.equal(F.blankCsv('KDAW','station,day,max_temp_f,min_temp_f,precip_in\nDAW,2012-01-19,47,6,0.05\nDAW,2012-01-23,47,28,0\n','day',['max_temp_f','min_temp_f'],'None'),'station,day,max_temp_f,min_temp_f,precip_in\nDAW,2012-01-19,None,None,0.05\nDAW,2012-01-23,47,28,0\n');
  assert.deepEqual(F.blankReports('KDAW',{'2012-01-19':[47,6],'2012-01-23':[47,28]}),{'2012-01-23':[47,28]});
}
console.log('PASS: false readings at Boston, the South Pole, Alaska and Sanford, and Alaska pressure limits.');
{ // Worcester: hourly readings only. NOAA's daily values for the same days are right and stay.
  const at=(f,date,hour,v,around,step=0)=>{const y=+date.slice(0,4),g=createGrid(y,y,0,'KORH'),h=dayIndex(g,y,+date.slice(5,7)-1,+date.slice(8))*24+hour;
    for(let k=h-6;k<=h+6;k++){if(f!=='T')g.T[k]=60;g[f][k]=around+step*(k-h)}g[f][h]=v;
    g.officialDaily=new Map([[date,{tmax:50,tmin:37,prcp:.05}]]);finalize(g);qcGrid(g);assert.equal(g.officialDaily.get(date).tmax,50);return !Number.isNaN(g[f][h])};
  assert.ok(!at('T','1974-12-17',2,10,34)&&at('T','1974-12-17',12,34,34),'nights from another station go, days stay');
  assert.ok(!at('T','1974-12-17',23,34,34)&&at('T','1975-03-10',2,34,34),'the hours run past midnight');
  assert.ok(!at('T','1973-07-24',15,40,80)&&at('T','1973-07-24',15,72,80),'a lone jump goes');assert.ok(at('T','1973-02-10',12,30,30,-4),'a steady fall is weather');
  assert.ok(!at('SLP','1975-08-10',2,994,1015)&&at('SLP','1975-08-10',12,1015,1015));
  assert.ok(!at('T','1984-11-19',12,54,54)&&at('T','1984-12-28',12,31,31));
  assert.ok(!at('W','1990-10-29',2,46,12)&&at('W','1990-10-29',12,20,18));
  assert.ok(!at('G','1997-08-01',6,147.3,15));assert.ok(!at('PK','2008-02-27',5,133.5,130));
  assert.ok(!falseTemperature('KORH','1984-11-19')&&falseRain('KORH','2021-01-27'));
  const F=require('../false-days.cjs'),fs=require('node:fs'),path=require('node:path'),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'false-'));
  fs.mkdirSync(path.join(dir,'KORH'));const f=n=>path.join(dir,'KORH',n);
  fs.writeFileSync(f('daily.csv'),'station,day,max_temp_f,min_temp_f,precip_in\nORH,2021-01-25,33,15,0.0\nORH,2021-01-26,31,19,1.5\nORH,2021-01-28,28,11,1.23\n');
  fs.writeFileSync(f('ghcnd.csv'),'date,tmax,tmin,prcp\n2021-01-26,31.0,19.0,\n2021-01-28,28.0,11.0,0.00\n');F.run(dir,()=>{});
  assert.equal(fs.readFileSync(f('daily.csv'),'utf8'),'station,day,max_temp_f,min_temp_f,precip_in\nORH,2021-01-25,33,15,0.0\nORH,2021-01-26,31,19,None\nORH,2021-01-28,28,11,None\n','rain goes unless NOAA has the same');
  fs.rmSync(dir,{recursive:true});
}

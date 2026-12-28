// Highs and lows that every nearby official station rules out. Run: node tests/test-temperature-screen.cjs
'use strict';
const assert=require('node:assert/strict');
const {badDays,screen}=require('../temperature-screen.cjs'),{blankRain}=require('../rain-screen.cjs'),{replaceSampled}=require('../record-index.cjs'),{number}=require('../climate-check.js');
const day=(d,v)=>new Map([[d,v]]),near=[day('1973-07-22',60),day('1973-07-23',58)];
assert.deepEqual([...badDays(day('1973-07-22',0),near)],['1973-07-22']);
assert.deepEqual([...badDays(day('1973-07-22',39),near)],[]);                          // 19 below the coldest neighbor
assert.deepEqual([...badDays(day('1973-07-22',0),near.slice(1))],[]);                 // one neighbor is not enough
assert.deepEqual([...badDays(day('2003-09-20',120.2),[day('2003-09-20',80),day('2003-09-21',83)])],['2003-09-20']);
const at=(lat,lon)=>({lat,lon}),row=(d,hi,lo)=>[d,String(hi),String(lo),'0','0'];
const official=(id,lat,lon)=>({id,meta:at(lat,lon),temp:{hi:'area',lo:'area'},rows:{area:[row('1974-08-08',85,60),row('1974-08-09',84,58)]}});
const own={id:'KMHT',meta:at(42.93,-71.44),temp:{hi:'iem',lo:'iem'},rows:{iem:[row('1974-08-08',0,0),row('1974-08-09',84,57)]}};
const far={id:'KFAR',meta:at(35,-90),temp:{hi:'iem',lo:'iem'},rows:{iem:[row('1974-08-08',0,0)]}};
const out=screen([own,far,official('KCON',43.2,-71.5),official('KBOS',42.36,-71)],number,()=>{});
assert.deepEqual([...out.keys()],['KMHT']);
assert.deepEqual(own.rows.iem,[['1974-08-08','None','None','0','0'],row('1974-08-09',84,57)]);
// The same single reading as high and low goes from both, even where only the high is out of line.
const lone={id:'KBVY',meta:at(42.58,-70.92),temp:{hi:'iem',lo:'iem'},rows:{iem:[row('1974-08-08',45,45)]}};
assert.deepEqual(Object.values(screen([lone,official('KCON',43.2,-71.5),official('KBOS',42.36,-71)],number,()=>{}).get('KBVY')).map(x=>x.size),[1,1]);
const text='station,day,max_temp_f,min_temp_f,precip_in\nMHT,1974-08-08,0.0,0.0,0.1\n';
assert.equal(blankRain(text,new Set(['1974-08-08']),'min_temp_f'),'station,day,max_temp_f,min_temp_f,precip_in\nMHT,1974-08-08,0.0,None,0.1\n');
// NOAA values picked from hourly readings give way to the airport's own summary.
const csv='date,tmax,tmin,prcp,snow,snwd,tmax_origin,tmin_origin\n2025-12-13,30.9,17.6,,,,,\n2025-12-14,28.0,24.1,,,,H,H\n2025-12-15,21.0,10.9,,,,,H\n',ghcn=[['2025-12-13','30.9','17.6','',''],['2025-12-14','28.0','24.1','',''],['2025-12-15','21.0','10.9','','']];
assert.equal(replaceSampled(ghcn,csv,[['2025-12-14','30','14','0','0']]),3);
assert.deepEqual(ghcn.map(r=>r.slice(1,3)),[['30.9','17.6'],['30','14'],['21.0','']]);
console.log('temperature screen ok');

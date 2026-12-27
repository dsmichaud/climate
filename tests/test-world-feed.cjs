const assert=require('node:assert/strict');
const {addSynop}=require('../national-extremes.js'),{rank,localTime}=require('../regional-extremes.js');
const now=Date.parse('2026-12-27T01:00:00Z'), t=now/1000;
const airport={id:'KMWN',lat:44.27,lon:-71.3};
const feed={stations:{
 '00001':[['Mountain','US',44.27,-71.3,1917,'America/New_York','KMWN',null,'NH'],[[t,22],[t-3600,15]]],
 '00002':[['Polar','AQ',-90,0,2800,'Antarctica/McMurdo'],[[t-25201,-99],[t-21600,-94],[t+3600,100]]]
}};
for(const hours of [3,24]){
 const d={stations:[airport],rows:new Map([['KMWN',[{at:now,temp:23}]]])};
 addSynop(d,feed,'world',now,hours,true);
 const r=rank(d.stations,d.rows,{now,hours:hours===3?7:24,latest:hours===3});
 assert.equal(r.reporting,2);assert.equal(r.count,hours===3?2:4);
 assert.equal(r.leaders[1].top[0].value,hours===3?-94:-99);
}
assert.match(localTime(now,'America/New_York'),/Dec 26/);
assert.match(localTime(now,'Asia/Tokyo'),/Dec 27/);
assert.match(localTime(now,'bad'),/UTC/);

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
const sites=['A','B','C','D'].map((id,i)=>({id,lat:65+i*.1,lon:-150}));
const raw=new Map(sites.map((s,i)=>[s.id,[{at:now,slp:i?1000+i:1095,temp:-16}]]));
const filtered=rank(sites,raw,{now,qc:true});
assert.equal(filtered.flagged,1);
assert.equal(filtered.leaders[4].top[0].value,1003);
assert.equal(raw.get('A')[0].slp,1095);
assert.equal(filtered.leaders[0].n,4);
assert.equal(rank(sites,raw,{now,qc:false}).leaders[4].top[0].value,1095);
assert.equal(rank(sites.slice(0,2),raw,{now,qc:true}).flagged,0);
require('../live-stations.js');
const {rawF}=global.StationLive;
assert.equal(rawF('NZSP 261200Z 05010KT M75/M80 A2830'),-103);
assert.equal(rawF('NZSP 261200Z M75/M80 RMK T17501800',1),-112);
assert.ok(Number.isNaN(rawF('NZSP 261200Z M75/M80 M50/M60')));
assert.ok(Number.isNaN(rawF('NZSP 261200Z M7X/M80')));
assert.equal(global.StationLive.decode('station,valid,tmpf,dwpf,metar\nNZSP,2026-12-26 12:00,M,M,NZSP M75/M80')[0].temp,-103);
const html=require('fs').readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const daily=new Function('C',html.slice(html.indexOf('  function daily(g, solarTable)'),html.indexOf('  /* ---------- sun & moon'))+'; return daily')({nanArr:n=>Array(n).fill(NaN)});
const grid={nDays:1,nH:24,polar:true};
for(const k of ['T','Td','W','G','FL','HI','WC','UTs','C','P'])grid[k]=Array(24).fill(NaN);
for(const h of [1,7,13,19])grid.T[h]=-110+h;
assert.equal(daily(grid).Tmin[0],-109);
grid.polar=false;assert.ok(Number.isNaN(daily(grid).Tmin[0]));
grid.polar=true;grid.T[19]=NaN;assert.ok(Number.isNaN(daily(grid).Tmin[0]));
const cards=html.slice(html.indexOf('  function renderForecastCards'),html.indexOf('  /* ======================= Storms (event catalog)'));
const output={};
const render=require('node:vm').runInNewContext(cards+';renderForecastCards',{C:{doyOf:()=>0,NDOY:366,MONTHS:['January'],fT:String},esc:String,C3:{ordinalPct:String},M_:()=>({id:'NZSP'}),A2:{records:()=>({daily:{hi:[{v:45,d:0}],lo:[{v:-25,d:0}]}})},UI:{mount:()=>{}},LiveBridge:{pop:Math.round},table:(h,r)=>JSON.stringify(r),dailyPct:()=>30});
render({grid:{nDays:1,dayDoy:[0],dayY:[2020],y0:2020,y1:2026},daily:{Tmax:[45],Tmin:[-25]},temp:{hi:{mean:[34]},lo:{mean:[22]}}},output,new Map([['2026-01-01',{y:2026,m:0,d:1,text:'Snow',fHi:30,fLo:20,pop:40}]]),'',()=>{},true);
assert.match(output.innerHTML,/forecast-tv-cards/);
assert.match(output.innerHTML,/45 \(2020\)/);

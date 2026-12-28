'use strict';
// WMO station pages: NOAA's reports rewritten in the layout the station pages read.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const W=require('../wmo-history.js'),Q=require('../quality.js');
const close=(a,b,e=.02)=>assert.ok(Math.abs(a-b)<=e,a+' is not '+b);
{ // the station list is well formed and holds stations from the leaderboard
  const raw=JSON.parse(fs.readFileSync(path.join(root,'wmo','stations.json'),'utf8')),year=new Date().getFullYear();
  W.use(raw);
  assert.ok(Object.keys(raw).length>4000);
  for(const s of W.all()){
    assert.ok(W.isCode(s.id)&&s.name&&/^[A-Z]{2}$/.test(s.country)&&Math.abs(s.lat)<=90&&Math.abs(s.lon)<=180,s.id);
    assert.ok(s.y0>1700&&s.y0<=year&&(s.isdEnd||s.hourly),s.id);
  }
  assert.equal(W.get('24266').ghcn,'RSM00024266');assert.equal(W.get('00000'),null);
  assert.ok(!W.isCode('KPSM')&&!W.isCode('1234')&&W.isCode('01001'));
}
const isd=['"STATION","DATE","REPORT_TYPE","WND","VIS","TMP","DEW","SLP","AA1","MW1","GF1","OC1","MA1"',
  '"24266099999","2024-01-14T15:00:00","FM-12","290,1,N,0030,1","020000,1,9,9","-0481,1","-0512,1","10309,1","12,0010,9,1","71,1","08,99,1,00,1,99,9","0110,1","99999,9,10120,1"',
  '"24266099999","2024-01-14T18:00:00","FM-12","999,9,C,0000,1","999999,9,9,9","+9999,9","+9999,9","99999,9","01,0025,9,1",,"00,99,1",,',
  '"24266099999","2024-01-14T21:00:00","FM-12","290,1,N,0030,3","020000,1,9,9","-0999,3","-0512,1","10309,1",,,,,',
  '"24266099999","2024-01-14T23:59:00","SOD  ","290,1,N,0030,1",,"-0100,1",,,,,,,'].join('\n');
{ // values, units, missing codes, quality flags and daily summary rows
  const r=W.decodeIsd(isd,137);
  assert.equal(r.length,3);
  close(r[0].temp,-54.58);close(r[0].slp,1030.9);close(r[0].kt,5.83);close(r[0].gust,21.38);close(r[0].vis,12.43);
  assert.deepEqual([r[0].dir,r[0].sky,r[0].wx],[290,'OVC','-SN']);
  assert.ok(Number.isNaN(r[0].rain),'a 12-hour total is not an hourly one');
  close(r[0].alt,W.altimeter(1012,137));
  assert.ok(Number.isNaN(r[1].temp)&&Number.isNaN(r[1].slp)&&Number.isNaN(r[1].vis));
  assert.deepEqual([r[1].kt,r[1].sky],[0,'CLR']);close(r[1].rain,.098,.001);
  assert.ok(Number.isNaN(r[2].temp)&&Number.isNaN(r[2].kt),'readings NOAA marks wrong are dropped');
  close(W.altimeter(1000,0),29.52);assert.ok(Number.isNaN(W.altimeter(1000,NaN)));
  assert.throws(()=>W.decodeIsd('oops\nno'),/unexpected answer/);assert.deepEqual(W.decodeIsd(''),[]);
}
{ // GHCNh and the live feed give the same kind of row
  const [g]=W.decodeGhcnh([{DATE:'2026-12-23T18:00:00',temperature:-25.5,temperature_Report_Type:'FM12',dew_point_temperature:-28.1,dew_point_temperature_Quality_Code:'3',sea_level_pressure:null,station_level_pressure:784.2,
    wind_direction:'999',wind_speed:0,pres_wx_MW1:'NONE:71',sky_condition:'02;;02',REM:'SYN08044284 418//'}],2126);
  close(g.temp,-13.9);assert.ok(Number.isNaN(g.dew)&&Number.isNaN(g.slp)&&Number.isNaN(g.dir));
  assert.deepEqual([g.kt,g.sky,g.wx,g.raw],[0,'FEW','-SN','44284 418//']);
  const [f]=W.decodeFeed([[1798383600,69.1,null,1021.1,9.2]]);
  assert.equal(f.at,1798383600000);close(f.kt,7.99);assert.ok(Number.isNaN(f.dew));
}
{ // the shared parser reads the result, in local time across the date line of a day
  const csv=W.toCsv('24266',W.decodeIsd(isd,137),'x',()=>10*3600000);
  assert.match(csv,/\n24266,2024-01-15 01:00,-54\.58,/);
  const g=Q.createGrid(2024,2024,0,'24266');Q.ingestIEM(g,csv);
  close(g.T[14*24+1],-54.58);assert.equal(g.D[14*24+1],290);close(g.SLP[14*24+1],1030.9);
  assert.match(W.toCsv('1',[{...W.decodeFeed([[0,1]])[0],raw:'a,b'}],'x',()=>0,true),/,a b$/);
}
{ // the gap since August 2025 is named, and stays named as saved reports build up; too few reports a day is not a climate record
  const make=y0=>{const t0=Date.UTC(y0,0,1)/864e5,nDays=Date.UTC(2027,0,1)/864e5-t0;
    const g={nDays,y0,t0,T:new Float64Array(nDays*24).fill(NaN),routinePresent:new Uint8Array(nDays*24)};
    return {g,put(a,b,hs=[0,6,12,18]){for(let d=Date.parse(a)/864e5-t0;d<=Date.parse(b)/864e5-t0;d++)hs.forEach(h=>{g.T[d*24+h]=50;g.routinePresent[d*24+h]=1})}}};
  const named=g=>{const x=W.gap(g);return x&&[x.from,x.to].map(d=>new Date((g.t0+d)*864e5).toISOString().slice(0,10))};
  const {g,put}=make(2025);
  put('2025-03-01','2025-08-24');assert.equal(named(g),null,'reports have not resumed');
  put('2026-12-28','2026-12-28');assert.deepEqual(named(g),['2025-08-25','2026-12-27']);assert.equal(W.enough(g),false);
  put('2026-10-01','2026-12-27');assert.deepEqual(named(g),['2025-08-25','2026-09-30']);
  put('2025-08-25','2026-09-30');assert.equal(named(g),null,'a gap before August 2025 is not this one');assert.equal(W.enough(g),true);
}
{ // saved reports: one file a month, none before saving began
  assert.deepEqual(W.savedMonths(Date.UTC(2024,0,1),Date.UTC(2025,0,1)),[]);
  if(Date.now()>=Date.UTC(2026,11,1))assert.equal(W.savedMonths(Date.UTC(2024,0,1),Date.now())[0],'2026-12');
}
for(const f of ['wmo-history.js','wmo/stations.json','wmo/parquet.js','wmo/LICENSE'])assert.ok(fs.readFileSync(path.join(root,'refresh.py'),'utf8').includes("'"+f+"'"),f+' is published');
console.log('PASS: WMO station list, NOAA and SYNOP reports, local time, gaps and thin records.');

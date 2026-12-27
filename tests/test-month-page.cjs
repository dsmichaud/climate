'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
{ // each measure is rated on its own
  const src=html.match(/ {2}const TOPICS = \{[\s\S]*?\n(?= {2}\/\*\*| {2}function )/)[0]+cut('  function confidence(R, page) {','  /* ======================= icing hours');
  const make=(cov,{sparse=[],cli=true}={})=>{const ctx={memo:(R,k,f)=>f(),mean:a=>{const v=a.filter(Number.isFinite);return v.length?v.reduce((x,y)=>x+y,0)/v.length:NaN},eras:()=>({sparse,human:false}),A2:{quality:()=>({})},C:{listJoin:a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]}};
    const R={climWindow:[1991,2020],period:[1991,2026],coverage:Array.from({length:30},(_,i)=>({year:1991+i,...cov})),grid:{cli,qc:[],_qcDone:true}};
    return p=>JSON.parse(JSON.stringify(vm.runInNewContext(src+';confidence(R,p)',{...ctx,R,p})))};
  let c=make({T:.98,P:.5,W:.97,C:.8});
  assert.deepEqual((({label,rest,text})=>({label,rest,text}))(c('y')),{label:'High',rest:['sky cover medium','precipitation low'],text:'High for temperature, sky cover medium, precipitation low'});
  assert.equal(c('m/7').label,'High');assert.equal(c('storms').label,'High');assert.deepEqual(c('storms').rest,['precipitation low']);
  assert(c('y').items.some(x=>x.k==='P'&&x.lvl===2),'the gap is still listed');
  assert.deepEqual((({text,rest})=>({text,rest}))(make({T:.98,P:.98,W:.98,C:.98})('y')),{text:'High',rest:[]});
  assert.equal(make({T:.5,P:.98,W:.98,C:.98})('y').label,'Low','weak temperatures still lead');
  assert.equal(make({T:.98,P:.98,W:.98,C:.98},{sparse:[1995]})('y').text,'Medium','a gap in every measure marks them all');
  assert.equal(make({T:.98,P:NaN,W:.98,C:.98})('y').parts.some(x=>x.k==='P'),false,'an unreported measure has no rating');
}
{ // the month page keeps every chart it had
  const month=cut('  function month(m) {','  /* ======================= history: year');
  for(const k of ['tempHiLo','tempHourly','clouds','precipProb','rain','snowfall','snow','daylight','sunTimes','moon','humidity','windSpeed','windDir','windRose','heatChance','coldChance','utciHourly','density','flight','scores','gdd','solar'])assert.equal(month.split("fig('m_"+k+"'").length,2,k);
  for(const id of ['ms-temp','ms-clouds','ms-precip','ms-sun','ms-humid','ms-wind','ms-heat','ms-utci','ms-more','ms-more2','ms-years'])assert(month.includes("'"+id+"'"),id+' links still work');
}
{ // one year by day: right cells, right days, leap day kept
  const src=cut('  function calScale(def, vals) {','  function calendarGrid(R')+cut('  function yearGrid(R, def, vals, y) {','  /* ---------- wind resource ---------- */\n  const ms');
  const g={dayY:[],dayM:[],dayD:[]};for(let t=Date.UTC(2023,0,1);t<Date.UTC(2025,0,1);t+=864e5){const d=new Date(t);g.dayY.push(d.getUTCFullYear());g.dayM.push(d.getUTCMonth());g.dayD.push(d.getUTCDate())}
  g.nDays=g.dayY.length;let opened;
  const vals=g.dayY.map((_,i)=>i%7-3);vals[365]=NaN;
  const out=vm.runInNewContext(src+";yearGrid({grid:g},{div:true,unit:'dT',label:'Departure'},vals,2024)",{g,vals,MUTED:'',seqColor:(k,x)=>'c'+x.toFixed(2),r1:v=>v,base:o=>o,tipBase:()=>({}),tip:{},Charts2:{},UI:{go:h=>opened=h,dayHash:d=>d},
    C:{MON:'JFMAMJJASOND'.split(''),cdT:v=>v},Data:{dayIndex:(q,y)=>y===2024?365:0},Analysis2:{ymd:(q,d)=>[q.dayY[d],q.dayM[d]+1,q.dayD[d]].join('-')}});
  assert.equal(out.table.rows.length,365,'366 days less the blank one');
  assert(out.table.rows.some(r=>r[0]==='2024-2-29'));
  out.onClick([28,1]);assert.equal(opened,365+59);
  opened=null;out.onClick([30,1]);assert.equal(opened,null,'February 31 opens nothing');
}
{ // a gauge stuck at zero is set aside for the year; a dry desert year and a working gauge are kept
  const src=cut('  function qcGrid(g) {','  const tick = () =>');
  const run=(rainDays,amount)=>{const nDays=730,nH=nDays*24,nan=()=>new Float32Array(nH).fill(NaN),days=Array.from({length:nDays},(_,d)=>new Date(Date.UTC(1999,0,1)+d*864e5));
    const g={y0:1999,y1:2000,nH,nDays,dayY:days.map(d=>d.getUTCFullYear()),dayM:days.map(d=>d.getUTCMonth()),dayD:days.map(d=>d.getUTCDate()),wxs:Array(nH).fill('')};
    for(const k of ['T','Td','W','G','PK','SLP','A','V'])g[k]=nan();g.P=new Float32Array(nH);
    for(let d=0;d<365;d++)if(d<rainDays){g.wxs[d*24+5]='-RA BR';g.P[d*24+5]=amount}
    for(let d=365;d<nDays;d++)if(d%3===0){g.wxs[d*24+5]='RA';g.P[d*24+5]=.2}
    const flags=vm.runInNewContext(src+';qcGrid(g)',{g,Data:{dayIndex:(q,y)=>y===1999?0:y===2000?365:731}});
    return {flags:flags.length,y1999:Number.isNaN(g.P[0]),y2000:Number.isNaN(g.P[365*24])}};
  assert.deepEqual(run(120,0),{flags:1,y1999:true,y2000:false},'dead gauge');
  assert.deepEqual(run(10,0),{flags:0,y1999:false,y2000:false},'dry desert year');
  assert.deepEqual(run(120,.1),{flags:0,y1999:false,y2000:false},'working gauge');
}
{ // NOAA names
  const {place,CITY}=require('../noaa-names.js'),is=(a,city,note)=>assert.deepEqual(place(...a),{city,note},a[1]);
  is(['KPSM','PORTSMOUTH PEASE · IEM','NH'],'Portsmouth','Pease');
  is(['USC00274234','HUDSON 1 SSE','NH'],'Hudson','1 mi SSE of town');
  is(['USC1','N CONWAY','NH'],'North Conway','');is(['USC2','MC COOK','NE'],'McCook','');
  is(['USC3','FT DODGE 5NNW','IA'],'Fort Dodge','5 mi NNW of town');
  is(['USR1','LOG CREEK OREGON','OR'],'Log Creek','');is(['USS1','Lynx Pass','CO'],'Lynx Pass','');
  is(['US1','(K9EFY)FLORA 0.3 S','IN'],'Flora','0.3 mi S of town');
  is(['USW00094728','NY CITY CNTRL PARK','NY'],'New York','NY City Central Park');
  is(['x','KING SALMON','AK'],'King Salmon','');
  assert(Object.keys(CITY).length>1100);
  for(const f of ['rankings/index.html','atlas/index.html'])assert.match(fs.readFileSync(path.join(root,f),'utf8'),/\.\.\/noaa-names\.js\?v=1/);
  assert.match(fs.readFileSync(path.join(root,'refresh.py'),'utf8'),/'noaa-names\.js'/,'the build ships it');
}
console.log('PASS: separate ratings, dead gauge years, month charts and links, one-year grid and NOAA names.');

// Run with Node 18+. Optional argument points to a local copy of the published data directory.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const assert=require('node:assert/strict'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'shell.js'),'utf8');
const ctx={iso:t=>new Date(t).toISOString().slice(0,10),local:()=>'2026-12-20'};
function section(start,end){
 const i=code.indexOf(start),j=code.indexOf(end,i);
 assert(i>=0&&j>i,'Missing application section '+start);
 return code.slice(i,j)
}
vm.runInNewContext(section('// Shared temperature','// End temperature screening')+
 section('const extremes=[','function four('),ctx);
const iem=rows=>ctx.dailySeries('station,day,max_temp_f,min_temp_f\n'+rows,'iem');
const con=iem('CON,2010-04-19,60.1,27\nCON,2010-04-20,68,-58\nCON,2010-04-21,72,30.9');
assert.deepEqual([...con.get('2010-04-20')],[68,null]);
assert.equal(con.raw.get('2010-04-20')[1],-58);
assert.equal(ctx.recordSet(con,'04-20')[3],null);
const ash=iem('ASH,2001-03-21,46.4,28.4\nASH,2001-03-22,111.2,35.6\nASH,2001-03-23,41,35.6');
assert.deepEqual([...ash.get('2001-03-22')],[null,35.6]);
assert.equal(ctx.recordSet(ash,'')[0].v,46.4);
const days=ctx.dailySeries(`date,tmax,tmin
1996-02-29,67,30
2000-02-29,67,31
2001-02-29,99,42
2002-05-01,50,
2002-05-02,80,60
2002-05-03,50,19
2003-07-01,77,45
2003-07-01,78,45
2004-01-01,20,27
2005-01-01,71,1
2006-01-01,140,35
2026-03-01,97,51`,'ghcn');
assert(!days.has('2001-02-29'));
assert.equal(days.get('2002-05-02')[1],60);
for(const date of ['2003-07-01','2004-01-01','2005-01-01'])assert.deepEqual([...days.get(date)],[null,null]);
assert.deepEqual([...days.get('2006-01-01')],[null,35]);
assert.equal(ctx.recordSet(days,'02-29')[0].ties,2);
assert.equal(ctx.recordSet(days,'02-29')[0].d,'1996-02-29');
assert.equal(ctx.recordSet(days,'')[0].v,80);
const reports=[64,null,-58,67].map((t,i)=>({time:'2010-04-20 '+(10+i)+':51',t}));
ctx.reportScreen(reports);
assert.equal(reports[2].t,null);
assert.equal(reports[2].rawT,-58);
assert.equal(ctx.hourlyIssue(20,null,70),'');
console.log('Temperature checks passed');
// Exercise the same calculations and routes as the browser without a network connection.
const ui={...ctx,pretty:x=>x,document:{addEventListener(){}},station:'KPSM',manifest:{last:2025,eventThrough:'2026-12-19'},tz:'America/New_York'};
vm.runInNewContext(section('function routes()', 'function go(')+
 section('const menusForTools=',"let pins=")+section('function isNative(', 'function blocked(')+
 section('function pct(', 'function wxType(')+section('const D=86400000','async function init()')+
 "this.day='2025-07-04';this.tools=routes();this.notes=methods;this.views=stageViews;this.metric=measure;this.quantile=quant;this.stations=northeast;",ui);
for(const [page,group] of Object.entries(ui.tools)){
 for(const key of Object.keys(group)){
  assert(ui.isNative(page,key),page+'/'+key);
  assert(key==='methods'||ui.notes[key],key+' calculation note');
 }
}
assert.equal(Object.keys(ui.views).length,22);
assert.equal(ui.stations.length,12);
assert.equal(ui.pct(0),'0%');
assert.equal(ui.pct(.46),'0.5%');
assert.equal(ui.pct(37.6),'38%');
assert.equal(ui.metric([78,null],'avg'),null);
assert.equal(ui.metric([78,46],'avg'),62);
assert.equal(ui.quantile([0,null,10],.9),9);
const base=ui.reference(new Map([['1990-07-04',[99,58]],['1991-07-04',[70,40]],['2020-07-04',[90,60]],['2026-07-04',[105,55]]]),'hi');
assert.deepEqual([...base('2025-07-04')],[80,72,88,70,99,2]);
assert.equal(ui.dayIndex('2024-03-01'),60);
assert.equal(ui.dayIndex('2025-03-01'),59);
console.log('Navigation, notes and chart statistics passed');
if(!process.argv[2])process.exit(0);
const stations=JSON.parse(code.match(/const stationFiles=(.*);/)[1]);
const read=(id,file,source)=>ctx.dailySeries(z.gunzipSync(fs.readFileSync(path.join(process.argv[2],id,file+'.csv.gz'))).toString(),source);
const result={};
for(const [id,s] of Object.entries(stations)){
 const a=read(id,'daily','iem'),b=s.ghcn?read(id,'ghcnd','ghcn'):null;
 function data(m){
  const ds=m.dates.filter(x=>x<'2026'&&m.get(x).every(Number.isFinite));
  const years=new Set(ds.map(x=>x.slice(0,4)));
  for(const [d,list] of m.flags)list.forEach((v,i)=>{if(v)assert.equal(m.get(d)[i],null)});
  return [ds[0],ds.at(-1),ds.length,years.size,m.flags.size]
 }
 result[id]={iem:data(a)};
 if(b)result[id].ghcn=data(b);
 if(['KCON','KPSM'].includes(id)){
  let n=0,delta=[0,0],near=[0,0];
  for(const [d,row] of a.raw){
   const peer=b.raw.get(d);if(d>='2026'||!peer?.every(Number.isFinite)||!row.every(Number.isFinite))continue;
   n++;
   row.forEach((x,i)=>{
    if(Math.abs(x-peer[i])>=5){
     delta[i]++;
     if([-1,1].some(k=>{let y=b.raw.get(ctx.iso(Date.parse(d)+k*86400000))?.[i];return Number.isFinite(y)&&Math.abs(x-y)<=1}))near[i]++
    }
   })
  }
  result[id].overlap={n,delta,near}
 }
 if(id==='KCON'){
  assert.equal(a.get('2010-04-20')[1],null);assert.equal(b.get('2010-04-20')[1],32);
  assert.equal(a.get('2010-04-20')[0],68)
 }
}
console.log(JSON.stringify(result,null,1))

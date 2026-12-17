const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {runInNewContext,Script}=require('node:vm');
const html=readFileSync('index.html','utf8');
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('src=')&&!m[1].includes('json'))new Script(m[2]);
const code=html.slice(html.indexOf('  const observedRecordCache'),html.indexOf('  /** Build climatology from the matching clock hour'));
const result=runInNewContext(code+';observedRecords');
const dayM=[1,1,1,1,1,1,1,0,0],dayD=[28,28,28,29,29,29,20,25,25],dayY=[2000,2004,2008,2000,2004,2008,2008,2000,2004];
const g={nDays:9,dayM,dayD,dayY,T:Array(216).fill(NaN)};
[66,63,65,50,50,52,71,72,49].forEach((v,i)=>{g.T[i*24]=v});
g.T[47]=69;
const labels=(...args)=>Array.from(result(g,...args),r=>[r.scope,r.sign,r.match].join(' '));
assert.deepEqual(labels('2000-02-28',0,'T',66),['hour high break']);
assert.deepEqual(labels('2008-02-29',0,'T',52),['hour high break','date high break']);
assert.deepEqual(labels('2004-02-29',0,'T',50),['hour low tie','date low tie','month low tie']);
assert.deepEqual(labels('2012-02-29',0,'T',NaN),[]);
assert.deepEqual(labels('2012-02-29',0,'Td',42),[]);
assert.deepEqual(labels('2012-02-29',0,'T',73),['hour high break','date high break','month high break','all-time high break']);
g.W=g.T.map(v=>Number.isFinite(v)?v-50:v);
g.G=g.W;g.SLP=g.T.map(v=>Number.isFinite(v)?950+v:v);g.V=g.T.map(v=>Number.isFinite(v)?v-50:v);
assert.deepEqual(labels('2012-02-29',0,'W',0),[]);
assert.deepEqual(labels('2012-02-29',0,'G',45),['hour high break','date high break','month high break','all-time high break']);
assert.deepEqual(labels('2012-02-29',0,'SLP',920),['hour low break','date low break','month low break','all-time low break']);
assert.deepEqual(labels('2012-02-29',0,'V',30),[]);
assert.deepEqual(labels('2012-02-29',0,'V',0),['hour low tie','date low tie','month low tie']);
console.log('PASS: inline syntax; observed record self-exclusion, ties, missing inputs, scope, leap day.');
const chartSrc=html.slice(html.indexOf('  function forecastHourlyContext('),html.indexOf('  /* ---------- climate odds'));
const fixture={ at:123, key:'2026-02-28', hour:8, label:'Feb 28', long:'Sat, Feb 28, 8:00 AM EST', extremes:[], observed:{value:52,td:46,source:'Archive'}, observationRecords:{T:[{match:'break',scope:'hour',sign:'high'},{match:'tie',scope:'date',sign:'high'}],Td:[{match:'break',scope:'hour',sign:'high'}]} };
const chart=runInNewContext(chartSrc+';forecastHourlyContext([fixture]);',{
 fixture,Pages3:runInNewContext(code+';({bestRecord,recordLabel})'),C:{cT:v=>v,fClock:n=>n+':00',tU:()=> '°F',fT:String},base:(x={})=>({legend:{},tooltip:{},...x}),tipBase:()=>({}),valAxis:x=>x,
 r1:x=>x,band:()=>[],line:(name,data,color,opt)=>({name,data,color,...opt}),tip:{head:String,row:(...a)=>a.join(' '),note:String},HI:'red',LO:'blue',RULE:'gray',MUTED:'gray',GRIDLINE:'gray'
});
assert.match(chart.option.tooltip.formatter([{axisValue:'123'}]),/T: Tied date high/);
assert.match(chart.option.tooltip.formatter([{axisValue:'123'}]),/Td: hour high/);
assert.match(chart.table.rows[0].at(-2),/Tied date high/);
assert.match(chart.option.xAxis[1].axisLabel.formatter('',0),/Feb 28\n8:00/);

assert.doesNotMatch(chart.option.tooltip.formatter([{axisValue:'123'}]),/T: hour high/);
const markers=Object.fromEntries(chart.option.series.filter(x=>/^Observed T[d]? (high|low) record$/.test(x.name)).map(x=>[x.name,[x.symbol,x.itemStyle.borderColor]]));
assert.deepEqual(markers,{'Observed T high record':['circle','red'],'Observed T low record':['circle','blue'],'Observed Td high record':['circle','#168446'],'Observed Td low record':['circle','#8d572e']});
const significant=runInNewContext(code+';({bestRecord,recordLabel,observationBadges})');
const all=['hour','date','month','all-time'].map(scope=>({scope,sign:'high',match:'tie'}));
assert.equal(significant.bestRecord(all).scope,'all-time');
assert.match(significant.observationBadges(all),/Tied archive-wide high record/);
assert.doesNotMatch(significant.observationBadges(all),/month high|date high|hour high/);

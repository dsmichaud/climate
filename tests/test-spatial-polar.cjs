const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const {screen,countryName}=require('../regional-extremes.js');
const now=Date.now(),H=3600000;
const sites=[0,1,2,3].map(i=>({id:String(i),lat:66,lon:-150+i*1.8,elevM:150}));
const near=sites.map((s,i)=>({...s,lat:37,lon:-77+i*.1}));
function compare(stations,target,peer,age=0){
 const raw=new Map(stations.map((s,i)=>[s.id,[i?{at:now-age,...peer}:{at:now,...target}]]));
 return screen(stations,raw).rows.get('0')[0];
}
for(const slp of [947.7,1059]){
 const r=compare(sites,{slp,wind:17},{slp:998},H);
 assert.ok(Number.isNaN(r.slp));assert.equal(r.wind,17);
 assert.equal(compare(sites,{slp},{slp:998},2*H).slp,slp);
}
const suspect=compare(near,{temp:-40,dew:-40,wind:6,chill:-55,slp:1010},{temp:45,dew:38,wind:10,slp:1012});
for(const k of ['temp','dew','chill'])assert.ok(Number.isNaN(suspect[k]));
assert.equal(suspect.slp,1010);
for(const [k,v,n] of [['gust',130,15],['wind',105,8],['precip',7,0],['visibility',95,10],['heat',165,98],['chill',-105,-15]]){
 assert.ok(Number.isNaN(compare(near,{[k]:v},{[k]:n})[k]),k);
}
assert.equal(compare(near,{gust:120,weather:'TSRA'},{gust:10}).gust,120);
assert.equal(countryName('GL'),'Greenland');assert.equal(countryName('GB'),'UK');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
for(const [,src] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(src);
const block=html.slice(html.indexOf('      const S = R.sun, all ='),html.indexOf("      html += fig('m_daylight'"));
for(const polar of ['up','down']){
 const result=vm.runInNewContext(block+';note',{m:0,mn:'January',R:{sun:{rows:[{m:0,polar}]}},prose:s=>s});
 assert.match(result,polar==='up'?/Continuous daylight/:/Polar night/);
}
const sunFn=html.slice(html.indexOf('  function secSun() {'),html.indexOf('  function secMoon() {'));
const stub={state:{R:{sun:{year:2026,monthly:[]}},meta:{}},C:{},em:x=>x,facts:(...x)=>x.filter(Boolean).join(' '),figure:k=>'['+k+']',monthTable:()=>''};
const polarSun=vm.runInNewContext(sunFn+';secSun().html',stub);
assert.match(polarSun,/Polar day/);assert.doesNotMatch(polarSun,/sunTimes/);

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),z=require('node:zlib');
const {date}=require('../history-ranks.js'),U=require('../unusual.js');
const base=date(1961,0,1),until='2026-12-27',n=date(2026,11,26)-base+1;
const fmt={t:(v,d)=>v.toFixed(d?1:0)+'°',diff:v=>v.toFixed(1)+'°',p:v=>v.toFixed(2)+' in',snow:v=>v+' in'};
// Years differ a little so ranks are not all ties: 2026 sits in the middle unless a test changes it.
const make=()=>{const hi=[],lo=[],p=[];for(let i=0;i<n;i++){const y=new Date((base+i)*864e5).getUTCFullYear(),o=y===2026?.15:((y*7)%13)/10;hi.push(50+o);lo.push(30+o);p.push(i%4?0:.2)}
  const f=data=>({base,data,years:66,name:'IEM TEST'});return {id:'TEST',version:1,until,fields:{hi:f(hi),lo:f(lo),p:f(p)}}};
const warm=(b,from,days,v)=>{for(let i=0;i<days;i++){b.fields.hi.data[from-base+i]+=v;b.fields.lo.data[from-base+i]+=v}};
{ // a quiet station still says something true
  const r=U.news(make());
  assert.equal(r[0].type,'days30');assert.equal(r[0].level,'ordinary');assert.equal(r.length,1);
  const t=U.newsText({...r[0],run:null},fmt);
  assert.equal(t.head,'Nothing unusual');assert.match(t.text,/^Averaged 40\.\d°, 0\.\d° (above|below) the 1991–2020 average\.$/);
}
{ // second-warmest 30 days, with the one warmer year named and the run counted
  const b=make();warm(b,date(2026,10,27),30,9);warm(b,date(2015,10,27),30,15);
  const [x]=U.news(b),t=U.newsText(x,fmt);
  assert.deepEqual([x.type,x.rank,x.n,x.run.days],['days30',2,66,30]);
  assert.equal(t.head,'2nd-warmest in 66 years, and 30 days in a row above normal');
  assert.equal(t.brief,'2nd-warmest in 66 years');
  assert.match(t.text,/Only 2015 was warmer\.$/);assert.equal(t.path,'graphs');
  warm(b,date(2015,10,27),30,-15);
  const first=U.newsText(U.news(b)[0],fmt);
  assert.match(first.head,/^Warmest on record, and/);assert.match(first.text,/The old record was \d{4}, /);
}
{ // a fresh all-time record leads; an older month record gives way to the 30 days
  const b=make();b.fields.hi.data[date(2026,11,25)-base]=99;
  let r=U.news(b);assert.equal(r[0].type,'day');
  assert.deepEqual((({label,head,text,path})=>({label,head,text,path}))(U.newsText(r[0],fmt)),{label:'December 25',head:'Highest temperature on record',text:'99°.',path:'h/2026/12/25'});
  const c=make();warm(c,date(2026,10,27),30,9);warm(c,date(2015,10,27),30,15);warm(c,date(1970,6,1),1,60);c.fields.hi.data[date(2026,11,14)-base]=90;
  r=U.news(c);assert.equal(r[0].type,'days30');assert(r.some(x=>x.type==='day'));
}
{ // stale or thin records stay quiet
  const b=make();for(const k in b.fields)b.fields[k].data.length-=20;assert.deepEqual(U.news(b),[]);
  assert.deepEqual(U.news({until,fields:{}}),[]);
  const short=make();for(const k in short.fields)for(let i=0;i<date(2022,0,1)-base;i++)short.fields[k].data[i]=null;
  assert.deepEqual(U.news(short),[]);
}
{ // every tool the old home page linked to is still there, once
  const page=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),home=page.slice(page.indexOf('<section id="welcome"'),page.indexOf('<section id="loading"'));
  for(const href of ['#/national','rankings/','#/KPSM/1900-2026/hours','#/KPSM/1900-2026/work?good=1','#/KPSM/1900-2026/famous?where=us','#/compare/1991-2026/KPSM,KMHT?hours=1','#/KPSM/1900-2026/records?dates=lastFrz','#/KPSM/1900-2026/find?several=1','forecast-history/','digest/','#/KPSM/1900-2026/longrec?decades=1'])assert.equal(home.split('href="'+href+'"').length,2,href);
  // saved, recent and archive stations all use the card with a station plot
  const draw=page.slice(page.indexOf('  function drawHome('),page.indexOf('  function fillWeather('));
  for(const use of ['cards(mine,true)','cards(rec)','cards(rest)'])assert.ok(draw.includes(use),use);
  // every station shows its weather on opening: nothing is folded away or left out
  assert.doesNotMatch(draw,/<details|\.slice\(0,|homeMore/);
  const card=draw.slice(draw.indexOf('const card='),draw.indexOf('const cards='));assert.equal(card.split('data-home-wx').length,2);
  assert.doesNotMatch(page,/data-brief|hrows/);
  for(const id of ['homeCompare','homeNews','homeLists','hq','hres','nearBtn'])assert.equal(home.split('id="'+id+'"').length,2,id);
}
(async()=>{ // the nightly step writes the file even when outside sources fail
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'home-')),data=path.join(dir,'data');
  fs.mkdirSync(path.join(data,'KXYZ'),{recursive:true});
  const last=Math.floor(Date.now()/864e5)-1,rows=['station,day,max_temp_f,min_temp_f,precip_in,snow_in,snowd_in,network'];
  for(let t=last-365*25;t<=last;t++){const y=new Date(t*864e5).getUTCFullYear();rows.push(['XYZ',new Date(t*864e5).toISOString().slice(0,10),50+y%7+(t>last-30?20:0),30+y%7+(t>last-30?20:0),'0.1','None','None','XX_ASOS'].join(','))}
  fs.writeFileSync(path.join(data,'KXYZ','daily.csv.gz'),z.gzipSync(rows.join('\n')));
  fs.writeFileSync(path.join(data,'index.json'),JSON.stringify({stations:{KXYZ:{years:[2026],meta:{tz:'UTC'}}}}));
  const quiet=[console.log,console.warn];console.log=console.warn=()=>{};
  try{await require('../record-index.cjs')(data,path.join(dir,'cache'),async()=>{throw Error('offline')})}finally{[console.log,console.warn]=quiet}
  const h=JSON.parse(fs.readFileSync(path.join(data,'headlines.json')));
  assert.equal(h.stations.KXYZ[0].type,'days30');assert.equal(h.stations.KXYZ[0].rank,1);
  fs.rmSync(dir,{recursive:true});
  console.log('PASS: findings, order, wording, quiet records, home links and the nightly file.');
})().catch(e=>{console.error(e);process.exitCode=1});

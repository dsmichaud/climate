'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {date,parts,aggregate}=require('../history-ranks.js');
const U=require('../unusual.js');
// 1951 to 2020. Every day is 50/30 and dry except the ones set below.
const base=date(1951,0,1),n=date(2020,11,31)-base+1,limit=date(2020,11,31);
const make=()=>({hi:{base,data:Array(n).fill(50),name:'IEM TEST',years:70},lo:{base,data:Array(n).fill(30),name:'IEM TEST',years:70},p:{base,data:Array(n).fill(0),name:'IEM TEST',years:70}});
const set=(f,k,y,m,d,v)=>{f[k].data[date(y,m-1,d)-base]=v};
const at=(f,t)=>U.day(f,t,aggregate((k,x)=>f[k]?.data[x-f[k].base],t,t),limit);
const link=p=>'#/'+p,fmt={t:(v,d)=>v.toFixed(d?1:0)+'°',p:v=>v.toFixed(2)+' in',snow:v=>v+' in'};
const text=h=>h.replace(/<details[\s\S]*/,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

{ // a warm December day with two earlier cases and one later
  const f=make();
  for(const [y,m,d,v] of [[1960,12,20,66],[1975,12,1,70],[1998,12,15,66],[2010,12,3,68],[1990,7,4,99]])set(f,'hi',y,m,d,v);
  const t=date(1998,11,15),r=at(f,t),x=r.lead;
  assert.equal(r.headline,'Warmest December 15 on record');
  assert.equal(x.hits.length,4);
  assert.deepEqual(parts(x.before.t),[1975,11,1]);
  assert.deepEqual(parts(x.after.t),[2010,11,3]);
  assert.deepEqual([x.wait.years,x.wait.from,x.wait.to,x.wait.gaps],[23,1975,1998,0]);
  const h=text(U.dayHtml(r,f,limit,link,fmt));
  assert.match(h,/66° or warmer in December 4 days in 70 years. About one December in 18/);
  assert.match(U.dayHtml(r,f,limit,link,fmt),/href="#\/h\/1975\/12\/1"/);
  // Decembers without observations are neither quiet years nor hidden
  for(let y=1980;y<1984;y++)for(let d=1;d<=31;d++)set(f,'hi',y,12,d,null);
  const z=at(f,t).lead;
  assert.deepEqual([z.years,z.wait.gaps],[66,4]);
  assert.match(text(U.dayHtml(at(f,t),f,limit,link,fmt)),/23 years, 1975 to 1998 \(4 Decembers missing in between\)/);
}
{ // month and all-time records, ties, ordinary days, thin records
  const f=make();
  set(f,'lo',2000,1,20,-10);
  assert.equal(at(f,date(2000,0,20)).headline,'Lowest temperature on record');
  set(f,'lo',1970,1,5,-10);
  assert.equal(at(f,date(2000,0,20)).headline,'Ties the lowest temperature on record');
  set(f,'hi',1990,7,4,99);set(f,'hi',2005,12,9,70);
  assert.equal(at(f,date(2005,11,9)).headline,'Warmest December day on record');
  const plain=at(f,date(2001,4,14));
  assert.equal(plain.level,'ordinary');
  assert.equal(text(U.dayHtml(plain,f,limit,link,fmt)),'How unusual is this? Nothing unusual for mid-May');
  set(f,'p',2003,5,14,.1);
  assert.equal(at(f,date(2003,4,14)).level,'ordinary');   // too little rain to call wet
  set(f,'p',2003,5,14,2);
  assert.equal(at(f,date(2003,4,14)).headline,'Wettest day on record');
  const thin=make();for(const k in thin)for(let t=date(1957,0,1);t<=limit;t++)thin[k].data[t-base]=null;
  assert.equal(at(thin,date(1955,4,14)),null);
}
{ // later days than the limit never count
  const f=make();set(f,'hi',2020,12,31,90);
  const t=date(2019,11,31);set(f,'hi',2019,12,31,60);
  assert.equal(U.day(f,t,{hi:60,lo:30},date(2020,11,30)).headline,'Highest temperature on record');
}
{ // a month against other years, and a run of warm days that breaks at a gap
  const f=make(),jul=(y,v)=>{for(let d=1;d<=31;d++)set(f,'hi',y,7,d,v)};
  jul(1999,70);jul(2010,60);
  const a=date(2010,6,1),b=date(2010,6,31),read=(k,t)=>{const v=f[k]?.data[t-base];return v==null?NaN:v},normal=()=>40;
  const cur=aggregate(read,a,b),r=U.period(f,a,b,'month',cur,limit,read,normal);
  assert.deepEqual([r.lead.rank,r.lead.n,r.lead.more[0].y],[2,70,1999]);
  assert.deepEqual([r.streak.days,r.streak.sign,parts(r.streak.prior.start)],[31,1,[1999,6,1]]);
  const h=U.periodHtml(r,f,limit,link,fmt,{noun:'July',these:'July 2010',path:(s,y)=>`h/${y}/7`});
  assert.match(text(h),/2nd-warmest July in 70 years Only warmer 1999 \(50.0°\) Warm run 31 days in a row above normal/);
  assert.match(h,/href="#\/h\/1999\/7"/);
  set(f,'hi',2010,7,16,null);
  assert.equal(U.period(f,a,b,'month',aggregate(read,a,b),limit,read,normal).streak.days,15);
  const q=U.period(f,date(2011,6,1),date(2011,6,31),'month',aggregate(read,date(2011,6,1),date(2011,6,31)),limit,read,normal);
  assert.equal(q.streak,null);
  assert.equal(q.level,'ordinary');   // every year ties for driest
}
{ // storms of the same type at least as strong, in date order
  const e=(type,h0,rank)=>({type,h0,rank}),list=[e('wind',1,3),e('wind',5,1),e('snow',6,1),e('wind',9,2),e('wind',12,4)];
  const s=U.storm(list,list[3]);
  assert.deepEqual([s.before.h0,s.after],[5,null]);
}
{ // the page sets aside a daytime low the same way the nightly build does
  const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),a=src.indexOf('      const partDay='),b=src.indexOf('      const summary=d=>',a);
  const run=(T,v,sign,hourly=NaN)=>vm.runInNewContext(`const finite=Number.isFinite;${src.slice(a,b)};partDay(0,${v})`,{g:{T},hourly:[hourly],sign,Number});
  const day=o=>Array.from({length:24},(_,h)=>o[h]??NaN),work={9:60,12:70,15:75};
  assert.equal(run(day(work),60,-1),true);
  assert.equal(run(day(work),50,-1),false);
  assert.equal(run(day({...work,5:52}),52,-1),false);
  assert.equal(run(day(work),75,1),false);
  assert.equal(run(day({2:40,5:38}),40,1),true);
  assert.equal(run(day({}),40,1),false);
}
console.log('PASS: rarity, records, ties, waits, gaps, runs, storms and part-day extremes.');

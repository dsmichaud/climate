// One small file for each U.S. city in country/map.json: its normals, the records for every date, month and the year,
// and its last twelve months. The daily records come from the store in nightly/, read as country/nightly.cjs reads them,
// and the normals from normals.json.gz (tools/city-normals.py). See NOTES.md.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {reading}=require('../nightly/records.cjs');
const {fields,finished}=require('../country/nightly.cjs'),H=require('../history-ranks.js'),D=require('../digest.js'),S=require('../snow-depth.js');
const {date,parts}=H,finite=Number.isFinite,KEYS=['hi','lo','p','snow'];
// Place of a date in a year that has a February 29.
const slot=(m,d)=>date(2000,m,d)-date(2000,0,1);
const DAYS=[['hi',1],['hi',-1],['lo',-1],['lo',1],['p',1],['snow',1]];                       // records of a single day
const SPANS=[['mean',1],['mean',-1],['p',1],['p',-1],['snow',1]];                            // records of a month or a year

/** Every reading in order, with its date taken apart once. */
function* readings(f,end){
  for(let i=0,t=f.base;i<f.data.length&&t<=end;i++,t++)if(finite(f.data[i])){const [y,m,d]=parts(t);yield [t,f.data[i],y,m,d]}
}
/** Keeps the most extreme value, the latest time it was reached, how many other times it was, and the next value down. */
class Best{
  constructor(dir){this.dir=dir;this.v=null;this.at=[];this.next=null}
  add(v,t){
    const c=this.v===null?1:this.dir*(v-this.v);
    if(Math.abs(c)<1e-7)this.at.push(t);
    else if(c>0){if(this.v!==null)this.next=[this.v,this.at.at(-1)];this.v=v;this.at=[t]}
    else if(!this.next||this.dir*(v-this.next[0])>=-1e-7)this.next=[v,t];
  }
  // [value, latest, other times reached, the one before it, [next value, when]]
  out(round=v=>v){return this.v===null?null:[round(this.v),this.at.at(-1),this.at.length-1,this.at.at(-2)??null,this.next&&[round(this.next[0]),this.next[1]]]}
}
const cents=v=>Math.round(v*100)/100;

/** Records for each of the 366 dates: six pairs of columns, value and latest year. No amount at all is not a record. */
function dates(f,end){
  return DAYS.map(([k,dir])=>{
    const v=Array(366).fill(null),y=Array(366).fill(null);
    if(f[k])for(const [,x,year,m,d] of readings(f[k],end)){
      const i=slot(m,d);
      if((k==='p'||k==='snow')&&!x)continue;
      if(v[i]===null||dir*(x-v[i])>=0){v[i]=x;y[i]=year}
    }
    return [v,y];
  });
}
/** The most extreme days of each month and of the whole record: 13 lists of six. */
function extremes(f,end){
  const out=Array.from({length:13},()=>DAYS.map(([,dir])=>new Best(dir)));
  DAYS.forEach(([k],i)=>{if(f[k])for(const [t,x,,m] of readings(f[k],end)){if((k==='p'||k==='snow')&&!x)continue;out[m][i].add(x,t);out[12][i].add(x,t)}});
  return out.map(row=>row.map(b=>b.out()));
}
/**
 * The most extreme months and years: 13 lists of five, by year. Snow for the year runs July to June, under the year it ends.
 * A month may miss 3 days and a year 10. A total that is low because days are missing is not dry, so there a month may
 * miss none and a year 3.
 */
function spans(f,end){
  const out=Array.from({length:13},()=>SPANS.map(([,dir])=>new Best(dir))),first=parts(Math.min(...KEYS.filter(k=>f[k]).map(k=>f[k].base)))[0],[last]=parts(end);
  const sum=(k,a,b)=>{let s=0,n=0;const {base,data}=f[k];for(let t=a;t<=b;t++){const v=data[t-base];if(finite(v)){s+=v;n++}}return [s,b-a+1-n]};
  const mean=(a,b)=>{let s=0,n=0;const {hi,lo}=f;for(let t=a;t<=b;t++){const x=hi.data[t-hi.base],y=lo.data[t-lo.base];if(finite(x)&&finite(y)){s+=(x+y)/2;n++}}return [s/n,b-a+1-n]};
  for(let y=first;y<=last;y++)for(let m=0;m<13;m++){
    const whole=m===12,a=whole?date(y,0,1):date(y,m,1),b=whole?date(y,11,31):date(y,m+1,1)-1,may=whole?10:3;
    if(b<=end){
      if(f.hi&&f.lo){const [v,gone]=mean(a,b);if(gone<=may){out[m][0].add(v,y);out[m][1].add(v,y)}}
      if(f.p){const [v,gone]=sum('p',a,b);if(gone<=may&&v>0)out[m][2].add(cents(v),y);if(gone<=(whole?3:0))out[m][3].add(cents(v),y)}
    }
    if(f.snow){const [c,e]=whole?[date(y-1,6,1),date(y,6,1)-1]:[a,b];if(e<=end){const [v,gone]=sum('snow',c,e);if(gone<=may&&v>0)out[m][4].add(Math.round(v*10)/10,y)}}
  }
  return out.map(row=>row.map((b,i)=>b.out(i<2?v=>Math.round(v*10)/10:undefined)));
}
function city(f,end){
  const from=end-364,recent=k=>Array.from({length:365},(_,i)=>f[k]?.data[from+i-f[k].base]??null);
  return {through:end,since:Object.fromEntries(KEYS.filter(k=>f[k]).map(k=>[k,parts(f[k].base)[0]])),
    dates:dates(f,end),days:extremes(f,end),spans:spans(f,end),recent:{from,...Object.fromEntries(KEYS.filter(k=>f[k]).map(k=>[k,recent(k)]))}};
}
/**
 * Snow on the ground, from the city's own series. Depths come from the same days' rows as the rest. A winter that shows
 * bare ground after most of its big snowfalls is a gauge that sends zeros, and is left out. Averages use the latest 30
 * winters measured nearly through, and need ten. Records use every day left.
 * Snow cannot lie deeper than all that fell since summer. A depth over that (and 15% and 6 in more, for snow the gauge
 * missed) is an error, such as 195 in at Spencer, Iowa. Where too little snowfall is on file to tell, a depth may not
 * beat the deepest one that could be checked.
 */
const AVERAGED=30,LEAST=10,COVERS=[1,6,12];
function ground(rows,end){
  if(!rows.length)return null;
  const base=Date.parse(rows[0][0])/864e5,n=Math.min(rows.length,end-base+1),read=(k,max)=>Array.from({length:n},(_,i)=>{const v=reading(rows[i][k]);return finite(v)&&v>=0&&v<=max?v:NaN});
  const snow=read(4,59.9),v=read(5,400),winter=i=>{const [y,m]=parts(base+i);return y+(m>5?1:0)},storms=new Map();
  S.clean(v,snow);
  snow.forEach((s,i)=>{                                                                    // 4 in fell, and how deep it lay then or the day after
    if(!(s>=4))return;
    const d=[v[i],v[i+1]].filter(finite);if(!d.length)return;
    const c=storms.get(winter(i))||[0,0];c[0]++;if(Math.max(...d)<1)c[1]++;storms.set(winter(i),c);
  });
  let fell=0,gone=0,top=0;const unsure=[];
  for(let i=0;i<n;i++){
    const [,m,d]=parts(base+i),s=rows[i][4];
    if(!i||(m===6&&d===1)){fell=0;gone=i?0:99}
    if(/^\d/.test(s))fell+=parseFloat(s);else if(s!=='T'&&(m>=9||m<=4))gone++;                // an A after the number is a total of several days
    if(!(v[i]>0))continue;
    if(v[i]<=fell*1.15+6)top=Math.max(top,v[i]);else if(gone>10)unsure.push(i);else v[i]=NaN;
  }
  for(const i of unsure)if(v[i]>top)v[i]=NaN;
  const lost=new Set([...storms].filter(([,[all,bare]])=>bare>=2&&bare>all/2).map(([y])=>y));
  v.forEach((_,i)=>{if(lost.has(winter(i)))v[i]=NaN});
  if(!v.some(finite))return null;
  const best=Array.from({length:13},()=>new Best(1)),whole=S.winters(v,base).filter(w=>w.whole&&w.end<=winter(n-1)-(parts(end)[1]>5?1:0)).slice(-AVERAGED);
  v.forEach((x,i)=>{if(x>0){const t=base+i,m=parts(t)[1];best[m].add(x,t);best[12].add(x,t)}});
  const out={since:parts(base+v.findIndex(finite))[0],through:base+v.findLastIndex(finite),best:best.map(b=>b.out())};
  if(whole.length<LEAST)return {...out,winters:whole.length};
  const used=new Set(whole.map(w=>w.end)),sum=Array(12).fill(0),had=Array(12).fill(0),over=COVERS.map(()=>0);
  v.forEach((x,i)=>{if(!finite(x)||!used.has(winter(i)))return;const m=parts(base+i)[1];sum[m]+=x;had[m]++;COVERS.forEach((c,j)=>{if(x>=c)over[j]++})});
  return {...out,winters:whole.length,from:whole[0].end,to:whole.at(-1).end,months:sum.map((s,m)=>had[m]?Math.round(s/had[m]*10)/10:null),over:over.map(x=>Math.round(x/whole.length*10)/10)};
}
/**
 * Records that the nearest cities do not support. A day's record counts as doubtful when it beats the next one by at
 * least GAP, stands at least APART from its normal beyond every one of the nearest cities, and three or more had readings.
 * The cities may have read their thermometers a day earlier or later, so their nearest value of three days is used.
 */
const GAP=6,APART=18,REACH=75;                                                             // °F, °F and map units
function doubts(cities,books){
  const out={},normal=(b,k,t)=>b.normals?.days[k==='hi'?0:1][slot(...parts(t).slice(1))]??NaN;
  for(const [sid,,,,x,y] of cities){
    const b=books[sid],seen=new Set();if(!b?.normals)continue;
    const near=cities.filter(c=>c[0]!==sid&&books[c[0]]?.normals).map(c=>[Math.hypot(c[4]-x,c[5]-y),c[0]]).filter(c=>c[0]<=REACH).sort((p,q)=>p[0]-q[0]);
    for(const row of b.page.days)for(let i=0;i<4;i++){
      const [k,dir]=DAYS[i],r=row[i];
      if(!r?.[4]||r[2]||Math.abs(r[0]-r[4][0])<GAP||seen.has(k+r[1]))continue;
      seen.add(k+r[1]);
      let n=0,far=Infinity;const t=r[1],own=r[0]-normal(b,k,t);
      for(const [,id] of near){
        if(n===5)break;
        const f=books[id][k],v=[-1,0,1].map(o=>f.data[t+o-f.base]).filter(v=>v>NONE);
        if(!v.length)continue;
        n++;far=Math.min(far,dir*(own-((dir>0?Math.max:Math.min)(...v)-normal(books[id],k,t))));
      }
      if(n>=3&&far>=APART)(out[sid]||=[]).push([k,t]);
    }
  }
  return out;
}
const NONE=-999,small=f=>({base:f.base,data:Int16Array.from(f.data,v=>v===null?NONE:Math.round(v))});
async function build({records,out,now=Date.now(),map=JSON.parse(fs.readFileSync(path.join(__dirname,'../country/map.json'))),normals=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(__dirname,'normals.json.gz'))))}){
  await records.update(map.cities.map(c=>c[0]));
  const books={};
  for(const [sid,name,state] of map.cities){
    const s=records.read(sid),last=finished(state,now),f=s&&fields(s.rows,last);
    if(!f?.hi||!f.lo)continue;
    // A series that has stopped keeps its page, up to its last full day.
    const read=(k,t)=>f[k].data[t-f[k].base],end=D.lastDay(read,Math.min(last,f.hi.base+f.hi.data.length-1));
    books[sid]={hi:small(f.hi),lo:small(f.lo),normals:normals.cities[sid]||null,page:{version:1,sid,name:name+', '+state,normals:normals.cities[sid]||null,...city(f,end),ground:ground(s.rows,end)}};
  }
  const n=Object.keys(books).length;
  // A bad night at the source must not take pages away.
  if(n<map.cities.length*.9)throw Error('Only '+n+' cities have a record');
  const doubt=doubts(map.cities,books);
  for(const sid in books)fs.writeFileSync(path.join(out,sid+'.json'),JSON.stringify({...books[sid].page,...(doubt[sid]&&{doubt:doubt[sid]})}));
  console.log(`City pages: ${n} of ${map.cities.length}, with ${Object.values(doubt).flat().length} doubtful records`);
}
module.exports=build;
Object.assign(module.exports,{city,slot,Best,doubts,ground});

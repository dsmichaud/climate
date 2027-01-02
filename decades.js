// Ten-year averages at one station, and what changed between two of them. Used by the page and by tests/test-then.cjs.
(()=>{
  'use strict';
  const finite=Number.isFinite,DAY=86400000,NEED=350,FULL=8;
  const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const HOT=[90,100,110],WARM=[65,70,80],COLD=[50,40,32,20,10,0];
  const day=(y,m,d)=>Date.UTC(y,m,d)/DAY,twelve=()=>Array(12).fill(0),total=a=>a.reduce((s,v)=>s+v,0);
  const list=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):String(a[0]??'');

  // The last year that is complete, or within two weeks of it.
  const lastYear=until=>{const y=+until.slice(0,4);return Date.parse(until)/DAY-day(y,0,1)+1>NEED?y:y-1};

  /** One record per calendar year from `start`: sums and counts by month, on days with both a high and a low. */
  function tally(fields,start,last){
    const at=k=>{const f=fields[k];return f?t=>f.data[t-f.base]:()=>null},hi=at('hi'),lo=at('lo'),rain=at('p'),snow=at('snow');
    const y0=Math.max(start,new Date(Math.min(...Object.values(fields).map(f=>f.base))*DAY).getUTCFullYear()),years=new Map();
    const get=y=>{
      if(!years.has(y))years.set(y,{n:twelve(),hi:twelve(),lo:twelve(),hot:HOT.map(twelve),warm:WARM.map(twelve),cold:COLD.map(twelve),ice:twelve(),spring:NaN,fall:NaN,rn:twelve(),rain:twelve(),wet:twelve(),sn:0,snow:twelve()});
      return years.get(y);
    };
    for(let y=y0;y<=last;y++)for(let m=0;m<12;m++)for(let t=day(y,m,1),end=day(y,m+1,1);t<end;t++){
      const r=get(y),h=hi(t),l=lo(t),p=rain(t),s=snow(t);
      if(finite(h)&&finite(l)&&h>=l){
        // Whole degrees, as the official counts of days use.
        const H=Math.round(h),L=Math.round(l);
        r.n[m]++;r.hi[m]+=h;r.lo[m]+=l;
        HOT.forEach((v,i)=>{if(H>=v)r.hot[i][m]++});WARM.forEach((v,i)=>{if(L>=v)r.warm[i][m]++});COLD.forEach((v,i)=>{if(L<=v)r.cold[i][m]++});
        if(H<=32)r.ice[m]++;
        if(L<=32){if(m<6)r.spring=t-day(y,0,1);else if(!finite(r.fall))r.fall=t-day(y,0,1)}
      }
      if(finite(p)){r.rn[m]++;r.rain[m]+=p;if(p>=.995)r.wet[m]++}
      // A winter carries the year it ends in.
      if(finite(s)&&!(m>5&&y===last)){const w=m>5?get(y+1):r;w.snow[m]+=s;if(m>9||m<4)w.sn++}
    }
    return years;
  }

  // The last day with both a high and a low, as an ISO date.
  const newest=fields=>{const end=f=>{let i=f.data.length-1;while(i>=0&&!finite(f.data[i]))i--;return f.base+i};return new Date(Math.min(end(fields.hi),end(fields.lo))*DAY).toISOString().slice(0,10)};

  const warmDays=r=>total(r.n)>=NEED,wetDays=r=>total(r.rn)>=NEED;
  const count=(id,group,name,pick,more)=>({id,group,name,unit:'days',ok:warmDays,year:r=>total(pick(r)),month:(r,m)=>r.n[m]>24?pick(r)[m]:NaN,...more});
  function catalog(){
    const temp=(id,name,long,f)=>({id,group:'t',name,long,unit:'t',ok:warmDays,year:r=>f(total(r.hi),total(r.lo))/total(r.n),month:(r,m)=>r.n[m]>24?f(r.hi[m],r.lo[m])/r.n[m]:NaN});
    return [
      temp('mean','Average','Average temperature',(h,l)=>(h+l)/2),temp('high','Average high','Average high',h=>h),temp('low','Average low','Average low',(h,l)=>l),
      ...HOT.map((v,i)=>count('hot'+v,'d','high',r=>r.hot[i],{at:v,dir:1})),count('ice','d','high',r=>r.ice,{at:32,dir:-1}),
      ...WARM.map((v,i)=>count('warm'+v,'d','low',r=>r.warm[i],{at:v,dir:1})),...COLD.map((v,i)=>count('cold'+v,'d','low',r=>r.cold[i],{at:v,dir:-1})),
      {id:'season',group:'s',name:'Freeze-free season',unit:'days',ok:r=>warmDays(r)&&finite(r.spring)&&finite(r.fall),year:r=>r.fall-r.spring-1},
      {id:'rain',group:'s',name:'Precipitation',unit:'p',ok:wetDays,year:r=>total(r.rain),month:(r,m)=>r.rn[m]>24?r.rain[m]:NaN},
      {id:'wet',group:'d',name:'wet',unit:'days',at:1,dir:1,ok:wetDays,year:r=>total(r.wet),month:(r,m)=>r.rn[m]>24?r.wet[m]:NaN},
      {id:'snow',group:'s',name:'Snow, each winter',unit:'snow',ok:r=>r.sn>=163,year:r=>total(r.snow),month:(r,m)=>r.snow[m]}
    ];
  }

  const average=a=>total(a)/a.length;
  /** A measure over one stretch of years: null where fewer than eight of the ten are usable. */
  function over(years,measure,block,read=measure.year){
    const v=[];
    for(let y=block.from;y<=block.to;y++){const r=years.get(y);if(r&&measure.ok(r)){const x=read(r);if(finite(x))v.push(x)}}
    if(v.length<FULL)return null;
    const mean=average(v);
    return {mean,n:v.length,var:total(v.map(x=>(x-mean)**2))/(v.length-1)};
  }
  // Clear when the averages differ by more than twice the error their own years give them.
  const differs=(a,b)=>Math.abs(b.mean-a.mean)>2.1*Math.sqrt(a.var/a.n+b.var/b.n);

  /** Everything the page shows for a station. `info` is its entry in stations.json, or nothing. */
  function build(book,info={}){
    const last=lastYear(book.until),moved=info.moved?.[0],start=info.start??(moved?+moved.slice(0,4)+(moved.slice(5)==='01-01'?0:1):-Infinity);
    const years=tally(book.fields,start,last),first=Math.min(...years.keys()),blocks=[];
    for(let to=last;to>=first+FULL-1;to-=10)blocks.unshift({from:to-9,to});
    const rows=[];
    for(const m of catalog()){
      const cells=blocks.map(b=>over(years,m,b)),seen=cells.filter(Boolean);
      if(seen.length>1&&cells.at(-1))rows.push({...m,cells,most:Math.max(...seen.map(c=>c.mean))});
    }
    // Of several thresholds keep the ones that mean something in this climate.
    const best=(name,least,n,pick)=>rows.filter(r=>r.id.startsWith(name)&&r.most>=least).sort((a,b)=>pick*(b.at-a.at)).slice(0,n).map(r=>r.id);
    const keep=new Set([...best('hot',2,2,1),...best('warm',3,1,1),...best('cold',2,1,-1),...rows.filter(r=>r.id==='ice'&&r.most>=5||r.id==='cold32'&&r.most>=10||r.id==='season'||r.id==='rain'||r.id==='wet'&&r.most>=1||r.id==='snow'&&r.most>=1||r.group==='t').map(r=>r.id)]);
    const kept=rows.filter(r=>keep.has(r.id)),mean=kept.find(r=>r.id==='mean');
    if(!mean)return null;
    const usable=blocks.map((b,i)=>mean.cells[i]?i:-1).filter(i=>i>=0&&i<blocks.length-1);
    // Snow only counts as missing where freezes are common.
    const missing=['rain','snow'].filter(k=>!rows.some(r=>r.id===k)&&(k==='rain'||rows.some(r=>r.id==='cold32'&&r.most>=40)));
    const S={years,last,blocks,rows:kept,missing,usable,first:Math.min(...[...years].filter(([,r])=>warmDays(r)).map(([y])=>y)),through:newest(book.fields),info};
    // Start from the earliest stretch, or the earliest that NOAA's adjusted record also covers.
    S.then=usable.find(i=>adjusted(S,i))??usable[0];
    return usable.length?S:null;
  }

  /** NOAA's average adjustment over a stretch, from at least six of its years. After the file ends the last value holds. */
  function adjustment(S,i){
    const {adj,first}=S.info;
    if(!adj)return null;
    const v=[];
    for(let y=S.blocks[i].from;y<=S.blocks[i].to;y++){const x=y-first<adj.length?adj[y-first]:adj.at(-1),r=S.years.get(y);if(finite(x)&&r&&warmDays(r))v.push(x)}
    return v.length>5?average(v):null;
  }
  // A stretch with too few years for an average has no adjusted one either.
  const adjusted=(S,i)=>{if(!S.rows.find(r=>r.id==='mean').cells[i])return null;const a=adjustment(S,i),b=S.info.adj?adjustment(S,S.blocks.length-1):null;return a===null||b===null?null:{then:a,now:b}};
  /** Change in the average of nearby adjusted records, for a station that has none of its own. */
  function region(S,i){
    const g=S.info.region;if(!g)return null;
    const mean=b=>{const v=[];for(let y=b.from;y<=b.to;y++){const x=g.anom[y-g.first];if(finite(x))v.push(x)}return v.length>=FULL?average(v):null};
    const a=mean(S.blocks[i]),b=mean(S.blocks.at(-1));
    return a===null||b===null?null:b-a;
  }
  /** Change in each month between two stretches, leaving out months where such days or snow do not happen. Cold seasons run from July. */
  function monthly(S,row,i){
    if(!row.month)return null;
    const at=b=>m=>over(S.years,row,b,r=>row.month(r,m)),was=at(S.blocks[i]),is=at(S.blocks.at(-1)),winter=row.id==='snow'||row.dir<0;
    return MONTHS.map((name,m)=>{const a=was(m),b=is(m);return a&&b?{m,name,then:a.mean,now:b.mean,d:b.mean-a.mean,clear:differs(a,b)}:null})
      .sort((a,b)=>winter&&a&&b?(a.m+6)%12-(b.m+6)%12:0).filter(x=>x&&(row.unit==='t'||Math.max(x.then,x.now)>=.05));
  }
  /** Average dates of the last spring and first fall freeze, as days of the year. */
  function freezes(S,i){
    const row=S.rows.find(r=>r.id==='season');if(!row)return null;
    const f=k=>[S.blocks[i],S.blocks.at(-1)].map(b=>over(S.years,row,b,r=>r[k])?.mean);
    const [a,b]=f('spring'),[c,d]=f('fall');
    return [a,b,c,d].every(finite)?{spring:[a,b],fall:[c,d]}:null;
  }
  const yearly=(S,row)=>[...S.years].filter(([,r])=>row.ok(r)).map(([y,r])=>[y,row.year(r)]).filter(([,v])=>finite(v)).sort((a,b)=>a[0]-b[0]);

  const api={build,lastYear,tally,over,differs,adjusted,region,monthly,freezes,yearly,list,MONTHS};
  if(typeof module==='object'&&module.exports)module.exports=api;else window.ThenNow=api;
})();

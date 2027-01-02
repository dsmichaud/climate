// Hourly climate: what one hour of one date is usually like, from any station's own hourly reports (the Hourly climate page).
(()=>{
  'use strict';
  const ok=Number.isFinite,MD=[31,29,31,30,31,30,31,31,30,31,30,31];
  const at=(s,p)=>{const k=(s.length-1)*p,i=Math.floor(k);return s[i]+(k-i)*((s[i+1]??s[i])-s[i])};
  /** Days of the record by place in a 366-day year, for the years asked for. `g` is {t0, nDays}. */
  function index(g,from,to){
    const by=Array.from({length:366},()=>[]);
    for(let d=0;d<g.nDays;d++){const t=new Date((g.t0+d)*864e5),y=t.getUTCFullYear();if(y>=from&&y<=to)by[place(t.getUTCMonth()+1,t.getUTCDate())].push([d,y]);}
    return by;
  }
  const place=(m,d)=>MD.slice(0,m-1).reduce((a,b)=>a+b,0)+d-1;
  /** Readings at one hour on the date itself (`exact`) and within a week of it. A tie keeps the earliest low and the latest high. */
  function hour(by,col,slot,h){
    const exact=[],near=[];
    for(let j=-7;j<=7;j++)for(const [d,y] of by[(slot+j+366)%366]){const v=col[d*24+h];if(ok(v)){near.push(v);if(!j)exact.push({v,y,d});}}
    near.sort((a,b)=>a-b);
    let low=null,high=null;for(const r of exact){if(!low||r.v<low.v)low=r;if(!high||r.v>=high.v)high=r;}
    return {years:exact.length,mean:exact.length?exact.reduce((a,r)=>a+r.v,0)/exact.length:NaN,low,high,n:near.length,usual:near.length>=30?[at(near,.1),at(near,.5),at(near,.9)]:null};
  }
  /** The highest or lowest reading at an hour in any year's month. */
  function month(by,col,m,h,lowest){
    let best=null;for(let d=1;d<=MD[m-1];d++)for(const [i,y] of by[place(m,d)]){const v=col[i*24+h];if(ok(v)&&(!best||(lowest?v<best.v:v>best.v)))best={v,y,d:i};}
    return best;
  }
  /** How often each kind of weather, sky, visibility and wind is reported at an hour within a week of a date. `c` holds wx (bits), C, V, W and D. */
  function often(by,c,slot,h){
    const o={reports:0,rain:0,snow:0,fog:0,thunder:0,skies:0,sky:[0,0,0,0,0],seen:0,below:[0,0,0],winds:0,calm:0,from:Array(8).fill(0)};
    for(let j=-7;j<=7;j++)for(const [d] of by[(slot+j+366)%366]){
      const i=d*24+h,x=c.wx[i],s=c.C[i],v=c.V[i],w=c.W[i],dir=c.D[i];
      if(ok(x)){o.reports++;o.rain+=x&1;o.snow+=x>>1&1;o.fog+=x>>2&1;o.thunder+=x>>3&1;}
      if(ok(s)){o.skies++;o.sky[s]++;}
      if(ok(v)){o.seen++;[1,3,5].forEach((t,k)=>{if(v<t)o.below[k]++});}
      if(w===0){o.winds++;o.calm++;}else if(w>0&&ok(dir)){o.winds++;o.from[Math.round(dir/45)%8]++;}
    }
    return o;
  }
  const api={index,place,hour,month,often,MD};
  if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.HourClimate=api;
})();

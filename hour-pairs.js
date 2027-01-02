// Two airports hour by hour: the same moment at both, wherever they are (the Compare page).
(()=>{
  'use strict';
  const ok=Number.isFinite,inside=(n,lo,hi)=>lo<=hi?n>=lo&&n<=hi:n>=lo||n<=hi;
  /** The second station's hourly values moved onto the first one's days and clock. Each is {t0, nDays}, with hourly arrays in
      its own local clock. `ahead(day)` is how many hours the second clock is ahead of the first on a day since 1970. */
  function align(a,b,col,ahead){
    const out=new Float32Array(a.nDays*24).fill(NaN);
    for(let d=0;d<a.nDays;d++){const from=(a.t0+d-b.t0)*24+(ahead?ahead(a.t0+d):0);for(let h=0;h<24;h++){const v=col[from+h];if(v!==undefined)out[d*24+h]=v;}}
    return out;
  }
  /** `f`: {t0, nDays, a, b, w, d}: values at the first and second station, and wind speed and direction at the first.
      `q`: {m0, m1, h0, h1, wind, dir0, dir1, speed, gap, level, from, to}; months and hours may wrap. Differences are second minus first. */
  function compare(f,q){
    const cells=Array.from({length:288},()=>({n:0,sum:0})),days=[],picked=[],bins=new Map(),o={possible:0,paired:0,sum:0,reached:0,missed:0,over:0,under:0},step=q.bin||2;
    for(let day=0;day<f.nDays;day++){
      const at=new Date((f.t0+day)*864e5),y=at.getUTCFullYear(),m=at.getUTCMonth()+1;if(y<q.from||y>q.to)continue;
      let peak=null,split=null;
      for(let h=0;h<24;h++){
        const i=day*24+h,x=f.a[i],z=f.b[i],chosen=inside(m,q.m0,q.m1)&&inside(h,q.h0,q.h1);
        if(chosen)o.possible++;
        if(!ok(x)||!ok(z))continue;
        if(q.wind&&!(f.w[i]>0&&f.w[i]>=q.speed&&ok(f.d[i])&&inside(f.d[i]%360,q.dir0,q.dir1)))continue;
        const gap=z-x,cell=cells[(m-1)*24+h];cell.n++;cell.sum+=gap;
        if(!chosen)continue;
        o.paired++;o.sum+=gap;picked.push(i);
        if(z>=q.level){o.reached++;if(x<q.level)o.missed++;}
        if(gap>=q.gap)o.over++;if(gap<=-q.gap)o.under++;
        const k=Math.floor(x/step)*step+','+Math.floor(z/step)*step;bins.set(k,(bins.get(k)||0)+1);
        if(!peak||Math.abs(gap)>Math.abs(peak.gap))peak={i,gap};
        // one station falling 5 or more over three hours while the other rises, with every hour present
        if(h>=3&&x-f.a[i-3]<=-5&&z>f.b[i-3]&&[1,2].every(j=>ok(f.a[i-j])&&ok(f.b[i-j]))&&(!split||gap>split.gap))split={i,gap};
      }
      if(peak)days.push({day,peak,split});
    }
    return {...o,cells,days,picked,bins:[...bins].map(([k,n])=>[...k.split(',').map(Number),n])};
  }
  const api={align,compare};
  if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.HourPairs=api;
})();

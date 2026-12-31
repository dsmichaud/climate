/* Snow on the ground at any station, worldwide: which reports to believe, which blanks mean bare ground, and the
   averages, records and winters the pages show. Depths are inches, one value a day, NaN where nothing was reported.
   A day is an index into arrays of equal length; `day0` is days since 1970 of the first one. */
(root=>{
  'use strict';
  const fin=Number.isFinite,DAY=864e5,iso=t=>new Date(t*DAY).toISOString().slice(0,10),COVER=1;

  /** Set aside single reports that the days around them contradict. Returns [[day, value, reason]] and blanks them.
      A jump up is kept when measured snowfall supports it. */
  function clean(depth,snowfall){
    const out=[],n=depth.length,beside=(d,step)=>{for(let k=1;k<=3;k++){const v=depth[d+step*k];if(fin(v))return v}return NaN};
    for(let d=0;d<n;d++){
      const v=depth[d];if(!fin(v))continue;
      const a=beside(d,-1),b=beside(d,1);if(!fin(a)||!fin(b))continue;
      const hi=Math.max(a,b),lo=Math.min(a,b),fell=(snowfall?.[d]>0?snowfall[d]:0)+(snowfall?.[d-1]>0?snowfall[d-1]:0);
      const why=v>=hi+12&&v>=2*hi&&fell<(v-a)/2?'one-day jump in snow depth that the days around it contradict'
        :lo>=8&&v<=lo/4&&hi-lo<=.35*hi?'one-day drop in snow depth between two deep days':null;
      if(why)out.push([d,v,why]);
    }
    for(const [d] of out)depth[d]=NaN;
    return out;
  }

  /** Many countries send a depth only while snow lies, so bare ground is a blank. Where a station works that way (under
      one report in twenty is zero), a blank is taken as bare when the nearest reports on both sides are 2 in or less, in
      a year from one summer to the next with at least five reports. A blank beside deeper snow stays missing.
      Returns the days filled, as 1s. */
  function bare(depth,day0,south=false,until=depth.length){
    const filled=new Uint8Array(depth.length);let n=0,zero=0;
    for(const v of depth)if(fin(v)){n++;if(v===0)zero++}
    if(n<30||zero>n/20)return filled;
    const season=d=>{const t=new Date((day0+d)*DAY);return t.getUTCFullYear()+(!south&&t.getUTCMonth()>5?1:0)};
    const count=new Map();
    depth.forEach((v,d)=>{if(fin(v)&&v>0){const y=season(d);count.set(y,(count.get(y)||0)+1)}});
    const next=new Int32Array(depth.length).fill(-1);
    for(let d=depth.length-1,k=-1;d>=0;d--){next[d]=k;if(fin(depth[d])){k=d;next[d]=d}}
    for(let d=0,last=-1;d<until;d++){
      if(fin(depth[d])){last=d;continue}
      if((count.get(season(d))||0)<5)continue;
      const a=last>=0&&season(last)===season(d)?depth[last]:0,b=next[d]>=0&&season(next[d])===season(d)?depth[next[d]]:0;
      if(a<=2&&b<=2)filled[d]=1;
    }
    for(let d=0;d<until;d++)if(filled[d])depth[d]=0;
    return filled;
  }

  /** Winters, each July to June (January to December in the south): deepest, days with an inch, first and last cover.
      `whole` when nine in ten of the days from November to April (May to October in the south) have a depth. */
  function winters(depth,day0,{south=false,end=depth.length}={}){
    const by=new Map();
    for(let d=0;d<end;d++){
      const t=new Date((day0+d)*DAY),m=t.getUTCMonth(),y=t.getUTCFullYear()+(!south&&m>5?1:0),v=depth[d];
      let w=by.get(y);if(!w)by.set(y,w={end:y,max:NaN,maxDay:-1,cover:0,days:0,cold:0,had:0,first:-1,last:-1,run:0});
      const cold=south?m>=4&&m<=9:m>=10||m<=3;
      if(cold)w.cold++;
      if(!fin(v)){w._r=0;continue}
      w.days++;if(cold)w.had++;
      if(!(v<=w.max)){w.max=v;w.maxDay=d}
      if(v>=COVER){w.cover++;if(w.first<0)w.first=d;w.last=d;w._r=(w._r||0)+1;w.run=Math.max(w.run,w._r)}else w._r=0;
    }
    return [...by.values()].filter(w=>w.days).map(({_r,...w})=>({...w,whole:w.cold>=181&&w.had>=.9*w.cold}));
  }

  /** The deepest on each calendar date ('01-14') with the year, and how many years have a depth that day. */
  function byDate(depth,day0,end=depth.length){
    const out={};
    for(let d=0;d<end;d++){
      const v=depth[d];if(!fin(v))continue;
      const s=iso(day0+d),o=out[s.slice(5)]||={max:NaN,years:[],n:0};
      o.n++;if(!(v<=o.max)){o.max=v;o.years=[+s.slice(0,4)]}else if(v===o.max&&v>0)o.years.push(+s.slice(0,4));
    }
    return out;
  }
  const api={clean,bare,winters,byDate,COVER};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SnowDepth=api;
})(globalThis);

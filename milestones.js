// First and last dates of each year: freezes, warm days, snow and snow cover, for any station. Used by the Records page.
// Counts only confirmed dates. A missing day spoils a year only where the date could plausibly have fallen on it: between the
// earliest and the latest date seen in any year here.
(()=>{
  'use strict';
  const HEAT=[60,70,80,90,100];
  // Windows in months from January (from July in the southern hemisphere), the end not included. `field` is a daily series.
  const DEFS=[
    {k:'lastFrz',field:'low',from:0,to:7,last:true,test:v=>v<=32},
    {k:'firstFrz',field:'low',from:7,to:12,test:v=>v<=32},
    {k:'span'},
    ...HEAT.map(t=>({k:'t'+t,at:t,field:'high',from:0,to:12,test:v=>v>=t})),
    {k:'last90',at:90,field:'high',from:0,to:12,last:true,test:v=>v>=90},
    {k:'lastSnow',field:'snow',from:-6,to:6,last:true},
    {k:'firstSnow',field:'snow',from:6,to:18},
    {k:'lastCover',field:'depth',from:-6,to:6,last:true,test:v=>v>=1},
    {k:'firstCover',field:'depth',from:6,to:18,test:v=>v>=1}
  ];
  const ok=Number.isFinite,ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
  const median=a=>{const n=a.length;return n?(a[(n-1)>>1]+a[n>>1])/2:NaN};

  /* `fields`: {low, high, snow, depth}, each one value a day from day t0 (days since 1970). `snowAt` is the least amount that counts. */
  function build({t0,fields,y0,y1,south=false,snowAt=.1}){
    const at=(y,m)=>Date.UTC(y,m,1)/864e5-t0,S=south?6:0,rows={};
    const ends={};
    for(const [k,f] of Object.entries(fields))if(f){let d=f.length-1;while(d>=0&&!ok(f[d]))d--;ends[k]=d;}
    const newest=Math.max(-1,...Object.values(ends));
    for(const df of DEFS){
      const f=fields[df.field];
      if(!f)continue;
      // A series a few days behind the others is late, not missing. One that stopped long ago is missing.
      const test=df.test||(v=>v>=snowAt),cut=newest-ends[df.field]>30?newest:ends[df.field],seen=[];
      const list=[];
      for(let y=y0-1;y<=y1;y++){
        const a=at(y,df.from+S),b=at(y,df.to+S);
        if(a<0)continue;
        if(a>cut){if(y<=y1)list.push({y,ahead:true});continue;}
        const end=Math.min(b-1,cut);let hit=-1,n=0;
        for(let d=a;d<=end;d++){if(!ok(f[d]))continue;n++;if(test(f[d])&&(df.last||hit<0))hit=d;}
        if(hit>=0)seen.push(hit-a);
        list.push({y,a,b,end,hit,n});
      }
      const lo=Math.min(...seen),hi=Math.max(...seen);
      rows[df.k]=list.map(({y,a,b,end,hit,n,ahead})=>{
        if(ahead)return {y,d:-1,pos:NaN,v:NaN,state:'pending',gaps:0};
        const open=end<b-1;let gaps=0;
        for(let d=a+(hit>=0&&df.last?hit-a+1:lo);d<=Math.min(end,hit>=0&&!df.last?hit-1:a+hi);d++)if(!ok(f[d]))gaps++;
        const state=!n?'missing':!seen.length?(n>=.9*(end-a+1)?(open?'pending':'none'):'missing')
          :hit<0?(gaps?(open&&gaps<=3?'pending':'gap'):open?'pending':'none')
          :gaps?'gap':open&&df.last?'open':'ok';
        return {y,d:hit,pos:hit>=0?hit-a-(leap(t0+a,hit-a)?1:0):NaN,v:hit>=0?f[hit]:NaN,state,gaps};
      });
    }
    const A=rows.lastFrz,B=rows.firstFrz;
    if(A&&B)rows.span=A.flatMap(a=>{
      const b=B.find(r=>r.y===a.y);
      if(!b)return [{y:a.y,d:-1,pos:NaN,v:NaN,state:a.state==='missing'?'missing':'pending',gaps:0}];
      const both=a.d>=0&&b.d>=0,bad=[a,b].find(r=>['missing','gap','pending','open','none'].includes(r.state));
      return [{y:a.y,d:-1,pos:both?b.d-a.d-1:NaN,v:NaN,state:bad?bad.state:'ok',gaps:a.gaps+b.gaps}];
    });
    return {rows,t0,south,newest,y0,y1};
  }
  // February 29 takes the place of February 28, so a date sits at the same height in every year.
  const leap=(a,n)=>{const from=new Date(a*864e5),y=from.getUTCFullYear();for(const q of [y,y+1]){const d=Date.UTC(q,1,29)/864e5;if(new Date(d*864e5).getUTCMonth()===1&&d>=a&&d<=a+n)return true;}return false};

  /** Everything said about one milestone: the year asked for, the usual date, its place among all years, and the extremes. */
  function stats(M,k,year,[from,to]=[-Infinity,Infinity]){
    const rows=M.rows[k]||[],all=rows.filter(r=>r.state==='ok'),base=all.filter(r=>r.y>=from&&r.y<=to).map(r=>r.pos).sort((a,b)=>a-b);
    const row=rows.find(r=>r.y===year)||null,mid=base.length>=5?Math.round(median(base)):NaN,n=all.length;
    const sorted=all.slice().sort((a,b)=>a.pos-b.pos||a.y-b.y),out={k,row,mid,n,used:base.length,all,none:rows.filter(r=>r.state==='none').length,first:sorted[0]||null,last:sorted.at(-1)||null,diff:NaN,place:''};
    if(row?.state!=='ok'||!ok(mid))return out;
    out.diff=row.pos-mid;
    const before=all.filter(r=>r.pos<row.pos).length,after=all.filter(r=>r.pos>row.pos).length,tie=all.filter(r=>r.pos===row.pos).length>1;
    const early=before<=after,rank=1+Math.min(before,after),word=k==='span'?(early?'shortest':'longest'):early?'earliest':'latest';
    if(rank<=Math.max(3,n/4))out.place=`${tie?'tied for ':''}${rank===1?word:ord(rank)+' '+word} of ${n}`;
    return out;
  }
  const apart=(k,n)=>n===0?(k==='span'?'usual length':'usual date'):`${Math.abs(n)} day${Math.abs(n)===1?'':'s'} ${k==='span'?(n<0?'shorter':'longer'):n<0?'early':'late'}`;
  /** Milestones worth a row: seen in three years or more, and not already met in the first days of a usual year. */
  const shown=M=>DEFS.map(d=>d.k).filter(k=>{const a=(M.rows[k]||[]).filter(r=>r.state==='ok');return a.length>=3&&!(k[0]==='t'&&median(a.map(r=>r.pos).sort((x,y)=>x-y))<7)});
  /** The year a page opens on: the one that was under way two months before the newest reading. */
  const opening=M=>{const d=new Date((M.t0+M.newest-60)*864e5);return d.getUTCFullYear()-(M.south&&d.getUTCMonth()<6?1:0)};
  const start=(M,k)=>{const d=DEFS.find(x=>x.k===k);return ((d.from??0)+(M.south?6:0)+12)%12};
  /** One year's result in words. `date` turns a day number into text. */
  const say=(r,span,date)=>!r||r.state==='missing'?'no data':r.state==='none'?'none':r.state==='pending'?'not yet':r.state==='gap'?`unsure, ${r.gaps} day${r.gaps===1?'':'s'} missing`
    :span?(r.state==='open'?'so far':`${r.pos} days`):date(r.d)+(r.state==='open'?' so far':'');
  const api={build,stats,say,shown,opening,apart,start,DEFS};
  if(typeof module==='object'&&module.exports)module.exports=api;else window.Milestones=api;
})();

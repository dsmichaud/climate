'use strict';
// Observations are stored in hundredths on a common Eastern local clock.
function compareCoast(q,fields,start,end){
 const NA=-2147483648,{a,b,w,d}=fields;
 const cells=Array.from({length:288},()=>({n:0,sum:0}));
 const days=[], selected=[],scatter=new Map();
 let possible=0,paired=0,windKnown=0,sum=0,warm=0,missed=0,hits=0;
 const inside=(n,lo,hi)=>lo<=hi?n>=lo&&n<=hi:n>=lo||n<=hi;
 for(let day=start;day<end;day++){
  const month=new Date(Date.UTC(1991,0,1+day)).getUTCMonth()+1;
  let peak=null,diverge=null;
  for(let h=0;h<24;h++){
   const i=day*24+h;
   const chosen=inside(month,q.m0,q.m1)&&h>=q.h0&&h<=q.h1;
   if(chosen)possible++;
   if(a[i]===NA||b[i]===NA)continue;
   if(chosen)paired++;
   const wind=w[i]!==NA&&(w[i]===0||d[i]!==NA);
   if(chosen&&wind)windKnown++;
   if(q.wind&&(!wind||w[i]===0||w[i]<100*q.speed||!inside(d[i]%36000,100*q.dir0,100*q.dir1)))continue;
   const gap=b[i]-a[i],cell=cells[(month-1)*24+h];
   cell.n++;cell.sum+=gap;
   if(!chosen)continue;
   selected.push(i);sum+=gap;
   if(b[i]>=100*q.warm){warm++;if(a[i]<100*q.warm)missed++}
   if(gap>=100*q.gap)hits++;
   const xy=Math.floor(a[i]/200)*1000+Math.floor(b[i]/200)+300;
   scatter.set(xy,(scatter.get(xy)||0)+1);
   if(!peak||gap>peak.gap)peak={i,gap};
   if(i>=3&&a[i]-a[i-3]<=-500&&b[i]>b[i-3]&&(!diverge||gap>diverge.gap)){
    let valid=true;
    for(let j=i-3;j<i;j++)if(a[j]===NA||b[j]===NA)valid=false;
    if(valid)diverge={i,gap}
   }
  }
  if(peak)days.push({day,peak,diverge})
 }
 days.sort((x,y)=>y.peak.gap-x.peak.gap||y.day-x.day);
 return {cells,days,selected,possible,paired,windKnown,sum,warm,missed,hits,scatter}
}
if(typeof module!=='undefined')module.exports=compareCoast;

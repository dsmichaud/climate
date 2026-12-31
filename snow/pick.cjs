// Chooses the observers whose snowfall fills an airport's gaps, and checks each of their winters against the observers
// around them. No station is chosen by hand. The store comes from fetch.py. With the store of snow depth (element SNWD)
// the same distance, height and coverage rules apply. The rules are explained in README.md, "How observers are chosen".
'use strict';
const fs=require('node:fs'),path=require('node:path'),{winter,assemble}=require('./snow.js');
const DAY=86400000,MISSING=-1,TRACE=-2;
const RULES={
  reach:40,            // miles: how far an observer may be, and how far the ones it is checked against
  limit:35,            // most cost an observer may have. A mile costs 1.
  feet:50,             // feet of height difference that count as a mile
  level:50,            // cost of a difference in usual amounts (natural log: 10% more snow costs about 5)
  unproven:6,          // cost of a winter with too few neighbors to check
  stay:3,              // what an observer who is already in use saves, so that choices do not flip from day to day
  part:15,             // cost of a winter with days missing, shown as "at least"
  open:40,             // cost of a winter left empty
  another:45,          // cost of using one more observer: it must fill at least two winters
  recent:10,           // the latest winters count double, and this winter so far counts four times
  most:6,              // observers for one airport
  off:Math.log(1.5),   // a winter this far from its neighbors' (against the usual ratio) is left out
  drift:Math.log(1.25),// the same for the average of five winters in a row
  slack:6,             // inches a winter may be off whatever the ratio
  pairs:5              // winters two observers must share before they are compared
};
const mid=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n?(s[n>>1]+s[(n-1)>>1])/2:NaN};
const winterEnd=(y,first)=>(Date.UTC(y,6,1)-first)/DAY;       // the day after the last of the winter named for spring y

class Store{
  constructor(dir){
    const x=JSON.parse(fs.readFileSync(path.join(dir,'stations.json'))),raw=fs.readFileSync(path.join(dir,'value.i16')),dry=fs.readFileSync(path.join(dir,'dry.i8'));
    this.element=x.element;this.first=Date.parse(x.first);this.last=x.last;
    this.value=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);this.dry=new Int8Array(dry.buffer,dry.byteOffset,dry.length);
    this.init(x.stations);
  }
  init(list){
    this.stations=list.filter(s=>s[1]!==null).map(([id,lat,lon,elev,name,state,from,size,at])=>({id,lat,lon,elev,name,state,from,to:from+size,at}));
    this.by=new Map(this.stations.map(s=>[s.id,s]));
    this.grid=new Map();
    for(const s of this.stations){const k=Math.floor(s.lat)+','+Math.floor(s.lon);if(!this.grid.has(k))this.grid.set(k,[]);this.grid.get(k).push(s)}
    this.year0=new Date(this.first).getUTCFullYear()+1;
    this.current=(d=>d.getUTCFullYear()+(d.getUTCMonth()>5?1:0))(new Date(this.last));
  }
  /** Observers within so many miles, nearest first. */
  around(p,miles=RULES.reach){
    const out=[],r=Math.PI/180,dy=Math.ceil(miles/69),dx=Math.ceil(miles/69/Math.cos(Math.min(80,Math.abs(p.lat)+1)*r));
    for(let a=-dy;a<=dy;a++)for(let b=-dx;b<=dx;b++)for(const s of this.grid.get((Math.floor(p.lat)+a)+','+(Math.floor(p.lon)+b))||[]){
      if(s===p)continue;
      const m=Math.hypot((s.lon-p.lon)*r*Math.cos((s.lat+p.lat)/2*r),(s.lat-p.lat)*r)*3958.8;
      if(m<=miles)out.push({s,miles:m});
    }
    return out.sort((x,y)=>x.miles-y.miles);
  }
  /** Millimeters on a day (trace is 0), or -1. */
  mm(s,day){const v=day>=s.from&&day<s.to?this.value[s.at+day-s.from]:MISSING;return v===TRACE?0:v}
  neighbors(s){return s.near||=this.around(s)}
  /** What the nearest three observers who reported had that day, in millimeters. */
  seen(s,day){
    const out=[];
    for(const {s:n} of this.neighbors(s)){const v=this.mm(n,day);if(v>=0&&out.push(v)===3)break}
    return out;
  }
  /** One observer's winters: {end,total,read,whole,lost}. The rule for blanks is the one in snow.js. */
  winters(s){
    if(s.w)return s.w;
    s.w=new Map();
    for(let y=this.year0;y<=this.current;y++){
      const a=winterEnd(y-1,this.first),z=winterEnd(y,this.first);
      if(z<=s.from||a>=s.to)continue;
      let read=0,sum=0,most=0;const blanks=[],stop=y===this.current?Math.min(z,s.to):z;
      for(let d=a;d<stop;d++){
        const v=this.mm(s,d),o=d-a;
        if(v>=0){read++;sum+=v;if(v>most)most=v}
        else if(o>=92&&o<335&&!(d>=s.from&&d<s.to&&this.dry[s.at+d-s.from]===1))blanks.push(d);      // October to May
      }
      if(!read)continue;
      const w={end:y,total:sum/25.4,read,whole:false,lost:0,open:0,most:most/25.4};s.w.set(y,w);
      if(blanks.length>150){w.open=blanks.length;continue}
      for(const d of blanks){const n=this.seen(s,d);if(n.length<2)w.open++;else if(Math.max(...n)>=2.5)w.lost+=n.reduce((p,q)=>p+q,0)/n.length/25.4}
      w.whole=w.open<=5&&w.lost<=Math.max(1,w.total*.1);
      w.part=!w.whole&&w.open<=20&&w.total>0&&w.total>=2*w.lost;
    }
    return s.w;
  }
  /** Usual ratio of two observers' winters, as a natural log, and in how many it was seen. */
  ratio(a,b){
    const A=this.winters(a),B=this.winters(b),d=[];
    for(const [y,w] of A){const v=B.get(y);if(w.whole&&v?.whole&&y<this.current)d.push(Math.log((w.total+2)/(v.total+2)))}
    return {n:d.length,log:mid(d)};
  }
  /** Checks every full winter against the observers around it. w.off is how far the winter is from what they imply, as a
      natural log, and w.with how many could say. w.bad names what is wrong. */
  check(s){
    if(s.checked)return s.w;
    s.checked=true;
    const W=this.winters(s),peers=[],ln=w=>Math.log(w.total+w.lost+2);
    for(const {s:n} of this.neighbors(s)){
      if(s.elev!==null&&n.elev!==null&&Math.abs(s.elev-n.elev)>1500)continue;
      if(this.ratio(s,n).n>=RULES.pairs&&peers.push({s:n,w:this.winters(n)})>=20)break;
    }
    // Each observer has a usual level and each winter a regional one, fitted together by medians. Observers who served
    // through several periods tie the periods together, so a slow change at this one shows even when its neighbors came and went.
    const full=[...W.values()].filter(w=>(w.whole||w.part)&&w.end<this.current).sort((a,b)=>a.end-b.end),group=[{s,w:W},...peers],region=new Map(),level=group.map(()=>0);
    const cells=group.map(p=>full.map(w=>{const v=p.w.get(w.end);return v?.whole||p.s===s&&v?ln(v):NaN}));
    for(let turn=0;turn<12;turn++){
      full.forEach((w,j)=>region.set(w.end,mid(cells.map((c,i)=>c[j]-level[i]).filter(Number.isFinite))));
      cells.forEach((c,i)=>{level[i]=mid(c.map((v,j)=>v-region.get(full[j].end)).filter(Number.isFinite))||0});
    }
    full.forEach((w,j)=>{
      const others=cells.slice(1).map((c,i)=>c[j]-level[i+1]).filter(Number.isFinite);
      w.with=others.length;
      if(others.length<2)return;
      w.off=cells[0][j]-level[0]-mid(others);
      const inches=Math.exp(ln(w))*Math.abs(1-Math.exp(-w.off));
      if(Math.abs(w.off)>RULES.off&&inches>RULES.slack)w.bad='total';
      else if(this.missed(s,w,peers)>Math.max(RULES.slack,w.total*.15))w.bad='storms';
    });
    // A lasting change: five checked winters in a row that average well off.
    const seen=full.filter(w=>w.with>=2&&!w.bad);
    for(let i=0;i+5<=seen.length;i++){
      const g=seen.slice(i,i+5);if(g[4].end-g[0].end>9)continue;
      const m=g.reduce((n,w)=>n+w.off,0)/5,inches=g.reduce((n,w)=>n+Math.abs((w.total+2)-(w.total+2)/Math.exp(w.off)),0)/5;
      if(Math.abs(m)>RULES.drift&&inches>RULES.slack)for(const w of g)if(w.off*m>0&&Math.abs(w.off)>RULES.drift/2)w.drift=true;
    }
    for(const w of seen)if(w.drift)w.bad='drift';
    // An observer once caught sending zeros through a snowy winter is not believed in winters nobody can check either.
    if(full.some(w=>w.bad&&!w.most))for(const w of full)if(!w.most&&!(w.with>=2))w.bad='zeros';
    return W;
  }
  /** Snow in storms (3 in or more over three days at most neighbors) that this observer reported as nothing. */
  missed(s,w,peers){
    const near=peers.slice(0,5).map(p=>p.s),a=winterEnd(w.end-1,this.first)+92,z=a+243;let lost=0;
    for(let d=a+1;d<z;d++){
      let own=0;for(let k=-2;k<=2;k++)own+=Math.max(0,this.mm(s,d+k));
      if(own>=5)continue;
      const v=near.map(n=>{const x=[-1,0,1].map(k=>this.mm(n,d+k));return x.some(q=>q<0)?-1:x[0]+x[1]+x[2]}).filter(x=>x>=0);
      if(v.length<2)continue;
      const m=mid(v);if(m>=76&&Math.min(...v)>=25){lost+=m/25.4;d+=3}
    }
    return lost;
  }
  use(w){return w?.whole&&!w.bad}
  some(w){return w?.part&&!w.bad}
  /** This winter so far can be used from an observer who has kept up and whose last full winters were sound. */
  live(s){
    const w=this.winters(s).get(this.current),end=(Date.parse(this.last)-this.first)/DAY;let last=s.to-1;while(last>=s.from&&this.mm(s,last)<0)last--;
    const before=[...this.check(s).values()].filter(x=>x.end<this.current&&x.end>=this.current-3);
    return !!w?.whole&&end-last<=10&&!before.some(x=>x.bad);
  }
  /** The airport's own official winters stay unless they show less than half of what the neighbors imply. */
  keep(w){return w?.whole&&!(w.bad&&(w.bad==='zeros'||w.off<-Math.LN2))}

  /** The choice for one airport {id,lat,lon,elev,own:[NOAA IDs]}. Costs are in miles. Each winter goes to the usable
      observer with the lowest cost, and the set of observers is the one that costs least in all. */
  pick(a){
    const own=(a.own||[]).map(id=>this.by.get(id)).filter(Boolean),first=this.year0,years=[];
    for(let y=first;y<=this.current;y++)years.push(y);
    const ok=(s,w)=>w?.end===this.current?this.live(s):this.use(w),weight=y=>y===this.current?4:y>=this.current-RULES.recent?2:1;
    const mine=new Map();
    for(const s of own)for(const [y,w] of this.check(s))if((y===this.current?this.live(s):this.keep(w))&&!mine.has(y)){mine.set(y,{s,w})}
    const at={lat:a.lat,lon:a.lon,elev:a.elev},list=[];
    const before=new Set(a.before);       // the observers of the last list stay unless another is clearly better
    for(const {s,miles} of this.around(at,RULES.reach)){
      if(own.includes(s))continue;
      const rise=s.elev===null||a.elev===null?0:Math.abs(s.elev-a.elev)/RULES.feet;
      if(miles+rise>RULES.limit)continue;
      const W=this.check(s),d=[];
      for(const [y,m] of mine){const w=W.get(y);if(this.use(w))d.push(Math.log((w.total+2)/(m.w.total+2)))}
      let base=miles+rise;const level=d.length>=RULES.pairs?mid(d):null;
      if(level!==null)base+=Math.abs(level)*RULES.level;
      if(before.has(s.id))base=Math.max(0,base-RULES.stay);
      if(base<=RULES.limit)list.push({s,miles,base,level,W});
    }
    const cost=(c,y,lead)=>{const w=c.W.get(y);return ok(c.s,w)?c.base+(w.with>=2||y===this.current?0:RULES.unproven)+(lead&&lead!==c?c.gap:0):y<this.current&&this.some(w)&&c.base+RULES.part<RULES.open?c.base+RULES.part+(lead&&lead!==c?c.gap:0):RULES.open};
    const now=new Map(years.map(y=>[y,mine.has(y)?0:RULES.open])),chosen=[],room=RULES.most-new Set([...mine.values()].map(m=>m.s)).size;let lead=null;
    while(chosen.length<room){
      let best=null,gain=RULES.another;
      for(const c of list){
        if(chosen.includes(c))continue;
        // Observers who usually measure much more or less than the main one make the record jump, so they cost more.
        if(lead){if(c.gap===undefined){const r=this.ratio(c.s,lead.s);c.gap=r.n>=RULES.pairs?Math.abs(r.log)*RULES.level:RULES.unproven}if(c.gap>=RULES.off*RULES.level)continue}
        let g=0;for(const y of years){const was=now.get(y);g+=Math.max(0,was-cost(c,y,lead))*weight(y)*(was>=RULES.open?1:.5)}
        if(g>gain){gain=g;best=c}
      }
      if(!best)break;
      if(!lead){lead=best;best.gap=0}
      chosen.push(best);for(const y of years)now.set(y,Math.min(now.get(y),cost(best,y,lead)));
    }
    chosen.sort((x,y)=>x.base+x.gap-y.base-y.gap);
    return {own,mine,chosen,years,empty:years.filter(y=>now.get(y)>=RULES.open)};
  }
  /** One winter as snow.js describes it, with every day's amount in inches. */
  days(s,y){
    const a=winterEnd(y-1,this.first),z=winterEnd(y,this.first),rows=[];
    for(let d=Math.max(a,s.from);d<Math.min(z,s.to);d++){
      const v=this.value[s.at+d-s.from];
      rows.push([new Date(this.first+d*DAY).toISOString().slice(0,10),,,this.dry[s.at+d-s.from]===1?'0.00':'',v===TRACE?'T':v<0?'M':(v/25.4).toFixed(1)]);
    }
    return winter(rows,date=>this.seen(s,(Date.parse(date)-this.first)/DAY).map(v=>v/25.4),y,rows.at(-1)[0]);
  }
  /** The published file for one airport, in the shape the pages read, or null when there is nothing to show. */
  file(a,p=this.pick(a)){
    const list=[...p.own.filter(s=>[...p.mine.values()].some(m=>m.s===s)).map((s,i)=>({s,airport:true,id:'own'+(i||''),miles:0,W:s.w})),...p.chosen.map((c,i)=>({s:c.s,id:'o'+(i+1),miles:c.miles,W:c.W}))];
    if(!list.length)return null;
    const all=new Map(),sources=list.map(c=>{
      const m=new Map();
      for(const [y,w] of c.W){
        const good=y===this.current?this.live(c.s):c.airport?this.keep(w):this.use(w);
        if(!good&&y!==this.current&&!this.some(w))continue;
        const x=this.days(c.s,y);x.whole=good&&y!==this.current;x.sound=good;m.set(y,x);
      }
      all.set(c.id,m);
      let last=c.s.to-1;while(last>c.s.from&&this.mm(c.s,last)<0)last--;
      const usual=[...m.values()].filter(w=>w.whole&&w.end>1991&&w.end<=2021).length;
      return {id:c.id,sid:c.s.id,...names(c.s,a,c.airport),airport:c.airport,miles:c.miles,last:new Date(this.first+last*DAY).toISOString().slice(0,10),usual,rate:usual-c.miles};
    });
    const able=sources.filter(s=>s.usual>=10),lead=(able.length?able:sources).reduce((m,s)=>s.rate>m.rate?s:m);lead.lead=true;
    const left=p.own.flatMap(s=>[...s.w.values()].filter(w=>w.whole&&!this.keep(w)).map(w=>w.end)).filter(y=>!p.mine.has(y));
    const data=assemble({station:a.id,sources,all,today:this.last,current:this.current});
    return data&&{...data,place:a.name,...(left.length&&{left})};
  }
  /** Average winter of the observers around a place, for telling where snow matters. */
  usual(a){
    const v=[];
    for(const {s} of this.around(a,60)){const t=[...this.winters(s).values()].filter(w=>w.whole).map(w=>w.total);if(t.length>=5&&v.push(t.reduce((p,q)=>p+q,0)/t.length)===5)break}
    return v.length?mid(v):null;
  }
}
const title=t=>t.toLowerCase().replace(/(^|[\s\-/(.])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\bMc([a-z])/g,(m,c)=>'Mc'+c.toUpperCase());
/** What to call an observer: the town, and who measured. */
function names(s,a,airport){
  if(airport)return {name:'The airport',at:'the airport',who:'Airport weather station'};
  const station=/^USW|^CA.{9}$/.test(s.id),raw=s.name.replace(/\s+\d*\.?\d+\s*[NSEW]{1,3}\b.*$/,'').replace(/\bSTN\b/,'STATION').replace(/\bLK\b/,'LAKE').replace(/^N /,'NORTH ').replace(/^S /,'SOUTH ').replace(/^E /,'EAST ').replace(/^W /,'WEST ').replace(/\s+(?:NO\.?|#)\s*\d+$/,'').replace(/\s+\d+$/,'').trim()||s.name;
  const at=title(raw.replace(/\b(?:INTL|MUNI|RGNL|CO|MEM|FLD)?\s*(?:AP|ARPT)\b.*/,m=>station?m:'').trim()||raw).replace(/\bAp\b/,'airport').replace(/\bIntl\b/,'International').replace(/\bMuni\b/,'Municipal').replace(/\bRgnl\b/,'Regional').replace(/\bCo\b/,'County').replace(/\b(Wso|Wsfo|Wb|Wfo|Afb|Aaf|Nas|Faa|Ne|Nw|Se|Sw|Nnw|Nne|Sse|Ssw|Ene|Ese|Wnw|Wsw)\b/g,m=>m.toUpperCase());
  return {name:at,at,who:(station?'Weather station at ':'Volunteer observer in ')+at};
}
module.exports={names,Store,RULES,MISSING,TRACE,mid};

'use strict';
const EventNarrative=(()=>{
const cache=new Map(),H=3600000;
async function annual(id,y){
 const path='../data/'+id+'/'+y+'.csv.gz';
 if(!cache.has(path)){
  if(cache.size>=24)cache.delete(cache.keys().next().value);
  const task=(async()=>{
   const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),60000);
   try{
    const r=await fetch(path,{signal:ctrl.signal});if(!r.ok)throw Error(path);
    const raw=new Uint8Array(await r.arrayBuffer());
    const txt=raw[0]===31&&raw[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(raw);
    if(!txt.startsWith('station,valid,'))throw Error('Invalid annual file');
    return txt
   }finally{clearTimeout(timeout)}
  })();
  cache.set(path,task);task.catch(()=>cache.delete(path))
 }
 return cache.get(path)
}
function extract(text,from,to){
 const lines=text.split('\n'),keys=lines.shift().trim().split(','),list=[];
 for(const line of lines){
  const date=line.slice(line.indexOf(',')+1,line.indexOf(',')+11);
  if(date<from||date>to)continue;
  const cols=line.split(','),get=k=>cols[keys.indexOf(k)]?.trim()||'';
  const num=k=>{const v=get(k);return v&&Number.isFinite(+v)?+v:null};
  const ts=Date.parse(get('valid').slice(0,16).replace(' ','T')+':00Z');
  if(!Number.isFinite(ts))continue;
  const t=num('tmpf'),td=num('dwpf'),p=num('mslp'),v=num('vsby'),w=num('sknt'),g=num('gust'),dir=num('drct');
  const sky=[1,2,3,4].map(i=>({CLR:0,SKC:0,FEW:2,SCT:4,BKN:6,OVC:8,VV:9})[get('skyc'+i)]).filter(Number.isFinite);
  list.push({ts,t,td,p,v,w,skyCode:sky.length?Math.max(...sky):null,g:g>100||(g>60&&g>3*(w||0))?null:g,dir,wx:get('wxcodes')==='M'?'':get('wxcodes')})
 }
 return list
}
// All timestamps are station-local wall times stored on a nominal UTC grid.
const date=t=>new Date(t).toISOString().slice(0,10);
const when=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'UTC'});
const compass=r=>r.w>0&&r.dir!=null&&r.dir>=0&&r.dir<=360?'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')[Math.round(r.dir/22.5)%16]:'';
const show=n=>String(+n.toFixed(2));
function weather(code){
 const found=new Set();
 for(let token of (code||'').split(/\s+/)){
  if(token.startsWith('VC'))continue;
  token=token.replace(/(?:BL|DR)(SN|DU|SA)/g,'');
  for(const [part,name] of [['FZRA','freezing rain'],['FZDZ','freezing drizzle'],['RA','rain'],['DZ','drizzle'],['SN','snow'],['PL','ice pellets'],['IP','ice pellets'],['TS','thunderstorms']]){
   if(token.includes(part)){found.add(name);token=token.replace(part,'')}
  }
 }
 return [...found].sort().join(' and ')
}
function nearest(list,t){
 let best=null;
 for(const r of list)if(Math.abs(r.ts-t)<=H/2&&(!best||Math.abs(r.ts-t)<Math.abs(best.ts-t)))best=r;
 return best
}
function peers(stations,id){
 const s=stations[id];if(!s)return [];
 const dist=x=>Math.hypot(x.lat-s.lat,(x.lon-s.lon)*Math.cos(s.lat*Math.PI/180));
 return Object.keys(stations).filter(k=>k!==id&&stations[k].tz===s.tz&&dist(stations[k])<=2.2)
  .sort((a,b)=>dist(stations[a])-dist(stations[b]))
}
function summarize({id,series,near=[],start,end,anchor,context=false}){
 const lines=[],marks=[],all=series[id]||[],rs=all.filter(r=>r.ts>=start&&r.ts<end);
 const mark=(title,r,key)=>{if(r)marks.push({title,ts:r.ts,key})};
 const extreme=(k,min=false)=>rs.reduce((a,r)=>r[k]!=null&&(!a||(min?r[k]<a[k]:r[k]>a[k]))?r:a,null);
 if(!rs.length)return {lines:['No routine reports for '+id+' in this interval.'],marks};
 const first=rs[0],last=rs.at(-1),gust=extreme('g'),wind=extreme('w'),low=extreme('p',true),vis=extreme('v',true);
 const same=date(first.ts)===date(last.ts);
 const stamp=r=>same&&date(r.ts)===date(first.ts)?when(r.ts).split(', ').at(-1):when(r.ts);
 const min=extreme('t',true),max=extreme('t');
 const gap=rs.some((r,i)=>i&&r.ts-rs[i-1].ts>1.6*H)||first.ts-start>H||end-last.ts>H;
 const intro=id+' · '+new Date(first.ts).getUTCFullYear()+' · '+rs.length+' routine report'+(rs.length===1?' at '+when(first.ts):'s from '+when(first.ts)+' to '+stamp(last));
 lines.push(intro+'.'+(gap?' Coverage has gaps.':''));
 const trends=[];
 const temps=rs.filter(r=>r.t!=null),pressures=rs.filter(r=>r.p!=null);
 if(temps.length){
  const a=temps[0],b=temps.at(-1);
  if(Math.round(min.t)===Math.round(max.t))trends.push('The reported temperature was '+Math.round(min.t)+'°F.');
  else if(temps.length===2)trends.push('Temperature '+(b.t>a.t?'rose':'fell')+' from '+Math.round(a.t)+'°F to '+Math.round(b.t)+'°F.');
  else trends.push('Temperatures ranged from '+Math.round(min.t)+'°F at '+stamp(min)+' to '+Math.round(max.t)+'°F at '+stamp(max)+'.');
 }
 if(low){
  const a=pressures[0],b=pressures.at(-1);
  let text=a.p>low.p?'Sea-level pressure fell '+show(a.p-low.p)+' hPa from '+a.p+' hPa at '+stamp(a)+' to '+low.p+' hPa at '+stamp(low):'The lowest reported sea-level pressure was '+low.p+' hPa at '+stamp(low);
  if(b.ts>low.ts&&b.p>low.p)text+=', then rose to '+b.p+' hPa by '+stamp(b);
  trends.push(text+'.')
 }
 if(trends.length)lines.push(trends.join(' '));
 const winds=[],d=rs.find(compass),e=rs.findLast(compass);
 const peak=gust||wind;
 if(peak)winds.push((gust?'The strongest reported gust was '+gust.g:'The highest sustained wind was '+wind.w)+' kt'+(compass(peak)?' from the '+compass(peak):'')+' at '+stamp(peak)+'.');
 if(d&&e&&compass(d)!==compass(e))winds.push('Wind was from the '+compass(d)+' at '+stamp(d)+' and the '+compass(e)+' at '+stamp(e)+'.');
 if(winds.length)lines.push(winds.join(' '));
 const phases=[];
 for(const r of rs){
  const wx=weather(r.wx);
  if(wx&&wx!==phases.at(-1)?.wx)phases.push({wx,r})
 }
 const sky=[];
 if(phases.length){
  const display=phases.length>4?[...phases.slice(0,2),...phases.slice(-2)]:phases;
  if(phases.length===1&&rs.every(r=>weather(r.wx)===phases[0].wx)){
   sky.push((rs.length===2?'Both reports':rs.length===1?'The report':'All reports')+' included '+phases[0].wx+'.')
  }else sky.push('Reports included '+display.map(x=>x.wx+' at '+stamp(x.r)).join(', then ')+'.'+(phases.length>4?' Intermediate changes omitted.':''));
  if(phases[1])mark('Weather change',phases[1].r,'v')
 }
 if(vis){
  const flat=rs.length>1&&rs.every(r=>r.v===vis.v);
  sky.push(flat?'Visibility was '+vis.v+' mi in every report.':'The lowest reported visibility was '+vis.v+' mi at '+stamp(vis)+'.')
 }
 if(sky.length)lines.push(sky.join(' '));
 if(context){
  const side=[];
  for(const r of [all.findLast(x=>x.ts<start),all.find(x=>x.ts>=end)]){
   if(!r||Math.min(Math.abs(first.ts-r.ts),Math.abs(last.ts-r.ts))>1.5*H)continue;
   const info=[weather(r.wx),r.t!=null?Math.round(r.t)+'°F':'',r.g!=null?'gusts to '+r.g+' kt':'',r.v!=null?r.v+' mi visibility':''].filter(Boolean);
   if(info.length)side.push(stamp(r)+' · '+info.join(', '))
  }
  if(side.length)lines.push('Outside the match — '+side.join(' / ')+'.')
 }
 const pivot=(anchor!=null&&nearest(rs,anchor))||gust||low||vis||first;
 const matches=[];
 for(const k of near){
  const r=nearest(series[k]||[],pivot.ts);if(!r)continue;
  const diff=r.t!=null&&pivot.t!=null?r.t-pivot.t:0;
  const facts=[r.t!=null?Math.round(r.t)+'°F'+(Math.abs(diff)>=1?' ('+Math.round(Math.abs(diff))+'°F '+(diff<0?'colder':'warmer')+')':''):'',r.g!=null?'gust '+r.g+' kt':'',r.v!=null&&r.v<10?r.v+' mi visibility':''].filter(Boolean);
  if(facts.length)matches.push(k+' at '+stamp(r)+' · '+facts.join(', '));
  if(matches.length===2)break
 }
 if(matches.length)lines.push('Nearby observations within 30 minutes of '+id+' at '+stamp(pivot)+(pivot.t!=null?' ('+Math.round(pivot.t)+'°F)':'')+' — '+matches.join('. ')+'.');
 mark('First report',first,'t');mark('Peak gust',gust,'g');mark('Lowest pressure',low,'p');
 if(vis&&vis.v<10)mark('Lowest visibility',vis,'v');
 if(min&&min.t!==max.t){mark('Coldest',min,'t');mark('Warmest',max,'t')}
 mark('Last report',last,'t');
 return {lines,marks:marks.sort((a,b)=>a.ts-b.ts)}
}
function render(box,summary,jump){
 box.replaceChildren();
 for(const text of summary.lines){
  const p=document.createElement('p');p.textContent=text;box.append(p)
 }
 if(jump)for(const m of summary.marks){
  const b=document.createElement('button');b.type='button';b.textContent=m.title+' · '+when(m.ts);
  b.onclick=()=>jump(m);box.append(b)
 }
}
async function discover(box,options){
 let {stations,id,start,end,anchor}=options;
 const neighbors=peers(stations,id).slice(0,2),series={};
 const span=14*24*H;
 const clipped=end-start>span;
 if(clipped){start=Math.min(end-span,Math.max(start,anchor-6*24*H));end=start+span}
 const from=date(start-H),to=date(end+H),failed=[];
 await Promise.all([id,...neighbors].map(async k=>{
  series[k]=[];
  for(let y=+from.slice(0,4);y<=+to.slice(0,4);y++){
   if(!stations[k].eventYears.includes(y))continue;
   try{series[k].push(...extract(await annual(k,y),from,to))}
   catch{failed.push(k+' '+y)}
  }
  series[k].sort((a,b)=>a.ts-b.ts)
 }));
 if(!box.isConnected)return;
 const summary=summarize({id,series,near:neighbors,start,end,anchor,context:!clipped});
 if(clipped)summary.lines.unshift('Showing a 14-day excerpt around the selected point in this longer match.');
 render(box,summary);
 if(failed.length){
  const retry=document.createElement('button');retry.textContent='Retry missing data · '+failed.join(', ');
  retry.onclick=()=>{retry.disabled=true;discover(box,options)};box.append(retry)
 }
}
return {annual,extract,peers,summarize,discover,render,weather};
})();
if(typeof module!=='undefined')module.exports=EventNarrative;

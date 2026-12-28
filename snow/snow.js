// Snowfall by winter for a station whose own record has gaps, from the observers around it. Each winter comes from one
// named observer and amounts are never mixed or adjusted. Used by nightly.cjs, the page, the station pages and the tests.
(()=>{
  'use strict';
  const DAY=86400000,finite=Number.isFinite,iso=t=>new Date(t).toISOString().slice(0,10);
  // Order matters: a winter goes to the first observer who measured all of it. `winters` limits an observer to the
  // years (named for the spring) when snowfall was really measured there. `near` are official stations that tell
  // whether a blank day could have had snow. To add a station, add it here.
  const STATIONS={
    KPSM:{near:['KCON','KPWM'],sources:[
      {id:'pease',sid:'KPSM',name:'Pease',who:'Pease Air Force Base weather station',winters:[1956,1971]},
      {id:'portsmouth',sid:'USC00276980',name:'Portsmouth observer',at:'Portsmouth',who:'Volunteer observer in Portsmouth',winters:[1955,1973]},
      {id:'greenland',sid:'USC00273626',name:'Greenland',who:'Volunteer observer in Greenland',winters:[1974,9999],now:true},
      {id:'northhampton',sid:'USC00276070',name:'North Hampton',who:'Volunteer observer in North Hampton',winters:[2004,9999]}
    ]}
  };
  const NORMAL=[1991,2020],MONTHS=[7,8,9,10,11,12,1,2,3,4,5,6];
  const winterOf=date=>+date.slice(0,4)+(+date.slice(5,7)>6?1:0),label=end=>`${end-1}–${String(end).slice(2)}`;
  const round=v=>Math.round(v*10)/10,sum=a=>a.reduce((n,v)=>n+v,0);
  /** Snowfall as text from the store: a number, or null when nothing usable was entered. T counts as 0. The total of
      several days (A) belongs to the last of them. */
  const inches=v=>v==='T'?0:/^\d+(\.\d+)?A?$/.test(v)?parseFloat(v):null;
  const miles=([a,b],[c,d])=>{const r=Math.PI/180,x=(c-a)*r*Math.cos((b+d)/2*r),y=(d-b)*r;return Math.hypot(x,y)*3958.8};

  /** One observer's winter. A blank is taken as no snow in summer, when the same observer measured no precipitation, or
      when neither nearby station had 0.1 in. Any other blank is a gap, with what the nearby stations averaged. */
  function winter(rows,near,end,through){
    const w={end,days:{},gaps:{},months:Array(12).fill(0),total:0,read:0,filled:0};
    let several=0;
    for(const [date,,,rain,text] of rows){
      const m=+date.slice(5,7);
      if(date>through)break;
      if(text==='S'){several++;continue}                        // part of the next total
      const v=inches(text);
      if(v!==null){
        w.read++;if(text==='T'||v>0)w.days[date]=v;
        w.months[MONTHS.indexOf(m)]+=v;w.total+=v;several=0;continue;
      }
      if(m>5&&m<10||rain==='0.00'){if(m<6||m>9)w.filled++;continue}
      const seen=near.map(n=>inches(n.get(date)?.[4]??'M')).filter(x=>x!==null);
      if(seen.length&&Math.max(...seen)<.1){w.filled++;continue}
      w.gaps[date]=seen.length?round(sum(seen)/seen.length):null;
    }
    w.total=round(w.total);w.months=w.months.map(round);
    const lost=sum(Object.values(w.gaps).map(v=>v??0)),unknown=Object.values(w.gaps).filter(v=>v===null).length+several;
    w.lost=round(lost);
    // Whole when what the gaps could hide is small beside the total.
    w.whole=w.read>0&&unknown<=5&&lost<=Math.max(1,w.total*.1);
    return w;
  }

  /** The published file for one station. `read(sid)` returns a station from the store of daily records, or null. */
  function build(station,read){
    const plan=STATIONS[station],near=plan.near.map(sid=>new Map((read(sid)?.rows||[]).map(r=>[r[0],r]))),home=read(plan.sources[0].sid);
    if(!home||near.some(n=>!n.size))throw Error('A record needed for the comparison is missing');
    const sources=plan.sources.map(s=>{
      const book=read(s.sid);
      if(!book)throw Error('No record for '+s.name);
      const by=new Map();
      for(const r of book.rows){const y=winterOf(r[0]);if(y<s.winters[0]||y>s.winters[1])continue;if(!by.has(y))by.set(y,[]);by.get(y).push(r)}
      const last=book.rows.findLast(r=>inches(r[4])!==null)?.[0];
      return {...s,ll:book.ll,elev:book.elev,by,last};
    });
    const current=winterOf(home.through),all=new Map(sources.map(s=>[s.id,new Map([...s.by].map(([y,rows])=>{
      // The first and last winters on file must cover October to May.
      const w=winter(rows,near,y,s.last),a=rows[0][0],z=rows.at(-1)[0];
      if(a>`${y-1}-10-01`||z<`${y}-05-31`||s.last<`${y}-05-01`)w.whole=false;
      return [y,w]}))]));
    const list=[],days={},gaps={},first=Math.min(...sources.map(s=>s.winters[0]));
    for(let y=first;y<current;y++){
      const have=sources.map(s=>({s,w:all.get(s.id).get(y)})).filter(x=>x.w?.read);
      const pick=have.find(x=>x.w.whole)||have.sort((a,b)=>a.w.lost-b.w.lost)[0];
      if(!pick)continue;
      const {s,w}=pick,peers=[...all.get(s.id).values()].filter(x=>x.whole&&x.end<current),most=Object.entries(w.days).reduce((m,d)=>d[1]>(m?.[1]||0)?d:m,null);
      list.push({end:y,source:s.id,total:w.total,months:w.months,most,whole:w.whole,...(w.whole&&{rank:1+peers.filter(x=>x.total>w.total).length,of:peers.length}),...(w.lost>=.1&&{lost:w.lost})});
      Object.assign(days,w.days);Object.assign(gaps,w.gaps);
    }
    const lead=sources.find(s=>s.now),mine=[...all.get(lead.id).values()].filter(w=>w.whole&&w.end<current),normal=mine.filter(w=>w.end>NORMAL[0]&&w.end<=NORMAL[1]+1);
    // Winters 1991–92 to 2020–21 hold the thirty seasons that began in 1991 to 2020.
    const w=all.get(lead.id).get(current);let now=null;
    if(w?.read&&winterOf(lead.last)===current){
      const md=lead.last.slice(5),upto=x=>sum(Object.entries(x.days).filter(([d])=>d<=(md>'06-30'?x.end-1:x.end)+'-'+md).map(d=>d[1]));
      now={end:current,source:lead.id,through:lead.last,total:w.total,months:w.months,usual:round(sum(normal.map(upto))/normal.length),...(w.lost>=.1&&{lost:w.lost})};
      Object.assign(days,w.days);Object.assign(gaps,w.gaps);
    }
    // How observers compare over winters both measured in full.
    const pairs=[];
    sources.forEach((a,i)=>sources.slice(i+1).forEach(b=>{
      const both=[...all.get(a.id).values()].filter(x=>x.whole&&x.end<current&&all.get(b.id).get(x.end)?.whole).map(x=>[x.total,all.get(b.id).get(x.end).total]);
      if(both.length>=5)pairs.push({a:a.id,b:b.id,winters:both.length,means:[0,1].map(k=>round(sum(both.map(x=>x[k]))/both.length))});
    }));
    return {station,through:lead.last,
      sources:sources.map(s=>({id:s.id,name:s.name,at:s.at||s.name,who:s.who,sid:s.sid,miles:round(miles(home.ll,s.ll)),used:list.filter(x=>x.source===s.id).length})),
      winters:list,now,normal:{source:lead.id,from:NORMAL[0],to:NORMAL[1],winters:normal.length,total:round(sum(normal.map(x=>x.total))/normal.length),months:MONTHS.map((_,k)=>round(sum(normal.map(x=>x.months[k]))/normal.length))},
      pairs,days:Object.fromEntries(Object.entries(days).sort()),gaps:Object.fromEntries(Object.entries(gaps).filter(([,v])=>v===null||v>0).sort())};
  }

  /** Snowfall from one date to another, both included: {total, names, most, trace, gap} or null when nobody was measuring. */
  function period(data,from,to){
    if(to>data.through)to=data.through;
    if(from>to)return null;
    const used=new Set();let total=0,most=null,trace=false,gap=0,open=0,n=0;
    const by=new Map(data.winters.concat(data.now||[]).map(w=>[w.end,w]));
    for(let t=Date.parse(from),z=Date.parse(to);t<=z;t+=DAY){
      const d=iso(t),w=by.get(winterOf(d)),v=data.days[d];n++;
      if(!w){open++;continue}
      used.add(w.source);
      if(v>0){total+=v;if(!most||v>most[1])most=[d,v]}else if(v===0)trace=true;
      if(d in data.gaps){if(data.gaps[d]===null)open++;else gap+=data.gaps[d]}
    }
    if(!used.size||open>n*.1)return null;
    const names=[...used].map(id=>data.sources.find(s=>s.id===id));
    return {total:round(total),names,most,trace:trace&&!total,through:to,short:gap>Math.max(1,total*.1)||n<=31&&gap>=.5};
  }

  /** What is usual from one date to another, where there is an average for it: whole months, or this winter so far. */
  function usual(data,from,to){
    const N=data.normal,now=data.now,[a,m]=from.split('-').map(Number),[b,k,d]=to.split('-').map(Number),n=(b-a)*12+k-m+1;
    if(now&&from===`${now.end-1}-07-01`&&to>=now.through&&winterOf(to)===now.end)return now.usual;
    if(!from.endsWith('-01')||d!==new Date(Date.UTC(b,k,0)).getUTCDate()||n<1||n>12)return null;
    return n===12?N.total:round(sum(Array.from({length:n},(_,i)=>N.months[MONTHS.indexOf((m-1+i)%12+1)])));
  }

  const cache=new Map();
  /** The nightly file. Copies and previews of the site without one read the published file. */
  function load(station,root='data/'){
    if(!STATIONS[station])return Promise.resolve(null);
    if(!cache.has(station)){
      const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
      const file=`snow/${station}.json`;
      cache.set(station,get(root+file).catch(()=>get('https://dsmichaud.github.io/climate/data/'+file)).catch(e=>{cache.delete(station);throw e}));
    }
    return cache.get(station);
  }
  const api={STATIONS,MONTHS,has:id=>Object.hasOwn(STATIONS,id),build,period,usual,load,label,winterOf,inches,winter};
  if(typeof module==='object'&&module.exports)module.exports=api;else window.SnowHistory=api;
})();

// Snowfall by winter for a station whose own record has gaps, from the observers around it. Each winter comes from one
// named observer and amounts are never mixed or adjusted. Used by nightly.cjs, the page, the station pages and the tests.
(()=>{
  'use strict';
  const DAY=86400000,finite=Number.isFinite,iso=t=>new Date(t).toISOString().slice(0,10);
  // Order matters: a winter goes to the first observer who measured all of it. `winters` limits an observer to the
  // years (named for the spring) when snowfall was really measured there, and `skip` leaves out winters that the
  // observers around it contradict (reasons in README.md). `lead` is the observer whose averages describe the place.
  // `near` are official stations that tell whether a blank day could have had snow. `ll` is the airport, and `own`
  // the last year it measured snowfall itself. To add a station, add it here.
  const vol=(id,sid,at,winters,more={})=>({id,sid,name:at,at,who:'Volunteer observer in '+at,winters,...more});
  const STATIONS={
    KPSM:{place:'Portsmouth',site:'Pease',ll:[-70.81667,43.08333],own:1970,near:['KCON','KPWM'],sources:[
      {id:'pease',sid:'KPSM',name:'Pease',who:'Pease Air Force Base weather station',winters:[1956,1971],airport:true},
      vol('portsmouth','USC00276980','Portsmouth',[1955,1973],{name:'Portsmouth observer'}),
      vol('greenland','USC00273626','Greenland',[1974,9999],{lead:true}),
      vol('northhampton','USC00276070','North Hampton',[2004,9999])
    ]},
    KDAW:{place:'Rochester',site:'Rochester airport',ll:[-70.929,43.284],near:['KCON','KPWM'],sources:[
      vol('rochester','USC00277253','Rochester',[1990,2012],{lead:true}),
      vol('durham','USC00272174','Durham',[1944,1989]),
      vol('dover','US1NHST0014','Dover',[2010,9999]),
      vol('northberwick','US1MEYK0065','North Berwick',[2017,9999]),
      vol('barrington','US1NHST0040','Barrington',[2017,9999]),
      vol('sanford','USC00177479','Sanford',[2013,9999],{skip:[2026]})
    ]},
    KSFM:{place:'Sanford',site:'Sanford airport',ll:[-70.708,43.394],near:['KCON','KPWM'],sources:[
      vol('sanford','USC00177479','Sanford',[1954,9999],{name:'Sanford observer',skip:[2026]}),
      vol('capeneddick','USC00171131','Cape Neddick',[2001,9999],{lead:true}),
      vol('rochester','USC00277253','Rochester',[1990,2012])
    ]},
    K1P1:{place:'Plymouth',site:'Plymouth airport',ll:[-71.754,43.779],near:['KCON','KBTV'],sources:[
      vol('plymouth','USC00276945','Plymouth',[1952,2007],{name:'Plymouth observer',lead:true}),
      vol('plymouth1','USC00276944','Plymouth',[1941,1951],{name:'Earlier Plymouth observer',who:'Earlier volunteer observer in Plymouth'}),
      vol('campton','USC00271099','Campton',[1943,1968]),
      vol('bristol','US1NHGR0001','Bristol',[2010,9999]),
      vol('wentworth','USC00279091','Wentworth',[1999,9999])
    ]},
    KBVY:{place:'Beverly',site:'Beverly airport',ll:[-70.916,42.584],near:['KBOS','KCON'],sources:[
      vol('middleton','USC00194744','Middleton',[1936,9999],{lead:true}),
      vol('peabody','USC00196245','Peabody',[1967,1995]),
      vol('ipswich','USC00193876','Ipswich',[1937,2009]),
      vol('boxford','US1MAES0012','Boxford',[2012,9999])
    ]},
    KLEB:{place:'Lebanon',site:'Lebanon airport',ll:[-72.304,43.626],own:1989,near:['KCON','KBTV'],sources:[
      {id:'lebanon',sid:'KLEB',name:'Lebanon airport',who:'Lebanon airport weather station',winters:[1949,1989],airport:true},
      vol('hanover','USC00273850','Hanover',[1942,2010],{lead:true,skip:[2005]}),
      vol('woodstock','USC00439984','Woodstock',[2001,9999])
    ]}
  };
  const NORMAL=[1991,2020],FEWEST=10,       // an average needs this many full winters, and so does a rank
    MONTHS=[7,8,9,10,11,12,1,2,3,4,5,6];
  const winterOf=date=>+date.slice(0,4)+(+date.slice(5,7)>6?1:0),label=end=>`${end-1}–${String(end).slice(2)}`;
  const round=v=>Math.round(v*10)/10,sum=a=>a.reduce((n,v)=>n+v,0);
  /** Snowfall as text from the store: a number, or null when nothing usable was entered. T counts as 0. The total of
      several days (A) belongs to the last of them. */
  const inches=v=>v==='T'?0:/^\d+(\.\d+)?A?$/.test(v)?parseFloat(v):null;
  const miles=([a,b],[c,d])=>{const r=Math.PI/180,x=(c-a)*r*Math.cos((b+d)/2*r),y=(d-b)*r;return Math.hypot(x,y)*3958.8};

  /** One observer's winter. `near` is the official stations' days, or a function giving the amounts nearby on a date. A blank is taken as no snow in summer, when the same observer measured no precipitation, or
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
      const seen=typeof near==='function'?near(date):near.map(n=>inches(n.get(date)?.[4]??'M')).filter(x=>x!==null);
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
    const plan=STATIONS[station],near=plan.near.map(sid=>new Map((read(sid)?.rows||[]).map(r=>[r[0],r])));
    if(near.some(n=>!n.size))throw Error('A record needed for the comparison is missing');
    const sources=plan.sources.map(s=>{
      const book=read(s.sid);
      if(!book)throw Error('No record for '+s.name);
      const by=new Map();
      for(const r of book.rows){const y=winterOf(r[0]);if(y<s.winters[0]||y>s.winters[1]||s.skip?.includes(y))continue;if(!by.has(y))by.set(y,[]);by.get(y).push(r)}
      const last=book.rows.findLast(r=>inches(r[4])!==null)?.[0];
      return {...s,ll:book.ll,elev:book.elev,by,last};
    });
    const today=[...near[0].keys()].at(-1),current=winterOf(today),all=new Map(sources.map(s=>[s.id,new Map([...s.by].map(([y,rows])=>{
      // The first and last winters on file must cover October to May.
      const w=winter(rows,near,y,s.last),a=rows[0][0],z=rows.at(-1)[0];
      w.sound=w.whole;                                          // nothing much missing so far
      if(a>`${y-1}-10-01`||z<`${y}-05-31`||s.last<`${y}-05-01`)w.whole=false;
      return [y,w]}))]));
    const data=assemble({station,sources,all,today,current});
    if(!data?.normal)throw Error('Too few winters for an average at '+plan.sources.find(s=>s.lead).name);
    return {...data,sources:data.sources.map((s,i)=>({...s,miles:s.airport?0:round(miles(plan.ll,sources[i].ll))}))};
  }

  /** The file from every observer's winters, `all` (observer to year to winter). Also used by pick.cjs. */
  function assemble({station,sources,all,today,current}){
    const list=[],days={},gaps={},first=Math.min(...[...all.values()].flatMap(m=>[...m.keys()]));
    for(let y=first;y<current;y++){
      const have=sources.map(s=>({s,w:all.get(s.id).get(y)})).filter(x=>x.w?.read);
      const pick=have.find(x=>x.w.whole)||have.sort((a,b)=>a.w.lost-b.w.lost)[0];
      // A winter that nobody measured is left out, and so is one that missed a third or more of its snow.
      if(!pick||!pick.w.whole&&(pick.w.total<2*pick.w.lost||!pick.w.total))continue;
      const {s,w}=pick,peers=[...all.get(s.id).values()].filter(x=>x.whole&&x.end<current),most=Object.entries(w.days).reduce((m,d)=>d[1]>(m?.[1]||0)?d:m,null);
      list.push({end:y,source:s.id,total:w.total,months:w.months,most,whole:w.whole,...(w.whole&&{rank:1+peers.filter(x=>x.total>w.total).length,of:peers.length}),...(w.lost>=.1&&{lost:w.lost})});
      Object.assign(days,w.days);Object.assign(gaps,w.gaps);
    }
    // The latest winter beside every earlier one its observer measured, also those shown from someone closer.
    const z=list.at(-1);
    if(z?.whole){
      const before=[...all.get(z.source).values()].filter(x=>x.whole&&x.end<z.end).sort((a,b)=>b.end-a.end),up=before.find(x=>x.total>=z.total)?.end??null,down=before.find(x=>x.total<=z.total)?.end??null;
      z.since=(up??-1)<=(down??-1)?['most',up]:['least',down];
    }
    // Winters 1991–92 to 2020–21 hold the thirty seasons that began in 1991 to 2020.
    const usualYears=s=>[...all.get(s.id).values()].filter(w=>w.whole&&w.end>NORMAL[0]&&w.end<=Math.min(NORMAL[1]+1,current-1)).sort((a,b)=>a.end-b.end);
    const average=s=>{const n=usualYears(s);return n.length<FEWEST?null:{source:s.id,from:n[0].end-1,to:n.at(-1).end-1,winters:n.length,total:round(sum(n.map(x=>x.total))/n.length),months:MONTHS.map((_,k)=>round(sum(n.map(x=>x.months[k]))/n.length))}};
    const lead=sources.find(s=>s.lead),normals=Object.fromEntries(sources.filter(s=>list.some(x=>x.source===s.id)||s===lead).map(s=>[s.id,average(s)]).filter(([,n])=>n));
    if(!list.length)return null;
    // This winter so far: the first observer with recent reports and nothing much missing.
    const here=sources.map(s=>({s,w:all.get(s.id).get(current)})).filter(x=>x.w?.read&&winterOf(x.s.last)===current),fresh=here.filter(x=>Date.parse(today)-Date.parse(x.s.last)<=10*DAY);
    const best=fresh.find(x=>x.w.sound)||[...fresh].sort((a,b)=>a.w.lost-b.w.lost)[0]||here.sort((a,b)=>a.s.last<b.s.last?1:-1)[0];let now=null;
    if(best){
      const {s,w}=best,md=s.last.slice(5),upto=x=>sum(Object.entries(x.days).filter(([d])=>d<=(md>'06-30'?x.end-1:x.end)+'-'+md).map(d=>d[1])),n=usualYears(s);
      now={end:current,source:s.id,through:s.last,total:w.total,months:w.months,usual:n.length<FEWEST?null:round(sum(n.map(upto))/n.length),...(w.lost>=.1&&{lost:w.lost})};
      Object.assign(days,w.days);Object.assign(gaps,w.gaps);
    }
    // How observers compare over winters both measured in full.
    const pairs=[];
    sources.forEach((a,i)=>sources.slice(i+1).forEach(b=>{
      const both=[...all.get(a.id).values()].filter(x=>x.whole&&x.end<current&&all.get(b.id).get(x.end)?.whole).map(x=>[x.total,all.get(b.id).get(x.end).total]);
      if(both.length>=5)pairs.push({a:a.id,b:b.id,winters:both.length,means:[0,1].map(k=>round(sum(both.map(x=>x[k]))/both.length))});
    }));
    return {station,through:now?.through??sources.find(s=>s.id===list.at(-1).source).last,
      sources:sources.map(s=>({id:s.id,name:s.name,at:s.at||s.name,who:s.who,sid:s.sid,...(s.airport&&{airport:true}),miles:s.airport?0:round(s.miles||0),used:list.filter(x=>x.source===s.id).length})),
      winters:list,now,normal:normals[lead.id]||null,normals,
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
    const names=[...used].map(id=>data.sources.find(s=>s.id===id)).filter((s,i,a)=>a.findIndex(x=>x.at===s.at)===i);
    return {total:round(total),names,most,trace:trace&&!total,through:to,short:gap>Math.max(1,total*.1)||n<=31&&gap>=.5};
  }

  /** What is usual from one date to another for one observer, by default the lead, where there is an average for it:
      whole months, or this winter so far. Null when there is none. */
  function usual(data,from,to,source=data.normal?.source){
    const N=source===data.normal?.source?data.normal:data.normals?.[source],now=data.now?.source===source?data.now:null,[a,m]=from.split('-').map(Number),[b,k,d]=to.split('-').map(Number),n=(b-a)*12+k-m+1;
    if(now&&from===`${now.end-1}-07-01`&&to>=now.through&&winterOf(to)===now.end)return now.usual;
    if(!N||!from.endsWith('-01')||d!==new Date(Date.UTC(b,k,0)).getUTCDate()||n<1||n>12)return null;
    return n===12?N.total:round(sum(Array.from({length:n},(_,i)=>N.months[MONTHS.indexOf((m-1+i)%12+1)])));
  }

  /** What to show for a date the airport did not measure: inches, NaN where nobody nearby knows, or undefined to keep the
      airport's own value. A winter comes whole from one observer. `left` holds winters when the airport sent zeros
      through snow that everyone around it measured. */
  function filler(data){
    const own=new Set(data.sources.filter(s=>s.airport).map(s=>s.id)),by=new Map(data.winters.concat(data.now||[]).map(w=>[w.end,w.source])),left=new Set(data.left);
    return date=>{
      const y=winterOf(date),s=by.get(y);
      if(!s)return left.has(y)?NaN:undefined;
      if(own.has(s))return undefined;
      return date>data.through||date in data.gaps?NaN:data.days[date]??0;
    };
  }
  /** Every day from the first winter on, for ranks: the observers' days, and `own` (day number to inches) for the airport's winters. */
  function series(data,own,limit){
    const at=filler(data),first=data.winters[0];if(!first)return null;
    const base=Date.UTC(first.end-1,6,1)/DAY,out=[],years=new Set();
    for(let t=base;t<=limit;t++){
      const d=iso(t*DAY),v=at(d),x=v===undefined?own(t):v;
      out.push(finite(x)?x:null);if(finite(x))years.add(d.slice(0,4));
    }
    return {base,data:out,years:years.size,mixed:true,name:'Airport and observers nearby'};
  }
  /** The names of the places that filled these dates. */
  function places(data,dates){
    const by=new Map(data.winters.concat(data.now||[]).map(w=>[w.end,w.source])),used=new Set(dates.map(d=>by.get(winterOf(d))));
    return [...new Set(data.sources.filter(s=>used.has(s.id)&&!s.airport).map(s=>s.at))];
  }
  /** The observers who fill winters from a year on, the most used first. */
  function fillers(data,from=0){
    const n={};for(const w of data.winters.concat(data.now||[]))if(w.end>=from)n[w.source]=(n[w.source]||0)+1;
    return data.sources.filter(s=>n[s.id]&&!s.airport).sort((a,b)=>n[b.id]-n[a.id]);
  }

  /* Many airports at once, for the Region pages. build.cjs writes winters/YEAR.json.gz, one file with every airport's days of
     that winter, and winters/all.json.gz with everybody's totals. The stations picked by hand are added from their own files. */
  /** One airport's file by winter: {end: [place or '' for the airport itself, miles, {MMDD: inches}, {MMDD: what a gap may hide}, last day measured if it is not over]},
      null for a winter when the airport sent zeros through snow. */
  function byWinter(data){
    const out={},src=new Map(data.sources.map(s=>[s.id,s])),md=d=>d.slice(5,7)+d.slice(8);
    for(const w of data.winters.concat(data.now||[])){const s=src.get(w.source);out[w.end]=[s.airport?'':s.at,s.airport?0:s.miles,{},{},...(w===data.now?[data.through]:[])]}
    for(const [d,v] of Object.entries(data.days)){const w=out[winterOf(d)];if(w&&v>0)w[2][md(d)]=v}
    for(const [d,v] of Object.entries(data.gaps)){const w=out[winterOf(d)];if(w)w[3][md(d)]=v}
    for(const y of data.left||[])out[y]??=null;
    return out;
  }
  /** Full winters only: [[[place, miles], ...], totals from `first` on, which place measured each]. */
  function totals(data,first,last){
    const by=new Map(data.winters.filter(w=>w.whole).map(w=>[w.end,w])),n=last-first+1,end=Array.from({length:n},(_,i)=>by.get(first+i));
    return [data.sources.map(s=>[s.airport?'':s.at,s.airport?0:s.miles]),end.map(w=>w?w.total:null),end.map(w=>w?data.sources.findIndex(s=>s.id===w.source):null)];
  }
  /** Snowfall over `dates` at one airport. `winter(end)` gives its entry from byWinter, undefined when it has none, and
      `own` is what the daily summaries say, date by date. {snow, from} with `from` naming a measurer who is not the airport. */
  function event(winter,dates,own){
    const blank={snow:NaN,from:null},places=new Map();let total=0,lost=0,known=0,held=false,past=false;
    dates.forEach((d,i)=>{
      const w=winter(winterOf(d)),k=d.slice(5,7)+d.slice(8);
      if(w===undefined||w&&w[4]&&d>w[4]){if(w)past=true;if(finite(own[i])){total+=own[i];known++;places.set('',null)}return}
      held=true;
      if(!w){lost=Infinity;return}
      places.set(w[0],w[0]?{name:w[0],miles:w[1]}:null);
      if(k in w[3]){lost+=w[3][k]??Infinity;return}
      total+=w[2][k]||0;known++;
    });
    // Later days than anybody has sent in, or amounts from the airport and from somebody else, do not make one total.
    const all=own.every(finite)&&own.length?{snow:sum(own),from:null}:blank;
    if(!held)return known?{snow:total,from:null}:blank;
    if(!known||past&&known<dates.length||places.size>1&&places.has('')||lost>Math.max(.5,total*.1))return past?all:blank;
    const names=[...places.values()].filter(Boolean);
    return {snow:round(total),from:names.length?{name:names.map(x=>x.name).join(' and '),miles:Math.max(...names.map(x=>x.miles))}:null};
  }
  /** An average winter from `totals`, when at least six in ten of them were measured in full. */
  function mean([places,t,who],first,y0,y1){
    const at=[];for(let y=y0;y<=y1;y++)if(finite(t[y-first]??NaN))at.push(y-first);
    if(at.length<Math.ceil((y1-y0+1)*.6))return {snow:NaN,from:null};
    const names=[...new Set(at.map(i=>who[i]))].map(i=>places[i]).filter(p=>p[0]);
    return {snow:sum(at.map(i=>t[i]))/at.length,from:names.length?{name:[...new Set(names.map(p=>p[0]))].join(', '),miles:Math.max(...names.map(p=>p[1])),mixed:at.some(i=>!places[who[i]][0])}:null};
  }
  const packs=new Map();
  function pack(name){
    if(!packs.has(name))packs.set(name,index().then(x=>{if(!x)throw Error('The list of airports did not load');return gz(`${FILES}winters/${name}.json.gz?v=${x.v}`)}).catch(e=>{packs.delete(name);throw e}));
    return packs.get(name);
  }
  const byHand=(stations,fn)=>Promise.all(stations.filter(x=>Object.hasOwn(STATIONS,x.id)).map(async x=>fn(x.id,await load(x.id))));
  /** Puts snowfall and who measured it on the stations of fetchRegionDays. Returns how many files did not load; those keep the daily summaries. */
  async function regionDays(stations,dates){
    const years=[...new Set(dates.map(winterOf))],got=new Map(),hand=new Map();let missed=0;
    await Promise.all([...years.map(y=>pack(y).then(p=>got.set(y,p.airports)).catch(()=>missed++)),byHand(stations,(id,d)=>hand.set(id,byWinter(d))).catch(()=>missed++)]);
    for(const x of stations){
      const h=hand.get(x.id),e=event(y=>h?h[y]:got.get(y)?.[x.id],dates,x.snowDays||[]);
      x.snow=e.snow;x.snowFrom=e.from;
    }
    return missed;
  }
  /** The same for an average winter, those ending y0 to y1. An airport in neither list hardly ever has snow and keeps its own average. */
  async function regionAverages(stations,y0,y1){
    const p=await pack('all'),hand=new Map();
    await byHand(stations,(id,d)=>hand.set(id,totals(d,p.first,y1)));
    return stations.map(x=>{const t=hand.get(x.id)||p.airports[x.id];if(!t)return x;const m=mean(t,p.first,y0,y1);return {...x,snow:m.snow,snowFrom:m.from}});
  }
  /** One airport's whole record for ranking a day: {d0, n, sn, years}, or null when it has no file. */
  async function record(id){
    const x=await index();
    if(!Object.hasOwn(STATIONS,id)&&x&&!Object.hasOwn(x.airports,id))return null;
    const W=byWinter(await load(id)),ends=Object.keys(W).filter(y=>W[y]).map(Number);if(!ends.length)return null;
    const d0=Date.UTC(ends[0]-1,6,1)/DAY,n=Date.UTC(ends.at(-1),6,1)/DAY-d0,sn=new Float32Array(n).fill(NaN);
    for(let i=0;i<n;i++){
      const d=iso((d0+i)*DAY),w=W[winterOf(d)],k=d.slice(5,7)+d.slice(8);
      if(w&&!(k in w[3])&&!(w[4]&&d>w[4]))sn[i]=w[2][k]||0;
    }
    return {d0,n,sn,years:ends.length};
  }

  // Airports whose observers were chosen by pick.cjs. The files are on Cloudflare and are made again each day.
  const FILES='https://airports.station-climate.workers.dev/snow/';
  let list=null,asked=null;
  function index(){
    return asked||=fetch(FILES+'index.json',{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(x=>list=x).catch(()=>{asked=null;return null});
  }
  async function gz(url){
    const r=await fetch(url,{signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error(r.status);
    const buf=new Uint8Array(await r.arrayBuffer());
    return JSON.parse(buf[0]===31&&buf[1]===139?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(buf));
  }
  async function picked(id){
    const x=await index();
    if(!x)throw Error('The list of airports did not load');
    if(!Object.hasOwn(x.airports,id))return null;
    return gz(`${FILES}${id}.json.gz?v=${x.v}`);
  }
  /** The record for an airport's own pages, or null when it measured everything itself. */
  async function fill(id){
    if(!Object.hasOwn(STATIONS,id)){const x=await index();if(!x||!x.airports[id]||x.airports[id][2]==='own')return null}
    return load(id);
  }
  const cache=new Map();
  /** The nightly file. Copies and previews of the site without one read the published file. */
  function load(station,root='data/'){
    if(!Object.hasOwn(STATIONS,station)){
      if(!cache.has(station))cache.set(station,picked(station).catch(e=>{cache.delete(station);throw e}));
      return cache.get(station);
    }
    if(!cache.has(station)){
      const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
      const file=`snow/${station}.json`;
      cache.set(station,get(root+file).catch(()=>get('https://dsmichaud.github.io/climate/data/'+file)).catch(e=>{cache.delete(station);throw e}));
    }
    return cache.get(station);
  }
  const api={STATIONS,MONTHS,FEWEST,own:id=>STATIONS[id]?.own,has:id=>Object.hasOwn(STATIONS,id)||!!list&&Object.hasOwn(list.airports,id),index,fill,filler,series,places,fillers,build,assemble,period,usual,load,label,byWinter,totals,event,mean,regionDays,regionAverages,record,winterOf,inches,winter};
  if(typeof module==='object'&&module.exports)module.exports=api;else window.SnowHistory=api;
})();

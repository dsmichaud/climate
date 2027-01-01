// Short cautions about a station's thermometer, for any page to show beside a number. The nightly check-up writes them
// to data/checkup/notes.json. A page loads this file, then:
//     const book=await StationNotes.load('../data/');        // {} when there is nothing to say or it did not load
//     StationNotes.html(book,'KPSM',{to:'2026-12-27',base:'../'})   // '' for a station or a time without a caution
// `from` and `to` are the first and last day the number covers. `metric` gives °C.
(()=>{
  'use strict';
  const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const list=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'';
  const when=since=>{const [y,m]=since.split('-').map(Number);return MONTHS[m-1]+' '+y};
  const amount=(size,metric)=>`${Math.abs(metric?size/1.8:size).toFixed(1)}${metric?'°C':'°F'}`;
  const tone=size=>size>0?'warmer':'cooler',NAME={hi:'highs',lo:'lows'};
  // Moves of the weather station, from the remarks in NOAA's station history (see README.md). The check-up page lists them.
  // A caution names a move only beside a drift that starts within three months of it.
  const MOVES={
    KMHT:[{on:'2022-08-04',far:['half a mile','0.9 km'],way:'southeast'}],
    KGSP:[{on:'2019-12-02',far:['1.5 miles','2.4 km'],way:'north-northeast'}],
    KORH:[{on:'2008-07',far:['40 feet','12 meters'],way:'northwest'}],
    KLEB:[{on:'1998-05-13',far:['1,500 feet','460 meters'],way:'southeast'}],
    KBOS:[{on:'1987-05-13',far:['0.3 miles','0.5 km'],way:'south'}]};
  // Where the remarks say that the automated station has not moved: when it began, and the year of the remark.
  const STAYED={KBOS:['1996-04',2022],KCON:['1996-03',2023],KPWM:['1994-08',2023],KALB:['1995-08',2023],KBTV:['1996-02',2023]};
  const UNKNOWN=['KPSM','KSFM','K1P1']; // not ASOS, and NOAA's file has no remarks
  const onDay=d=>d.length>7?`on ${MONTHS[+d.slice(5,7)-1]} ${+d.slice(8)}, ${d.slice(0,4)}`:`in ${when(d)}`;
  const moved=(m,metric)=>`The weather station was moved about ${m.far[metric?1:0]} ${m.way} ${onDay(m.on)}.`;
  const count=s=>+s.slice(0,4)*12+ +s.slice(5,7);
  function move(id,drift,metric){
    const m=MOVES[id]?.find(m=>drift.some(([,d])=>Math.abs(count(d.since)-count(m.on))<=3));
    return m?moved(m,metric):'';
  }
  /** What is known about moves of a station, in plain sentences. */
  function history(id,metric){
    if(UNKNOWN.includes(id))return 'NOAA keeps no notes on this station, so any move is not known here.';
    const say=(MOVES[id]||[]).map(m=>moved(m,metric)),s=STAYED[id];
    if(s)say.push(`NOAA’s notes from ${s[1]} say the automated station had not moved since it began in ${when(s[0])}.`);
    return say.join(' ')||'NOAA’s notes on this station do not mention a move.';
  }
  /** The parts of a caution that touch the days from `from` to `to`. */
  function touching(note,{from,to}={}){
    const out={drift:[],recent:[]};
    for(const k of ['hi','lo']){
      const d=note?.[k],r=note?.recent?.[k];
      if(d&&(!to||to>=d.since+'-01'))out.drift.push([k,d]);
      if(r&&(!to||to>=r.from)&&(!from||from<=r.to))out.recent.push([k,r]);
    }
    return out;
  }
  /** One to three plain sentences, or ''. With `id`, a known move of the station is named. */
  function text(note,{from,to,metric,id}={}){
    const {drift,recent}=touching(note,{from,to}),say=[];
    if(drift.length){
      const [[k,a],b]=drift;
      say.push(`Since ${when(a.since)}, ${NAME[k]} here have run about ${amount(a.size,metric)} ${tone(a.size)} against nearby airports than in the five years before.`);
      if(b)say.push(`Lows have run about ${amount(b[1].size,metric)} ${tone(b[1].size)} since ${when(b[1].since)}.`);
      const m=move(id,drift,metric);if(m)say.push(m);
    }
    if(recent.length)say.push(`In the last two weeks ${list(recent.map(([k,r])=>`${NAME[k]} ran ${amount(r.size,metric)} ${tone(r.size)}`))} than usual against nearby airports.`);
    return say.join(' ');
  }
  const html=(book,id,{base='',...rest}={})=>{const t=text(book[id],{...rest,id});return t&&`${t} <a href="${base}checkup/?station=${encodeURIComponent(id)}">Station check-up</a>`};
  const kept={};
  const load=(data='data/')=>kept[data]??=fetch(data+'checkup/notes.json',{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(x=>x.version===1?x.notes:{}).catch(()=>{delete kept[data];return {}});
  const api={load,history,moves:id=>MOVES[id]||[],text,html,amount,tone,when,list,touching};
  globalThis.StationNotes=api;if(typeof module!=='undefined')module.exports=api;
})();

/* Station Climate: daily temperature threshold timing and the historical range of seasonal paths. */
const Thresholds=(()=>{
  'use strict';
  const DAY=86400000, mmdd=d=>d.slice(5), asDate=(y,m)=>y+'-'+m;
  const stamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?Date.parse(s+'T00:00:00Z'):NaN;
  const iso=t=>new Date(t).toISOString().slice(0,10);
  const val=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>-150&&Number(v)<160?Number(v):null;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
  const dayLabel=x=>fDate.format(new Date(stamp(x)));
  const MODES={
    warmFirst:{label:'First day at or above',field:'hi',first:true,warm:true,start:'01-01',end:'12-31',threshold:90},
    warmLast:{label:'Last day at or above',field:'hi',first:false,warm:true,start:'01-01',end:'12-31',threshold:90},
    coldSpring:{label:'Last spring day at or below',field:'lo',first:false,warm:false,start:'01-01',end:'06-30',threshold:32},
    coldFall:{label:'First fall day at or below',field:'lo',first:true,warm:false,start:'07-01',end:'12-31',threshold:32},
  };
  function dateRange(a,b){
    const start=stamp(a),end=stamp(b);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return [];
    return Array.from({length:Math.round((end-start)/DAY)+1},(_,i)=>iso(start+i*DAY));
  }
  function rowsByDate(rows){
    const out=new Map();
    for(const r of rows||[]){
      if(!Number.isFinite(stamp(r?.date))||iso(stamp(r.date))!==r.date)continue;
      const hi=val(r.hi),lo=val(r.lo),prev=out.get(r.date);
      out.set(r.date,{hi:hi??prev?.hi??null,lo:lo??prev?.lo??null});
    }
    return out;
  }
  function season(y,mode){return dateRange(asDate(y,mode.start),asDate(y,mode.end));}
  function measure(series,date,mode){return series.get(date)?.[mode.field]??null;}
  function curve(series,dates,mode){
    let best=null;
    const byDate=new Map();
    for(const date of (mode.first?dates:dates.slice().reverse())){
      const v=measure(series,date,mode);
      if(v!==null)best=best===null?v:mode.warm?Math.max(best,v):Math.min(best,v);
      byDate.set(date,best);
    }
    return byDate;
  }
  function crossing(series,dates,mode,threshold){
    return (mode.first?dates:dates.slice().reverse()).find(date=>{
      const v=measure(series,date,mode);
      return v!==null&&(mode.warm?v>=threshold:v<=threshold);
    })??null;
  }
  function sliceDates(y,mode,start,end,preset){
    const days=season(y,mode);
    const project=(s,fallback)=>s&&Number.isFinite(stamp(s))?asDate(y,mmdd(s)):fallback;
    let a=project(start,days[0]),b=project(end,days.at(-1));
    if(preset==='full'){a=days[0];b=days.at(-1);}else if(a>b){b=days.at(-1);}
    if(/^m\d{2}$/.test(preset)){const m=preset.slice(1);a=asDate(y,m+'-01');b=iso(Date.UTC(y,+m,0));}
    if(preset==='30'&&Number.isFinite(stamp(a)))b=iso(stamp(a)+29*DAY);
    return days.filter(x=>x>=a&&x<=b);
  }
  function analysis(obs,fx,mode,y,today,threshold){
    const selected=season(y,mode), past=selected.filter(d=>d<=today), future=selected.filter(d=>d>today);
    const observed=curve(obs,past,mode), forecast=curve(fx,future,mode);
    // Join the running first-threshold path to known observations when available. Do not
    // let a future prediction change the solid observed line, or paint beyond the last return.
    if(mode.first){
      const anchor=observed.get(past.at(-1));
      if(anchor!=null)for(const [d,v] of forecast)if(v!=null)forecast.set(d,mode.warm?Math.max(v,anchor):Math.min(v,anchor));
    }
    const lastForecast=future.filter(d=>measure(fx,d,mode)!=null).at(-1);
    const paths=[];
    const years=[...new Set([...obs.keys()].map(d=>+d.slice(0,4)))].sort((a,b)=>a-b);
    for(const year of years){
      const ds=season(year,mode);
      if(ds.at(-1)>=today||year===y)continue;
      const valid=ds.reduce((n,d)=>n+(measure(obs,d,mode)!=null),0);
      if(valid<Math.ceil(.9*ds.length))continue;
      paths.push({year,valid,days:ds.length,line:curve(obs,ds,mode),cross:crossing(obs,ds,mode,threshold)});
    }
    const crossings=paths.filter(p=>p.cross).sort((a,b)=>mmdd(a.cross).localeCompare(mmdd(b.cross)));
    const historical=selected.map(date=>{
      const mm=mmdd(date),vs=paths.map(p=>p.line.get(asDate(p.year,mm))).filter(Number.isFinite);
      return {date,min:vs.length?Math.min(...vs):null,max:vs.length?Math.max(...vs):null,n:vs.length};
    });
    const firstForecast=future.find(d=>measure(fx,d,mode)!=null);
    for(const d of future)if(measure(fx,d,mode)==null)forecast.set(d,null);
    return {paths,crossings,historical,observed,forecast,firstForecast,lastForecast,joinForecast:mode.first&&firstForecast&&past.length&&stamp(firstForecast)-stamp(past.at(-1))===DAY?past.at(-1):null,
      obsCross:crossing(obs,past,mode,threshold),fxCross:crossing(fx,future,mode,threshold),
      obsCount:past.filter(d=>measure(obs,d,mode)!=null).length,elapsed:past.length,
      fxCount:future.filter(d=>measure(fx,d,mode)!=null).length};
  }
  function step(points,rev,x,y){
    let d='',last=null;
    for(const p of points){
      if(p.v==null){last=null;continue;}
      const xx=x(p.date),yy=y(p.v);
      d+=!last?'M'+xx+' '+yy:rev?'V'+yy+'H'+xx:'H'+xx+'V'+yy;
      last=p;
    }
    return d;
  }
  function graph(a,dates,mode,threshold,formatTemp,width){
    if(!dates.length)return '<p>No dates in this part of the selected season.</p>';
    const observed=dates.map(date=>({date,v:a.observed.get(date)??null}));
    const predicted=dates.map(date=>({date,v:date===a.joinForecast?a.observed.get(date)??null:date>=a.firstForecast&&date<=a.lastForecast?a.forecast.get(date)??null:null}));
    const hist=a.historical.filter(r=>r.date>=dates[0]&&r.date<=dates.at(-1));
    const values=[...observed,...predicted].map(r=>r.v).concat(hist.flatMap(r=>[r.min,r.max])).filter(Number.isFinite);
    if(!values.length)return '<p>No usable temperature values in this window.</p>';
    const W=Math.max(340,Math.min(width||760,1200)),H=300,p={l:55,r:14,t:18,b:43},lo=stamp(dates[0]),hi=stamp(dates.at(-1)),span=Math.max(DAY,hi-lo);
    const low=Math.min(...values),high=Math.max(...values);
    const min=Math.min(low,Math.max(threshold,low-12)),max=Math.max(high,Math.min(threshold,high+12));
    const tick=Math.max(2,[2,5,10,20,30,40,50,100].find(n=>n>=((max-min)||4)/5)||100);
    const ymin=Math.floor(min/tick)*tick, ymax=Math.max(ymin+tick,Math.ceil(max/tick)*tick);
    const x=s=>+(p.l+(stamp(s)-lo)/span*(W-p.l-p.r)).toFixed(1),y=v=>+(H-p.b-(v-ymin)/(ymax-ymin)*(H-p.b-p.t)).toFixed(1);
    const grid=[];
    for(let v=ymin;v<=ymax;v+=tick)grid.push('<line x1="'+p.l+'" x2="'+(W-p.r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="currentColor" opacity=".12"/><text x="'+(p.l-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+esc(formatTemp(v))+'</text>');
    const nt=Math.min(dates.length,W<500?4:7), seen=new Set();
    for(let i=0;i<nt;i++){const z=dates[Math.round(i*(dates.length-1)/Math.max(1,nt-1))],xx=x(z);if(seen.has(z))continue;seen.add(z);
      grid.push('<text x="'+xx+'" y="'+(H-16)+'" text-anchor="'+(i===0?'start':i===nt-1?'end':'middle')+'">'+esc(dayLabel(z))+'</text>');}
    const band=[];
    for(let i=1;i<hist.length;i++){const prev=hist[i-1],r=hist[i];if([prev.min,prev.max,r.min,r.max].some(v=>v==null))continue;
      const chosen=mode.first?prev:r;
      band.push('<rect x="'+x(prev.date)+'" y="'+y(chosen.max)+'" width="'+(x(r.date)-x(prev.date)+.04).toFixed(2)+'" height="'+(y(chosen.min)-y(chosen.max))+'"/>');
    }
    const paths=[['Observed',observed,'#07695d',''],['Forecast',predicted,'#2658ab','6 4']].flatMap(([label,pts,c,dash])=>{
      const path=step(pts,!mode.first,x,y), iv=pts.filter(v=>v.v!=null);
      if(!iv.length)return [];
      return ['<path d="'+path+'" fill="none" stroke="'+c+'" stroke-width="2.6" vector-effect="non-scaling-stroke"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>',
        ...iv.slice(0,1).concat(iv.length>1?iv.slice(-1):[]).map(pt=>'<circle cx="'+x(pt.date)+'" cy="'+y(pt.v)+'" r="3" fill="'+c+'"><title>'+label+' '+esc(dayLabel(pt.date)+': '+formatTemp(pt.v))+'</title></circle>')];
    });
    const outlines=['min','max'].map(k=>'<path d="'+step(hist.map(r=>({date:r.date,v:r[k]})),!mode.first,x,y)+'" fill="none" stroke="#8899a5" stroke-width="1" opacity=".85" vector-effect="non-scaling-stroke"/>').join('');
    const thresholdLine=threshold>=ymin&&threshold<=ymax?
      '<line x1="'+p.l+'" x2="'+(W-p.r)+'" y1="'+y(threshold)+'" y2="'+y(threshold)+'" stroke="#8b571a" stroke-dasharray="2 4" opacity=".8"/>':'';
    return '<svg role="img" aria-label="Temperature (vertical) and dates (horizontal). Solid line is the highlighted year’s observed temperature path; dashed line is forecast." viewBox="0 0 '+W+' '+H+'" style="display:block;width:100%;height:auto;color:inherit;font:11px system-ui;fill:currentColor">'+grid.join('')+'<g fill="#8899a5" opacity=".28">'+band.join('')+'</g>'+outlines+thresholdLine+paths.join('')+'</svg>';
  }
  const state=new WeakMap();
  function render(el,{rows=[],year,rangeStart,rangeEnd,today,forecast,formatTemp=(v)=>Math.round(v)+' °F'}={}){
    const dateNow=Number.isFinite(stamp(today))?today:iso(Date.now());
    const base=rowsByDate(rows), current=+dateNow.slice(0,4);
    const available=[...new Set([current,+year,...[...base.keys()].map(d=>+d.slice(0,4))])].filter(y=>Number.isInteger(y)&&y>=1800&&y<=current).sort((a,b)=>b-a);
    const prev=state.get(el);
    const s={year:prev?.year??(available.includes(+year)?+year:available[0]),mode:prev?.mode??'warmFirst',temp:prev?.temp??{},period:prev?.period??(rangeStart&&rangeEnd?'given':'full'),pending:!!forecast,error:false,fx:new Map(),start:prev?.start??rangeStart};
    state.set(el,s);
    function paint(){
      if(state.get(el)!==s)return;
      const mode=MODES[s.mode], threshold=s.temp[s.mode]??mode.threshold;
      const a=analysis(base,s.fx,mode,s.year,dateNow,threshold);
      const dates=sliceDates(s.year,mode,s.period==='30'?(s.start||asDate(s.year,mode.start)):rangeStart,rangeEnd,s.period);
      const exact=a.crossings[0], latest=a.crossings.at(-1), estimated=s.year===current&&s.pending?'Forecast loading…':s.year===current&&s.error?'Forecast unavailable.':'';
      const desc=mode.warm?'Daily highs':'Daily lows';
      const crossingDesc=a.obsCross?dayLabel(a.obsCross)+(s.year===current&&dateNow<asDate(current,mode.end)?' so far':''):'not observed';
      const forecastChangesCrossing=a.fxCross&&(!mode.first||!a.obsCross);
      const forecastDesc=forecastChangesCrossing?' <strong>Forecast crossing:</strong> '+esc(dayLabel(a.fxCross))+'.':a.fxCount?(mode.first&&a.obsCross?' Forecast extends through '+esc(dayLabel(a.lastForecast))+'.':' No forecast crossing within available days.'):estimated?' '+esc(estimated):'';
      const histDesc=!a.paths.length?'No other seasons meet the coverage requirement.':!exact?'No qualifying historical year crossed this threshold.':dayLabel(exact.cross)+' ('+exact.year+') to '+dayLabel(latest.cross)+' ('+latest.year+'); crossed in '+a.crossings.length+' of '+a.paths.length+' eligible seasons.';
      const opts=(ls,selected)=>ls.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(selected)?' selected':'')+'>'+esc(l)+'</option>').join('');
      const months=(mode.start==='01-01'?mode.end==='06-30'?[1,2,3,4,5,6]:[1,2,3,4,5,6,7,8,9,10,11,12]:[7,8,9,10,11,12]).map(i=>['m'+String(i).padStart(2,'0'),new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long'}).format(new Date(Date.UTC(2000,i-1,1)))]);
      const windows=[['full','Full season'],...(rangeStart&&rangeEnd?[['given','Selected date range']]:[]),['30','30 days'],...months];
      el.innerHTML='<div class="ctl th-controls">'+
        '<label class="tsel">Measure <select data-th-mode>'+opts(Object.entries(MODES).map(([k,v])=>[k,v.label]),s.mode)+'</select></label>'+
        '<label class="tsel">Threshold (°F) <input data-th-temp type="number" min="-100" max="135" step="1" value="'+threshold+'"></label>'+
        '<label class="tsel">Highlight year <select data-th-year>'+opts(available.map(v=>[v,v]),s.year)+'</select></label>'+
        '<label class="tsel">Show <select data-th-period>'+opts(windows,s.period)+'</select></label>'+(s.period==='30'?'<label class="tsel">Start date <input data-th-start type="date" value="'+esc((s.start&&Number.isFinite(stamp(s.start)))?asDate(s.year,mmdd(s.start)):asDate(s.year,mode.start))+'"></label>':'')+'</div>'+
        '<p class="pnote"><strong>Historical crossing dates:</strong> '+esc(histDesc)+'</p>'+
        '<p class="pnote"><strong>'+s.year+' observed:</strong> '+esc(crossingDesc)+' ('+a.obsCount+' of '+a.elapsed+' elapsed season days usable).' +forecastDesc+'</p>'+
        '<p class="pnote">Gray band: historical range · Teal: observed · Dashed blue: forecast · Dotted amber: '+esc(formatTemp(threshold))+'</p>'+
        graph(a,dates,mode,threshold,formatTemp,el.clientWidth)+
        '<p class="pnote">'+desc+' are shown as the seasonal running '+(mode.warm?'maximum':'minimum')+(mode.first?'':' counting backward from the season’s end')+'. Historical seasons require at least 90% reported '+desc.toLowerCase()+'; missing days can shift crossing dates. Date-range changes zoom the chart without restarting the seasonal calculation. Forecast dates are provisional.</p>';
      el.querySelector('[data-th-mode]').onchange=e=>{s.mode=e.target.value;paint();};
      el.querySelector('[data-th-year]').onchange=e=>{s.year=+e.target.value;paint();};
      el.querySelector('[data-th-period]').onchange=e=>{s.period=e.target.value;paint();};
      const dateInput=el.querySelector('[data-th-start]');if(dateInput)dateInput.onchange=e=>{if(Number.isFinite(stamp(e.target.value))){s.start=e.target.value;paint();}};
      el.querySelector('[data-th-temp]').onchange=e=>{const n=Number(e.target.value);if(e.target.value!==''&&Number.isFinite(n)&&n>=-100&&n<=135)s.temp[s.mode]=n;paint();};
    }
    paint();
    if(forecast)Promise.resolve(forecast).then(data=>{s.pending=false;s.fx=rowsByDate(Array.isArray(data)?data:data?.rows);if(el.isConnected!==false)paint();},()=>{s.pending=false;s.error=true;if(el.isConnected!==false)paint();});
  }
  return {render,test:{analysis,curve,crossing,dateRange,graph,rowsByDate,season,sliceDates,MODES}};
})();
if(typeof globalThis!=='undefined')globalThis.Thresholds=Thresholds;
if(typeof module!=='undefined')module.exports=Thresholds;

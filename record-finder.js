const RecordFinder=(()=>{
  'use strict';
  const MONTHS='January February March April May June July August September October November December'.split(' ');
  const MN=MONTHS.map(m=>m.slice(0,3).toLowerCase());
  const seasons={winter:[11,0,1],spring:[2,3,4],summer:[5,6,7],fall:[8,9,10],autumn:[8,9,10]};
  const examples=['top 10 warmest December at 7 am','lowest dewpoint December 10–31','highest 20 wind gusts between January 1 and February 15','most anomalous high temperatures ever','most negatively anomalous low in summer','highest heat index in May','largest diurnal range in autumn'];
  const finite=Number.isFinite, esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const reMonth='(?:'+MONTHS.map(m=>m.length===3?m:m.slice(0,3)+'(?:'+m.slice(3)+')?').join('|')+')';
  const md=(m,d)=>{let i=MN.indexOf(m.slice(0,3).toLowerCase());if(d<1||d>new Date(Date.UTC(2000,i+1,0)).getUTCDate())throw Error('That calendar day is not valid.');return 100*i+d;};
  const fmtMd=n=>MONTHS[Math.floor(n/100)]+' '+n%100;
  const metrics=[
    ['trange','Diurnal temperature range','T',/diurnal|temperature range|high.low range|daily range|temperature swing/],
    ['dew','Dew point','T',/dew\s*point|muggiest/,'Td'],['wc','Wind chill','T',/wind\s*chill/,'WC'],['hi','Heat index','T',/heat\s*index/,'HI'],
    ['gust','Wind gust','S',/gust/,'G'],['wmax','Sustained wind','S',/wind|breez/,'W'],['depth','Snow depth','P',/snow depth|snow on the ground/],
    ['snow','Measured snowfall','P',/snow/],['precip','Precipitation','P',/rain|wettest|driest|precip/,'P'],
    ['slp','Sea-level pressure','mb',/pressure/,'SLP'],['vis','Visibility','mi',/visibility/,'V'],
    ['tmin','Daily low temperature','T',/\blow(?:s| temperature[s]?)?\b|overnight|minimum temperature/],
    ['tmax','Daily high temperature','T',/\bhigh(?:s| temperature[s]?)?\b|maximum temperature/],
    ['tavg','Mean temperature','T',/average temperature|mean temperature/],
    ['temp','Temperature','T',/warm|cold|hot|cool|chilliest|temperature|\bdegrees?\b/,'T']
  ];
  function parse(raw){
    const q=raw.toLowerCase().replace(/[–—]/g,'-').replace(/[?!,]/g,' ').replace(/a\.m\./g,'am').replace(/p\.m\./g,'pm').replace(/\s+/g,' ').trim();
    const lo=/\b(lowest|coldest|coolest|driest|least|smallest|calmest|chilliest)\b|negative(?:ly)?|below (?:the )?(?:average|normal)/.test(q);
    const an=/anomal|\bdepartures?\b|(?:above|below|from) (?:the )?(?:climatological )?(?:average|normal)/.test(q);
    if(/(?:>=|<=|at least|at most|greater than|less than)/.test(q))throw Error('For numeric cutoffs, use the threshold event finder below. This search ranks the matching days or hours.');
    const unitless=q.replace(/\b(highest|lowest|negative|negatively|positive|positively|top|bottom)\b/g,'');
    const day=unitless.match(/\b(?:daily|day)\s+(high|low)/)||unitless.match(/\b(high|low)\s+temp/);
    const mm=metrics.find(x=>x[3].test(day?.[1]&&!(metrics[0][3].test(q))?day[1]+' temperature '+unitless:unitless));
    if(!mm)throw Error('Name a weather variable, such as temperature, wind gust, dew point, precipitation, heat index or wind chill.');
    let hour=null, h=q.match(/\b(?:at|around|@)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
    if(h){let v=+h[1];if(+h[2]>0)throw Error('Hourly observations use whole hours. Try an hour such as 7 am.');if(h[3]&&(v<1||v>12)||!h[3]&&v>23)throw Error('That hour is not valid.');hour=h[3]?v%12+(h[3]==='pm'?12:0):v;}
    else if(/\b(?:at|around)\s+noon\b/.test(q))hour=12;else if(/\b(?:at|around)\s+midnight\b/.test(q))hour=0;
    const [key,label,unit,,field]=mm;
    if(hour!=null&&!field&&key!=='tavg')throw Error(label+' is not an hourly measure. Try temperature at 7 am, or remove the hour.');
    const n=q.match(/\b(?:top|bottom|highest|lowest|warmest|coldest)\s+(\d{1,3})\b/)||q.match(/\b(\d{1,3})\s+(?:warmest|coldest|highest|lowest|windiest|wettest|hottest)\b/);
    let minY=0,maxY=9999, m=q.match(/\b(?:between|from)\s+(\d{4})\s+(?:and|to|through)\s+(\d{4})\b/)||q.match(/\b(\d{4})-(\d{4})\b/);
    if(m){minY=+m[1];maxY=+m[2];}
    else if(m=q.match(/\b(\d{4})s\b/)){minY=+m[1];maxY=minY+9;}
    else if(m=q.match(/\b(?:since|after)\s+(\d{4})\b/))minY=+m[1]+(m[0].startsWith('after')?1:0);
    else if(m=q.match(/\bbefore\s+(\d{4})\b/))maxY=+m[1]-1;
    else if(m=q.match(/\b((?:18|19|20)\d{2})\b/))minY=maxY=+m[1];
    let days=null, months=null, desc='';
    const mdre=new RegExp('\\b('+reMonth+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?=\\D|$)(?:\\s*(?:-|to|through|and)\\s*(?:('+reMonth+')\\.?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b)?','i');
    const exact=q.match(mdre);
    const doy=q.match(/\bday(?:s)?(?:-| )of(?:-| )year\s+(\d{1,3})(?:\s*(?:-|to|through)\s*(\d{1,3}))?/);
    if(exact){days=[md(exact[1],+exact[2]),md(exact[3]||exact[1],+(exact[4]||exact[2]))];desc=fmtMd(days[0])+(days[0]!==days[1]?' to '+fmtMd(days[1]):'');}
    else if(m=q.match(new RegExp('\\b('+reMonth+')\\b','i'))){months=[MN.indexOf(m[1].slice(0,3))];desc=MONTHS[months[0]];}
    else for(const s of Object.keys(seasons)){if(new RegExp('\\b'+s+'\\b').test(q)){months=seasons[s];desc=s;break;}}
    let ord=null;if(doy){ord=[+doy[1],+(doy[2]||doy[1])];if(ord.some(x=>x<1||x>366))throw Error('Day of year must be between 1 and 366.');desc='day of year '+ord.join(' to ');}
    if(minY>maxY)throw Error('Enter the years in chronological order.');
    if(/\b(monthly|annual|yearly)\b/.test(q))throw Error('This ranks individual days or hours. Use the record’s period summaries for monthly or annual totals.');
    const hourKey=hour!=null?(field||(key==='tavg'?'T':null)):null;
    const daily=key==='temp'?(lo?'tmin':'tmax'):key;
    return {key:daily,unit,label:hourKey?label.replace(/^Daily /,''):key==='temp'?(lo?'Daily low temperature':'Daily high temperature'):label,hour,hourKey,lo,an,n:n?Math.max(1,Math.min(100,+n[1])):10,minY,maxY,months,days,ord,desc};
  }
  const inSpan=(v,a,b)=>a<=b?v>=a&&v<=b:v>=a||v<=b;
  function dayMatch(q,g,d){
    const y=g.dayY[d],m=g.dayM[d],dd=g.dayD[d];
    if(y<q.minY||y>q.maxY||q.months&&!q.months.includes(m)||q.days&&!inSpan(m*100+dd,...q.days))return false;
    return !q.ord||inSpan(1+(Date.UTC(y,m,dd)-Date.UTC(y,0,1))/864e5,...q.ord);
  }
  // Use the same local, nearest-hour bins as the routine METAR archive.
  // Live rows are kept out of the historical grid and climatology calculations.
  function liveSlots(rows,today,g){
    const start=Date.parse(today+'T00:00:00Z'), day=start/864e5-g.t0, slots=new Map();
    if(!Number.isInteger(day)||day<0||day>=g.nDays)return slots;
    for(const r of rows){
      if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(r.valid||''))continue;
      const t=Date.parse(r.valid.replace(' ','T')+'Z'), h=Math.round((t-start)/3600e3);
      if(h<0||h>23||!finite(t))continue;
      const numeric=v=>typeof v==='string'&&!v.trim()||v==null?NaN:Number(v);
      const T=numeric(r.tmpf), Td=numeric(r.dwpf);
      const slot=day*24+h, dist=Math.abs(t-(start+h*3600e3));
      if(dist>30*60e3||dist>=(slots.get(slot)?.dist??Infinity))continue;
      slots.set(slot,{T:T>-80&&T<135?T:NaN,Td:Td>-90&&Td<=(finite(T)?T+1.5:100)?Td:NaN,dist,time:r.valid.slice(11)});
    }
    return slots;
  }
  const supportsLive=q=>['T','Td'].includes(q.hourKey)||q.key==='dew'&&!q.hourKey;
  function collect(R,q,Analysis2,live=new Map()){
    const g=R.grid,D=R.daily;
    const direction=q.key==='dew'||q.key==='slp'||q.key==='vis'||q.key==='wmax'||q.key==='hi'||q.key==='wc';
    const f={dew:'Td',slp:'SLP',vis:'V',wmax:'W',hi:'HI',wc:'WC'}[q.key];
    const extreme=d=>{let x=NaN;for(let k=0;k<24;k++){const n=g[f]?.[d*24+k];if(finite(n)&&(!finite(x)||(q.lo?n<x:n>x)))x=n;}return x;};
    const get=q.hourKey?d=>g[q.hourKey]?.[d*24+q.hour+(q.hourKey==='P'?(g.precipShift||0):0)]:
      q.key==='trange'?d=>D.Tmax[d]-D.Tmin[d]:direction?extreme:
      (()=>{const a=Analysis2.eventValue(R,q.key);return d=>a[d];})();
    let base=null;
    if(q.an){
      const official=!q.hourKey&&(q.key==='tmax'?R.temp?.hi?.mean:q.key==='tmin'?R.temp?.lo?.mean:null);
      if(official)base=official;
      else{
        const sums=new Float64Array(365),counts=new Int32Array(365);
        for(let d=0;d<g.nDays;d++){const x=get(d),i=g.dayDoy[d];if(finite(x)){sums[i]+=x;counts[i]++;}}
        base=Array.from(sums,(_,i)=>{let sum=0,n=0;for(let k=-7;k<=7;k++){const j=(i+k+365)%365;sum+=sums[j];n+=counts[j];}return n>=10?sum/n:NaN;});
      }
    }
    let eligible=0;const rows=[];
    for(let d=0;d<g.nDays;d++){
      if(!dayMatch(q,g,d))continue;++eligible;
      let value=get(d), report=null;
      if(['T','Td'].includes(q.hourKey)){
        const row=live.get(d*24+q.hour);
        if(finite(row?.[q.hourKey])){value=row[q.hourKey];report=row;}
      }else if(q.key==='dew'&&!q.hourKey){
        for(let h=0;h<24;h++){
          const row=live.get(d*24+h);
          if(finite(row?.Td)&&(!finite(value)||(q.lo?row.Td<=value:row.Td>=value))){value=row.Td;report=row;}
        }
      }
      const baseline=base?.[g.dayDoy[d]],score=q.an?value-baseline:value;
      if(finite(score))rows.push({d,value,baseline,score,report});
    }
    rows.sort((a,b)=>(q.lo?a.score-b.score:b.score-a.score)||a.d-b.d);
    const top=rows.slice(0,q.n);
    top.forEach((r,i)=>{r.rank=i&&r.score===top[i-1].score?top[i-1].rank:i+1;});
    return {rows:top,valid:rows.length,eligible};
  }
  const quantile=(a,p)=>{const x=(a.length-1)*p,i=Math.floor(x);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(x-i);};
  function composite(g,rows,anchor,span,v,live=new Map()){
    const field={temperature:'T',dew:'Td',gust:'G',wind:'W',precip:'P',pressure:'SLP'}[v], a=g[field]||[];
    return Array.from({length:span+1},(_,k)=>{
      const sample=rows.map(r=>{const i=r.d*24+anchor+k+(field==='P'?(g.precipShift||0):0),v=live.get(i)?.[field];return finite(v)?v:a[i];}).filter(finite).sort((x,y)=>x-y);
      return {k,n:sample.length,p10:sample.length>=3?quantile(sample,.1):NaN,p50:sample.length?quantile(sample,.5):NaN,p90:sample.length>=3?quantile(sample,.9):NaN};
    });
  }
  const chartLabels={temperature:'Temperature',dew:'Dew point',gust:'Gust',wind:'Sustained wind',precip:'Hourly precipitation',pressure:'Sea-level pressure'};
  function panel(){
    return '<section class="rf-panel" data-record-finder><form class="ctl"><label>Ask the historical record <input name="query" required maxlength="180" placeholder="e.g. warmest December at 7 am"></label><button class="primary" type="submit">Search record</button></form><div class="ctl rf-examples" aria-label="Example searches">'+examples.map(x=>'<button class="tbtn" type="button" data-rf-example="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div><div data-rf-result aria-live="polite"></div></section>';
  }
  const saved=new Map();
  function mount(root,R,meta,eventLinks=()=>'',fetchLive=null){
    const el=root.querySelector('[data-record-finder]');if(!el||el.dataset.bound)return;el.dataset.bound='1';
    const form=el.querySelector('form'), field=form.elements.query, out=el.querySelector('[data-rf-result]'),g=R.grid;
    const fmt=(v,u,delta=false)=>{
      if(!finite(v))return '—';
      if(u==='P')return Core.fP(v,2);if(u==='S')return Core.fS(v,1);
      if(u==='T'&&!delta)return Core.fT(v,1);
      if(u==='T')return (v>0?'+':'')+Math.round(Core.cdT(v))+' '+Core.tU();
      return v.toFixed(1)+' '+u;
    };
    const day=d=>MONTHS[g.dayM[d]]+' '+g.dayD[d]+', '+g.dayY[d];
    const clock=h=>h==null?'':(h%12||12)+':00 '+(h<12?'am':'pm');
    let runId=0;
    const run=async()=>{
      const id=++runId;
      saved.set(meta.id,field.value);
      try{
        const q=parse(field.value);
        const today=OfficialCalendar.today(meta.tz), d=Date.parse(today+'T00:00:00Z')/864e5-g.t0;
        let live=new Map(), note='';
        if(fetchLive&&supportsLive(q)&&d>=0&&d<g.nDays&&dayMatch(q,g,d)){
          out.innerHTML='<p class="muted">Checking today’s station reports…</p>';
          try{live=liveSlots(await fetchLive(today),today,g);}catch{}
          if(id!==runId||!el.isConnected)return;
          const available=q.hourKey?finite(live.get(d*24+q.hour)?.[q.hourKey]):[...live.values()].some(r=>finite(r.Td));
          note=available?'Today’s METAR observations are included provisionally.':'No matching live METAR received for today; showing the loaded archive.';
        }
        const result=collect(R,q,Analysis2,live);
        const head='<h3>'+esc((q.lo?'Lowest ':'Highest ')+q.label+(q.an?' departures from climatology':''))+'</h3><p>'+esc([q.desc,q.hour!=null?clock(q.hour)+' station time (nominal hour)':'daily',q.minY||q.maxY!==9999?Math.max(R.period[0],q.minY)+'–'+Math.min(R.period[1],q.maxY):R.period.join('–')].filter(Boolean).join(' · '))+
          '. '+result.valid.toLocaleString()+' day records had usable values out of '+result.eligible.toLocaleString()+' days in the requested window.</p>';
        out.innerHTML=head+(note?'<p class="muted">'+esc(note)+'</p>':'');
        const list=result.rows;
        if(!list.length){out.innerHTML+='<p>No matches with usable observations. Try other dates or a different variable.</p>';return;}
        out.innerHTML+='<div class="rf-scroll"><table><thead><tr><th scope="col">Rank</th><th scope="col">Include</th><th scope="col">Date</th><th scope="col">Observed</th>'+(q.an?'<th scope="col">Climatological mean</th><th scope="col">Departure</th>':'')+
          '<th scope="col">Associated storms</th></tr></thead><tbody>'+list.map((r,i)=>'<tr><td>'+r.rank+'</td><td><input type="checkbox" data-rf-row="'+i+'" checked aria-label="Include '+esc(day(r.d))+' in composite"></td><td><a href="'+esc(UI.dayHash(r.d))+'">'+esc(day(r.d))+'</a></td><td>'+esc(fmt(r.value,q.unit,q.key==='trange'))+(r.report?' <small title="Station-local report time">'+esc(r.report.time)+' · provisional</small>':'')+'</td>'+(q.an?'<td>'+esc(fmt(r.baseline,q.unit,q.key==='trange'))+'</td><td>'+esc(fmt(r.score,q.unit,true))+'</td>':'')+'<td>'+eventLinks(r.d,q.hour)+'</td></tr>').join('')+'</tbody></table></div>'+
          '<div class="rf-composite"><h3>What followed: event composite</h3><p class="muted">Each selected match starts at '+esc(clock(q.hour??0))+' station time'+(q.hour==null?' on the matching day, not when the daily extreme happened':'')+'. Times are nominal hourly bins. Historical METAR report minutes are not stored in this grid. Missing samples are omitted, and adjoining event windows may overlap.</p>'+
          '<div class="ctl"><label>Measure <select data-rf-var>'+Object.entries(chartLabels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>Window <select data-rf-span><option value="24">24 hours</option><option value="72">3 days</option></select></label></div><div data-rf-plot></div></div>';
        const draw=()=>{
          const sel=[...out.querySelectorAll('[data-rf-row]:checked')].map(x=>list[+x.dataset.rfRow]), name=out.querySelector('[data-rf-var]').value,max=+out.querySelector('[data-rf-span]').value;
          const series=composite(g,sel,q.hour??0,max,name,live), pt=out.querySelector('[data-rf-plot]'), unit={temperature:'T',dew:'T',gust:'S',wind:'S',precip:'P',pressure:'mb'}[name];
          const cv=v=>unit==='T'?Core.cT(v):unit==='P'?Core.cP(v):unit==='S'?Core.cS(v):v;
          const vals=series.flatMap(p=>[p.p10,p.p50,p.p90]).filter(finite).map(cv);
          if(!vals.length){pt.innerHTML='<p>No usable hourly measurements for this selection.</p>';return;}
          const hi=Math.max(...vals),lo=Math.min(...vals),x=k=>98+675*k/max,y=v=>196-163*(cv(v)-lo)/(hi-lo||1);
          const segments=(series,criteria)=>{const groups=[];let cur=[];for(const r of series){if(criteria(r))cur.push(r);else if(cur.length){groups.push(cur);cur=[];}}if(cur.length)groups.push(cur);return groups;};
          const line=segments(series,p=>finite(p.p50)).map(a=>'<polyline fill="none" stroke="#275c99" stroke-width="2.5" points="'+a.map(p=>x(p.k)+','+y(p.p50)).join(' ')+'"/>'+a.filter((p,i)=>a.length===1||i===0).map(p=>'<circle fill="#275c99" r="3" cx="'+x(p.k)+'" cy="'+y(p.p50)+'"/>').join('')).join('');
          const band=segments(series,p=>finite(p.p10)).map(a=>'<polygon fill="#b2c8e4" points="'+a.map(p=>x(p.k)+','+y(p.p90)).concat(a.slice().reverse().map(p=>x(p.k)+','+y(p.p10))).join(' ')+'"/>').join('');
          const lab=v=>new Intl.NumberFormat('en',{maximumFractionDigits:1}).format(v);
          const axis=Array.from({length:5},(_,i)=>{const yt=196-163*i/4;return '<line x1="98" x2="773" y1="'+yt+'" y2="'+yt+'" stroke="#d5dfdf"/><text x="92" y="'+(yt+4)+'" text-anchor="end">'+lab(lo+(hi-lo)*i/4)+'</text>';}).join('');
          const ticks=Array.from({length:5},(_,i)=>'<text x="'+x(max*i/4)+'" y="221" text-anchor="middle">+'+(max*i/4)+' h</text>').join('');
          pt.innerHTML='<p>'+sel.length+' selected · blue line: median · shading: 10th–90th percentiles (at least three reports) · available n: '+Math.min(...series.map(p=>p.n))+'–'+Math.max(...series.map(p=>p.n))+' per hour</p><svg viewBox="0 0 810 235" role="img" aria-label="'+esc(chartLabels[name])+' composite: median and 10th to 90th percentile" class="rf-plot">'+axis+band+line+ticks+'</svg>'+
            '<details><summary>Hourly percentiles and sample counts</summary><div class="rf-scroll"><table><thead><tr><th scope="col">Elapsed</th><th scope="col">10th</th><th scope="col">Median</th><th scope="col">90th</th><th scope="col">n</th></tr></thead><tbody>'+series.map(p=>'<tr><td>+'+p.k+' h</td><td>'+esc(fmt(p.p10,unit))+'</td><td>'+esc(fmt(p.p50,unit))+'</td><td>'+esc(fmt(p.p90,unit))+'</td><td>'+p.n+'</td></tr>').join('')+'</tbody></table></div></details>';
        };
        out.querySelectorAll('[data-rf-row], [data-rf-var], [data-rf-span]').forEach(x=>x.addEventListener('change',draw));draw();
      }catch(e){out.innerHTML='<p class="muted">'+esc(e.message)+'</p>';}
    };
    form.addEventListener('submit',e=>{e.preventDefault();if(field.value.trim())run();});
    el.querySelectorAll('[data-rf-example]').forEach(b=>b.addEventListener('click',()=>{field.value=b.dataset.rfExample;run();}));
    if(saved.get(meta.id)){field.value=saved.get(meta.id);run();}
  }
  return {panel,mount,test:{parse,dayMatch,collect,composite,liveSlots,supportsLive}};
})();
if(typeof module!=='undefined')module.exports=RecordFinder;

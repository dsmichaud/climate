// Shared record index and on-demand audit. Area and airport histories stay independent.
(() => {
  'use strict';
  // Published CLI periods checked 2026-12-24. A CLI start year alone is
  // insufficient to truncate a regional series. Apply only documented element cutoffs.
  // Entries are [office, CLI start, ACIS area, expected airport GHCN code].
  const sources={
    KCON:['GYX',1868,'CONthr','USW00014745'],KPSM:['GYX',null,null,'USW00004743'],
    KBOS:['BOX',1872,'BOSthr','USW00014739'],KDAW:['GYX',null,null,'USW00054791'],
    KPHX:['PSR',1895,'PHXthr','USW00023183'],KBOI:['BOI',1875,'BOIthr','USW00024131'],
    KMIA:['MFL',1895,'MIAthr','USW00012839'],KDEN:['BOU',1872,'DENthr','USW00003017'],
    KMDW:['LOT',1928,'MDW3SW','USW00014819'],KGSP:['GSP',1884,'GSPthr','USW00003870'],
    KMLB:['MLB',1939,'MLBthr','USW00012838'],KSFM:['GYX',null,null,'USW00064709'],
    KALB:['ALY',1874,'ALBthr','USW00014735'],KMHT:['GYX',1885,'MHTthr','USW00014710'],
    K1P1:['GYX',null,null,'USW00064773'],KBVY:['BOX',null,null,'USW00054733'],
    KPWM:['GYX',1941,'PWMthr','USW00014764'],KLEB:['GYX',null,null,'USW00094765'],
    KBTV:['BTV',1884,'BTVthr','USW00014742'],
    KBDL:['BOX',null,'BDLthr'],KBGR:['CAR',null,'BGRthr'],KPVD:['BOX',null,'PVDthr'],
    KORH:['BOX',1892,'ORHthr','USW00094746'],KCAR:['CAR',null,'CARthr']
  };
  const starts={
    CONthr:['1868-09-01','1868-01-01','1868-01-01'],
    PWMthr:['1940-11-01','1871-01-01','1882-01-01']
  };
  // NWS continued Midway's climate record at an observer 3 miles southwest: https://www.weather.gov/lot/observation_history
  // ACIS keeps the two apart, so they are joined here. The observer's readings count from `from` up to `to`, the airport's
  // otherwise, and either fills a day the other missed. The dates fit the records NWS publishes (RECORD-PERIODS.md).
  const joined={MDW3SW:{name:'Midway airport and 3SW',parts:['KMDW','MDWI2'],from:'1980-09-01',to:'2012-01-01'}};
  const parts=sid=>joined[sid]?.parts||[sid];
  function join(sid,[airport,observer]){
    const {from,to}=joined[sid],days=new Map(airport.map(r=>[r[0],[r]]));
    for(const r of observer)days.get(r[0])?.push(r)??days.set(r[0],[,r]);
    return [...days].sort((a,b)=>a[0]<b[0]?-1:1).map(([day,[a,o]])=>{
      const [first,second]=day>=from&&day<to?[o,a]:[a,o];
      return [day,...[1,2,3,4].map(i=>[first?.[i],second?.[i]].find(v=>v!=null&&v!=='M')??'M')];
    });
  }
  const exceptions={
    KCON:'NWS reports still print some snowfall records that NWS later corrected. For January 4, 2003 they give 17.5 in, but the NWS monthly summary and NOAA have 10.6 in.',
    KMDW:'NWS continued Midway’s record at an observer 3 miles southwest (3SW). MDW3SW joins the two, with 3SW from September 1980 through 2011 and the airport otherwise. Only 3SW has the −17°F low on December 23, 1983.',
    KPSM:'Pease has large gaps in its ACIS daily record. The station archive can contain observations missing from ACIS, including November 23, 1999.',
    K1P1:'No ACIS daily series returned for Plymouth Municipal during verification. Airport observations and IEM summaries remain available when reported.',
    KMLB:'The Melbourne area series begins before the general NWS period. Earlier observations are included for comparison.',
    KBTV:'Some Burlington observations precede the general NWS period. Earlier observations are included for comparison.'
  };
  function matchesIdentity(meta,sid){
    const aliases=new Set((meta?.sids||[]).map(s=>s.split(' ')[0]));
    const ghcn=sources[sid]?.[3];
    return aliases.has(sid)&&(!ghcn||aliases.has(ghcn));
  }
  function selectedRows(rows,sid){
    const from=starts[sid];
    if(!from)return rows;
    return rows.map(r=>r[0]>=from[0]&&r[0]>=from[1]&&r[0]>=from[2]?r:
      r.map((v,i)=>!i||r[0]>=from[i<=2?0:i-2]?v:'M'));
  }
  function coverage(rows){
    return ['hi','lo','p','snow'].map(k=>{
      const [name,i]=metrics[k],years=new Set();
      let first,last;
      for(const r of rows)if(Number.isFinite(number(k,r[i]))){
        first??=r[0];last=r[0];years.add(+last.slice(0,4));
      }
      const gaps=[];
      if(first){
        let a=null;
        for(let y=+first.slice(0,4);y<=+last.slice(0,4);y++){
          if(!years.has(y)){a??=y;continue}
          if(a!=null){gaps.push(a===y-1?String(a):a+'–'+(y-1));a=null}
        }
      }
      return [name,first||'—',last||'—',years.size,first?(gaps.join(', ')||'None'):'—'];
    });
  }
  function reference(id){
    const [wfo,start,area,ghcn]=sources[id]||[];
    const brief=starts[area]?'NWS starts · Temperature '+starts[area][0].slice(0,4)+' · Precipitation '+starts[area][1].slice(0,4)+' · Snow '+starts[area][2].slice(0,4):
      start?'NWS report starts '+start+(area?' · '+area:' · Multiple sites'):'Station history · NWS record period unverified';
    const links=[];
    if(start)links.push(['NWS daily report','https://forecast.weather.gov/product.php?site='+wfo+'&issuedby='+id.slice(1)+'&product=CLI&format=txt&version=1&glossary=0']);
    if(starts[area])links.push(['NWS record dates','https://www.weather.gov/gyx/climate']);
    if(id==='KMDW')links.push(['NWS site history','https://www.weather.gov/lot/observation_history']);
    if(ghcn)links.push(['NOAA '+ghcn,'https://www.ncei.noaa.gov/access/search/data-search/daily-summaries?stations='+ghcn]);
    links.push(['NWS NOWData','https://www.weather.gov/wrh/Climate'+(wfo?'?wfo='+wfo.toLowerCase():'')]);
    return {brief,area,links,start,ghcn};
  }
  const metrics={hi:['High',1,1],lo:['Low',2,-1],hiLo:['Warmest low',2,1],
    loHi:['Coldest high',1,-1],p:['Precipitation',3,1],snow:['Snowfall',4,1]};
  const cache=new Map();
  function series(sid,timeout=45000){
    if(joined[sid])return Promise.all(parts(sid).map(s=>series(s,timeout))).then(all=>({meta:{name:joined[sid].name,sids:[sid]},data:join(sid,all.map(x=>x.data))}));
    if(!cache.has(sid)){
      if(cache.size>=4)cache.delete(cache.keys().next().value);
      const q=new URLSearchParams({sid,sdate:'por',edate:'por',elems:'maxt,mint,pcpn,snow',meta:'name,sids,ll'});
      const request=fetch('https://data.rcc-acis.org/StnData?'+q,{signal:AbortSignal.timeout(timeout)})
        .then(r=>{if(!r.ok)throw Error();return r.json()})
        .then(x=>{if(!x.data?.length)throw Error();return x})
        .catch(e=>{cache.delete(sid);throw e});
      cache.set(sid,request);
    }
    return cache.get(sid);
  }
  const scale=k=>k==='p'?100:k==='snow'?10:1;
  function number(k,v){
    if(scale(k)>1&&v==='T')return 0;
    if(v==null||!String(v).trim()||!Number.isFinite(+v))return NaN;
    const s=scale(k);
    return Math.round((+v+(s>1?1e-8:0))*s)/s;
  }
  function fmt(k,v){
    if(!Number.isFinite(v))return '—';
    return scale(k)===1?v+'°F':v.toFixed(k==='p'?2:1)+' in';
  }
  function index(rows){
    const calendar=new Map();
    for(const r of rows){
      const key=r[0].slice(4);
      if(!calendar.has(key))calendar.set(key,[]);
      calendar.get(key).push(r);
    }
    return calendar;
  }
  function result(calendar,date,k){
    const [,column,sign]=metrics[k],rows=calendar.get(date.slice(4))||[];
    let total=0,fullYears=[];
    let prior=NaN,years=[],count=0,full=NaN,reading,firstYear;
    for(const r of rows){
      const v=number(k,r[column]);
      if(r[0]===date)reading=r[column];
      if(!Number.isFinite(v))continue;
      total++;
      if(!Number.isFinite(full)||sign*v>sign*full){full=v;fullYears=[]}
      if(v===full)fullYears.push(r[0].slice(0,4));
      if(r[0]>=date)continue;
      if(!count)firstYear=+r[0].slice(0,4);
      count++;
      if(!Number.isFinite(prior)||sign*v>sign*prior){prior=v;years=[]}
      if(v===prior)years.push(r[0].slice(0,4));
    }
    const v=number(k,reading),wet=scale(k)>1;
    const record=Number.isFinite(v)&&(!wet||v>0)&&v===full;
    const comparison=!Number.isFinite(v)?'No reading':!count?'No earlier data':wet&&v<=0?'—':
      v===prior?'Tied':sign*(v-prior)>0?'Broken':'—';
    const yearsLabel=y=>y.length<=4?y.join(', '):y.slice(-3).join(', ')+' +'+(y.length-3)+' earlier';
    const best=!total?'—':wet&&full<=0?'No measurable amount':fmt(k,full)+' ('+yearsLabel(fullYears)+')';
    return {v,prior,years,count,firstYear,full,record,comparison,total,best,
      observed:reading==='T'?'Trace':fmt(k,v),previous:years.length?(wet&&prior<=0?'No measurable amount':fmt(k,prior)+' ('+yearsLabel(years)+')'):'—'};
  }
  function mount(figure,R,meta,days,loadDaily,markers=[],options={}){
    if(!figure||!days.length)return;
    const id=meta.id,ref=reference(id),box=document.createElement('details'),g=R.grid,D=R.daily;
    box.className='card recordCheck';box.id='recordCheck';
    box.innerHTML=`<summary>Did this date set a record?<small>Check what happened that day and whether the record still stands.</small></summary>
      <div class="compareControls"><label>Date <input type="date"></label>
      <label>History to check <select></select></label><button type="button" class="tbtn">Check</button></div>
      <p role="status"></p>
      <h3 class="checkDate"></h3>
      <div class="standing"></div>
      <nav class="pnav openDay" aria-label="Selected day"></nav>
      <details class="breakdown"><summary>Why might my graph show something different?</summary>
      <p>The graph draws a diamond when the station reading and year match a standing record in its selected history. A record can be surpassed later. A different observing site, a missing reading or a different end to the weather day can also change the result.</p>
      <div class="markerAudit"></div>
      <p>Compare the observation on this date with each file’s previous record. The prior-year count includes only earlier readings for that field.</p>
      <div class="detailsTable"><table></table></div></details>
      <details><summary>Sources and missing years</summary>
      <p class="sourceNote"></p><div class="ranges"></div><nav class="pnav references" aria-label="Climate sources"></nav></details>`;
    const note=box.querySelector('.sourceNote'),refs=box.querySelector('.references');
    const info=ref.start?'The NWS daily report lists '+ref.start+' as its general start year. ':'';
    note.textContent=info+(ref.area?'The area series combines observing sites. ':'')+(starts[ref.area]?'Area comparisons use the separate start dates published by NWS Gray. ':'')+(exceptions[id]||'')+(options.graph?' The audit checks loaded-period candidates, including marks filtered out by the graph reference.':' This date check has its own history selector.');
    const link=(host,label,url,external=false)=>{
      const a=document.createElement('a');a.href=url;a.textContent=label;
      if(external){a.target='_blank';a.rel='noopener'}
      host.append(a);
    };
    for(const [label,url] of ref.links)link(refs,label,url,true);
    const input=box.querySelector('input'),sel=box.querySelector('select'),status=box.querySelector('[role=status]'),
      table=box.querySelector('table'),audit=box.querySelector('.markerAudit'),ranges=box.querySelector('.ranges'),
      standing=box.querySelector('.standing'),links=box.querySelector('.openDay');
    sel.add(new Option('Loaded station · '+g.y0+'–'+g.y1,'loaded'));
    if(ref.area)sel.add(new Option('Area · '+ref.area,ref.area));
    sel.add(new Option('ACIS airport · '+id,id));
    if(id==='KPSM')sel.add(new Option('Pease · airport reports','pease'));
    if(id==='KMDW')sel.add(new Option('Midway 3SW · COOP','USC00111577'));
    const date=d=>g.dayY[d]+'-'+String(g.dayM[d]+1).padStart(2,'0')+'-'+String(g.dayD[d]).padStart(2,'0');
    const query=new URLSearchParams(location.hash.split('?')[1]);
    const chosen=query.get('check');
    sel.value=options.graph?.mode==='loaded'?'loaded':id==='KPSM'?'pease':options.graph?.mode==='airport'?id:ref.area||id;
    const direct=/^\d{4}-\d{2}-\d{2}$/.test(chosen)&&Number.isFinite(Date.parse(chosen))&&new Date(chosen).toISOString().startsWith(chosen);
    if(direct&&[...sel.options].some(o=>o.value===query.get('series')))sel.value=query.get('series');
    if(options.loaded&&!query.has('series'))sel.value='loaded'; // the other histories end yesterday
    input.value=(direct&&chosen)||options.date||date(markers.find(r=>!r.first)?.d??days.findLast(d=>Number.isFinite(D.Tmax[d]))??days[0]);
    let revision=0,history,local,audited,priorSid;

    function iemHistory(){
      return history??=loadDaily().then(csv=>{
        if(!csv)return null;
        const [header,...lines]=csv.trim().split(/\r?\n/);
        const keys=header.split(','),cols=['day','max_temp_f','min_temp_f','precip_in','snow_in'].map(k=>keys.indexOf(k));
        if(cols[0]<0)return null;
        const rows=lines.map(line=>{const a=line.split(',');return cols.map(i=>a[i])}).filter(r=>/^\d{4}-\d\d-\d\d$/.test(r[0]));
        return rows.length?{first:rows[0][0].slice(0,4),calendar:index(rows)}:null;
      }).catch(()=>null);
    }
    function row(target,cells,head=false){
      const tr=target.insertRow();
      for(const cell of cells){
        const td=document.createElement(head?'th':'td');
        if(cell instanceof Node)td.append(cell);else td.textContent=cell;
        tr.append(td);
      }
    }
    function review(sid,external){
      if(audited===external)return;
      audited=external;audit.replaceChildren();
      if(!markers.length)return;
      const list=document.createElement('table'),summary=document.createElement('b');
      row(list,['Check date','Record','Comparison','Loaded',sid,'Standing extreme'],true);
      let same=0,gaps=0;
      for(const r of markers){
        const key=date(r.d),k=r.kind,info=result(external,key,k),a=document.createElement('button');
        a.type='button';a.className='linkbtn';a.textContent=key;
        a.onclick=()=>{input.value=key;check();box.querySelector('.checkDate').scrollIntoView({block:'center'})};
        let label;
        if(!Number.isFinite(info.v)||!info.count){label='Incomplete';gaps++}
        else if(info.v!==r.v)label='Reading differs';
        else if(!info.record)label=metrics[k][2]===1?'Higher record':'Lower record';
        else if(r.first||info.comparison!==(r.tie?'Tied':'Broken'))label='Prior history differs';
        else{label='Matches';same++}
        row(list,[a,metrics[k][0],label,fmt(k,r.v),info.observed,info.best]);
      }
      summary.textContent=`Loaded-period candidates · ${same} matched, ${markers.length-same-gaps} differed, ${gaps} incomplete. Select a date to inspect it.`;
      audit.append(summary,list);
    }
    function showCoverage(x,sid){
      const t=document.createElement('table');
      row(t,['Field','First / last','Years','Missing years'],true);
      for(const [field,first,last,n,gaps] of x.coverage){
        const span=document.createElement('span');
        span.textContent=n?first+'\n'+last:'—';span.style.whiteSpace='pre';
        row(t,[field,span,n,gaps]);
      }
      const text=document.createElement('small');
      text.textContent='Years include partial years. Missing years are gaps between the first and last readings.'+
        (starts[sid]?' Published starts for temperature, precipitation and snow are '+starts[sid].join(' / ')+'.':'');
      ranges.replaceChildren(t,text);
    }
    function showStanding(key,calendar,sid){
      const t=document.createElement('table'),history=calendar||local;
      const hits=[],past=[];
      row(t,['Measure','Observed','On that date','Standing record'],true);
      for(const k of Object.keys(metrics)){
        const m=result(history,key,k),name=metrics[k][0];
        if(!m.total)continue;
        const outcome=m.comparison==='Broken'?'New record':m.comparison==='Tied'?'Tied record':
          m.comparison==='—'?'No record':m.comparison;
        if(m.record&&m.count)hits.push(name.toLowerCase());
        else if(['Tied','Broken'].includes(m.comparison))past.push(name.toLowerCase());
        row(t,[name,m.observed,outcome,m.best]);
      }
      const headline=document.createElement('p');
      headline.textContent=(hits.length?'Still a record for '+hits.join(', ')+'. ':'No standing record confirmed for this date. ')+
        (past.length?'Later surpassed for '+past.join(', ')+'. ':'')+
        (calendar?'Using '+sid+'.':'Using loaded station years only.');
      const explanation=document.createElement('small');
      explanation.textContent='Observed and standing values come from this same history. The date check uses earlier years. The standing record includes later observations.';
      standing.replaceChildren(headline,t,explanation);
    }
    async function check(){
      const key=input.value,token=++revision,sid=sel.value;
      table.replaceChildren();standing.replaceChildren();links.replaceChildren();
      if(priorSid!==sid){audit.replaceChildren();ranges.replaceChildren();audited=null;priorSid=sid}
      box.querySelector('.checkDate').textContent=key?'Daily extremes · '+key:'';
      if(!key){status.textContent='Choose a calendar date.';return}
      local??=index(Array.from(g.dayY,(_,d)=>[date(d),D.Tmax[d],D.Tmin[d],(g.climateDaily?.precip||D.P)?.[d],g.cli?.snow?.[d]]));
      const [y,m,d]=key.split('-').map(Number);
      const q=new URLSearchParams(query);
      q.delete('audit');q.delete('focus');q.set('check',key);q.set('series',sid);
      link(links,'Link to comparison',location.hash.split('?')[0]+'?'+q);
      if(y>=g.y0&&y<=g.y1&&options.route){
        if(options.current!==key)link(links,'Day observations',options.route('h/'+y+'/'+m+'/'+d));
        link(links,'Month graph',options.route('h/'+y+'/'+m+'?focus=cliTemp'));
        link(links,'Region',options.route('region/'+y+'/'+m+'/'+d));
      }
      function add(label,calendar){
        for(const k of Object.keys(metrics)){
          const m=result(calendar,key,k);
          row(table,[label,metrics[k][0],m.observed,m.previous,m.count,m.comparison]);
        }
      }
      row(table,['Series','Extreme','Observed','Previous record','Prior years','Result'],true);
      add(id+' · '+g.y0+'–'+g.y1,local);
      standing.textContent='Checking the selected history…';
      status.textContent='Loading the ACIS period of record…';
      iemHistory().then(older=>{if(token===revision&&older)add('IEM · '+older.first+' onward',older.calendar)});
      if(sid==='pease'){
        const source=await iemHistory();
        if(token!==revision||!box.isConnected)return;
        status.textContent=source?'IEM since '+source.first+', with highs and lows from the 6-hour and 24-hour groups since 1996.':'IEM unavailable. Using loaded station years.';
        showStanding(key,source?.calendar,'Pease airport reports');
        return;
      }
      if(sid==='loaded'){
        status.textContent=id+' · '+g.y0+'–'+g.y1;
        showStanding(key,null,sid);return;
      }
      const x=await series(sid).catch(()=>null);
      if(token!==revision||!box.isConnected)return;
      if(!x||!matchesIdentity(x.meta,sid)||(sid===id&&meta.ghcn&&!x.meta.sids.some(s=>s.split(' ')[0]===meta.ghcn))){
        status.textContent=x?'ACIS station identifiers differ. Comparison withheld.':'ACIS comparison unavailable. Showing the station archive.';
        showStanding(key,null,sid);audit.replaceChildren();ranges.replaceChildren();audited=null;return;
      }
      if(!x.calendar){
        const rows=selectedRows(x.data,sid);
        x.calendar=index(rows);x.coverage=coverage(rows);
      }
      status.textContent='ACIS only · '+x.meta.name+' · '+sid+'. This file can differ from station reports.';
      showCoverage(x,sid);showStanding(key,x.calendar,sid);
      add('ACIS · '+sid,x.calendar);review(sid,x.calendar);
    }
    input.onchange=sel.onchange=box.querySelector('button').onclick=check;
    box.ontoggle=()=>{if(box.open)check()};
    if(!options.advanced&&options.route){
      const more=document.createElement('a');
      more.textContent='Inspect source differences and reporting hours';
      more.href=options.route('diagnostics');
      box.querySelector('.breakdown').replaceWith(more);
      box.querySelector('details')?.remove();
    }
    figure.after(box);

    if(direct)box.open=true;
    return box;
  }
  // Each series is independent. Each record stores the standing value, all
  // matching years and the previous best before the earliest surviving tie.
  const elements=['hi','lo','p','snow'];
  const primary=k=>k==='hiLo'?'lo':k==='loHi'?'hi':k;
  function summarize(code,rows,until){
    const stats={},records={};
    for(const k of elements)stats[k]={years:0,days:0};
    for(const k in metrics)records[k]={};
    let previous='';
    for(const row of rows){
      const date=row[0];
      if(!/^\d{4}-\d\d-\d\d$/.test(date)||date>=until||date<=previous)continue;
      previous=date;
      const year=+date.slice(0,4),day=date.slice(5);
      const high=number('hi',row[1]),low=number('lo',row[2]);
      for(const k in metrics){
        const [,col,sign]=metrics[k],source=primary(k);
        const v=col===1?high:col===2?low:number(k,row[col]);
        if(!Number.isFinite(v))continue;
        if(col<3?(v< -90||v>140||high<low||high-low>70):(v<0||v>=(k==='p'?30:60)))continue;
        const stat=stats[source];
        if(source===k){
          if(!stat.first)stat.first=date;
          if(stat.last?.slice(0,4)!==date.slice(0,4))stat.years++;
          stat.last=date;stat.days++;
        }
        const map=records[k],old=map[day];
        if(!old||sign*v>sign*old[0])map[day]=[v,[year],old?.[0]??null,old?.[1].at(-1)??null];
        else if(v===old[0]&&(col<3||v>0))old[1].push(year);
      }
    }
    return {code,stats,records};
  }
  function csvRows(code,csv){
    const [head,...lines]=csv.trim().split(/\r?\n/).filter(l=>l&&l[0]!=='#');
    if(!head)return null;
    const keys=head.split(','),cols=(code==='iem'?['day','max_temp_f','min_temp_f','precip_in','snow_in']:['date','tmax','tmin','prcp','snow']).map(k=>keys.indexOf(k));
    if(cols[0]<0)return null;
    const rows=lines.map(l=>{const cells=l.split(',');return cols.map(i=>cells[i])});
    return rows;
  }
  function csvSeries(code,csv,until){
    const rows=csvRows(code,csv);
    return rows&&summarize(code,rows,until);
  }
  function acisSeries(id,sid,x,until){
    if(!x?.data?.length||!matchesIdentity(x.meta,sid))throw Error('No matching ACIS history for '+sid);
    const area=reference(id).area;
    if(sid!==id&&sid!==area)throw Error('Unexpected climate area');
    return summarize(sid===id?'acis':'area',selectedRows(x.data,sid),until);
  }
  const choices=['auto','airport','area','loaded'];
  function modeFor(id,requested){
    if(!choices.includes(requested))return 'auto';
    return requested==='area'&&!reference(id).area?'auto':requested;
  }
  function selectSources(all,mode){
    const order={auto:['area','acis','ghcn','iem','loaded'],airport:['acis','ghcn','iem'],area:['area'],loaded:['loaded']}[mode];
    const selected={};
    for(const k of elements){
      for(const code of order){
        const a=all[code]?.stats[k],b=selected[k]?.stats[k];
        if(a?.days&&(!b||a.years>b.years||(a.years===b.years&&a.days>b.days)))selected[k]=all[code];
      }
    }
    return selected;
  }
  const loadedBooks=new WeakMap();
  function stationBook(R){
    if(loadedBooks.has(R))return loadedBooks.get(R);
    const g=R.grid,D=R.daily;
    const rows=Array.from(g.dayY,(y,d)=>[OfficialCalendar.date(y,g.dayM[d],g.dayD[d]),D.Tmax[d],D.Tmin[d],(g.climateDaily?.precip||D.P)?.[d],g.cli?.snow?.[d]]);
    const local=summarize('loaded',rows,'9999-12-31');
    loadedBooks.set(R,local);
    return local;
  }
  function chartRecords(R,days,selected){
    const g=R.grid,D=R.daily,entries=[],unconfirmed=[];
    const lookup=(k,d)=>selected[primary(k)]?.records[k][String(g.dayM[d]+1).padStart(2,'0')+'-'+String(g.dayD[d]).padStart(2,'0')];
    for(const d of days){
      const y=g.dayY[d],values=[null,D.Tmax[d],D.Tmin[d],(g.climateDaily?.precip||D.P)?.[d],g.cli?.snow?.[d]];
      for(const [kind,[name,col]] of Object.entries(metrics)){
        const r=lookup(kind,d);
        const measured=number(kind,values[col]),sign=metrics[kind][2];
        if(!r||!Number.isFinite(measured)||sign*measured<sign*r[0]||(col>=3&&measured<=0))continue;
        const i=r[1].indexOf(y);
        if(i<0||r[0]!==measured){
          unconfirmed.push({d,kind,name,observed:fmt(kind,measured),record:fmt(kind,r[0]),year:r[1].at(-1),code:selected[primary(kind)].code});
          continue;
        }
        const v=r[0],tie=i>0,prev=tie?{v,y:r[1][i-1]}:r[2]!=null?{v:r[2],y:r[3]}:null;
        if(prev){
          const at=prev.y>=g.y0&&prev.y<=g.y1?Data.dayIndex(g,prev.y,g.dayM[d],g.dayD[d]):-1;
          prev.d=at>=0&&g.dayM[at]===g.dayM[d]&&g.dayD[at]===g.dayD[d]?at:-1;
        }
        entries.push({d,kind,v,tie,first:!prev,prev,label:'Record '+name.toLowerCase(),unit:col<3?'T':col===3?'P':'S',
          margin:prev&&col<3?Math.abs(v-prev.v):NaN,code:selected[primary(kind)].code});
      }
    }
    function extreme(d,k){
      const r=lookup(k,d);
      return {v:r?.[0]??NaN,y:r?.[1].at(-1)};
    }
    return {entries,extreme,unconfirmed};
  }
  const books=new Map();
  async function loadBook(meta,R,loadDaily){
    const id=meta.id;
    if(books.has(id))return books.get(id);
    if(books.size>=4)books.delete(books.keys().next().value);
    const request=(async()=>{
      const ref=reference(id);
      try{
        const r=await fetch('./data/'+encodeURIComponent(id)+'/records-v1.json.gz',{signal:AbortSignal.timeout(6000)});
        if(!r.ok)throw Error();
        const buf=await r.arrayBuffer(),gz=new Uint8Array(buf)[0]===31;
        const packed=gz?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(buf));
        if(packed.version!==1||packed.id!==id||packed.area!==ref.area||packed.ghcn!==meta.ghcn)throw Error();
        if(Object.keys(packed.sources).length){
          // An upstream outage during the nightly build should not permanently
          // hide a longer series that becomes available later.
          if(packed.missing?.length&&id!=='K1P1'){
            const retry=packed.missing.filter(s=>s===id||s===ref.area);
            await Promise.allSettled(retry.map(async sid=>{
              const src=acisSeries(id,sid,await series(sid,6000),OfficialCalendar.today(meta.tz));
              packed.sources[src.code]=src;
              packed.missing=packed.missing.filter(s=>s!==sid);
            }));
          }
          return packed;
        }
      }catch{/* The local server and older deployments may lack a prepared index. */}
      const until=OfficialCalendar.today(meta.tz),out={id,sources:{},missing:[]},g=R.grid;
      const local=async()=>{
        const csv=await loadDaily();
        if(csv)out.sources.iem=csvSeries('iem',csv,until);
      };
      if(g.officialDaily?.size){
        const rows=Array.from(g.officialDaily,([date,x])=>[date,x.tmax,x.tmin,x.prcp,x.snow]);
        out.sources.ghcn=summarize('ghcn',rows,until);
      }
      await Promise.allSettled([local(),...[id,ref.area].filter(Boolean).map(async sid=>{
        try{
          const x=await series(sid,8000);
          const src=acisSeries(id,sid,x,until);
          out.sources[src.code]=src;
        }catch{out.missing.push(sid)}
      })]);
      return out;
    })();
    books.set(id,request);
    return request;
  }
  function graph(R,meta,days,book,requested){
    const id=meta.id,ref=reference(id),mode=modeFor(id,requested);
    const names={area:ref.area,acis:'ACIS '+id,ghcn:'NOAA '+id,iem:'IEM '+id,loaded:'Loaded station'};
    const all={...book?.sources,loaded:stationBook(R)};
    const selected=selectSources(all,mode);
    // With winters filled by observers nearby, the airport's own snowfall alone is no measure of a record.
    if(R.grid.snowFill&&selected.snow&&selected.snow.code!=='area'&&all.loaded.stats.snow?.days)selected.snow=all.loaded;
    const status=[];
    if(mode!=='loaded'&&book?.missing?.length)status.push('Unavailable · '+book.missing.map(s=>s===id?'ACIS '+id:s).join(', '));
    if(mode!=='loaded'&&book?.cached?.length)status.push('Saved data · '+book.cached.join(', '));
    const groups=new Map();
    for(const k of elements){
      if(k==='snow'&&!R.grid.cli)continue;
      const chosen=selected[k],stat=chosen?.stats[k];
      const group=chosen?names[chosen.code]+' '+stat.first.slice(0,4)+'–'+stat.last.slice(0,4)+' ('+stat.years+' years)':'No coverage';
      if(!groups.has(group))groups.set(group,[]);
      groups.get(group).push(metrics[k][0]);
    }
    const summary=[...groups].map(([s,fields])=>fields.join(' / ')+' · '+s).join('  |  ');
    return {...chartRecords(R,days,selected),selected,mode,names,summary,status:status.join(' · '),area:ref.area};
  }

  if(typeof module==='object'&&module.exports)module.exports={number,parts,join,series,csvRows,sources,reference,matchesIdentity,index,coverage,selectedRows,result,acisSeries,csvSeries,summarize,graph,modeFor,selectSources,chartRecords};
  else window.ClimateCheck={office:id=>sources[id]?.[0],mount,loadBook,graph,modeFor};

})();

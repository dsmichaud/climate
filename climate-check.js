// Read the full ACIS series only on request. Never splice city data into the airport record.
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
    KMDW:['LOT',1928,null,'USW00014819'],KGSP:['GSP',1884,'GSPthr','USW00003870'],
    KMLB:['MLB',1939,'MLBthr','USW00012838'],KSFM:['GYX',null,null,'USW00064709'],
    KALB:['ALY',1874,'ALBthr','USW00014735'],KMHT:['GYX',1885,'MHTthr','USW00014710'],
    K1P1:['GYX',null,null,'USW00064773'],KBVY:['BOX',null,null,'USW00054733'],
    KPWM:['GYX',1941,'PWMthr','USW00014764'],KLEB:['GYX',null,null,'USW00094765'],
    KBTV:['BTV',1884,'BTVthr','USW00014742'],
    KBDL:['BOX',null,'BDLthr'],KBGR:['CAR',null,'BGRthr'],KPVD:['BOX',null,'PVDthr'],
    KORH:['BOX',null,'ORHthr'],KCAR:['CAR',null,'CARthr']
  };
  const starts={
    CONthr:['1868-09-01','1868-01-01','1868-01-01'],
    PWMthr:['1940-11-01','1871-01-01','1882-01-01']
  };
  const exceptions={
    KMDW:'Midway 3SW continued the climate record during a gap in airport observations. Inspect both files separately. For example, only 3SW reports the −17°F low on December 23, 1983.',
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
  function series(sid){
    if(!cache.has(sid)){
      if(cache.size>=4)cache.delete(cache.keys().next().value);
      const q=new URLSearchParams({sid,sdate:'por',edate:'por',elems:'maxt,mint,pcpn,snow',meta:'name,sids,ll'});
      const request=fetch('https://data.rcc-acis.org/StnData?'+q,{signal:AbortSignal.timeout(45000)})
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
    box.innerHTML=`<summary>Check a date against the longer climate record<small></small></summary>
      <p class="sourceNote"></p><nav class="pnav references" aria-label="Climate sources"></nav>
      <div class="compareControls"><label>Date <input type="date"></label>
      <label>Compare with <select></select></label><button type="button" class="tbtn">Check</button></div>
      <p role="status"></p>
      <div class="ranges"></div><div class="markerAudit"></div>
      <h3 class="checkDate"></h3><nav class="pnav openDay" aria-label="Selected day"></nav>
      <div class="standing"></div><details class="breakdown"><summary>Prior records by source</summary>
      <div class="detailsTable"><table></table></div></details>
      <small>Standing extremes use the entire available history, including later years. Previous records use earlier years only. Highs and lows use whole °F. Traces count toward coverage but cannot set a wet or snowy record. Observation times, station moves and missing days can change comparisons. ACIS values may be preliminary.</small>`;
    box.querySelector('summary small').textContent=ref.brief;
    const note=box.querySelector('.sourceNote'),refs=box.querySelector('.references');
    const info=ref.start?'The NWS daily report lists '+ref.start+' as its general start year. ':'';
    note.textContent=info+(ref.area?'The area series combines observing sites. ':'')+(starts[ref.area]?'Area comparisons use the separate start dates published by NWS Gray. ':'')+(exceptions[id]||'')+' Chart diamonds refer to the loaded station years only.';
    const link=(host,label,url,external=false)=>{
      const a=document.createElement('a');a.href=url;a.textContent=label;
      if(external){a.target='_blank';a.rel='noopener'}
      host.append(a);
    };
    for(const [label,url] of ref.links)link(refs,label,url,true);
    const input=box.querySelector('input'),sel=box.querySelector('select'),status=box.querySelector('[role=status]'),
      table=box.querySelector('table'),audit=box.querySelector('.markerAudit'),ranges=box.querySelector('.ranges'),
      standing=box.querySelector('.standing'),links=box.querySelector('.openDay');
    if(ref.area)sel.add(new Option('Area · '+ref.area,ref.area));
    sel.add(new Option('Airport · '+id,id));
    if(id==='KMDW')sel.add(new Option('Midway 3SW · COOP','USC00111577'));
    const date=d=>g.dayY[d]+'-'+String(g.dayM[d]+1).padStart(2,'0')+'-'+String(g.dayD[d]).padStart(2,'0');
    const query=new URLSearchParams(location.hash.split('?')[1]);
    const chosen=query.get('check');
    const direct=/^\d{4}-\d{2}-\d{2}$/.test(chosen)&&Number.isFinite(Date.parse(chosen))&&new Date(chosen).toISOString().startsWith(chosen);
    if(direct&&[...sel.options].some(o=>o.value===query.get('series')))sel.value=query.get('series');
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
      row(list,['Check date','Record','Comparison','Chart',sid,'Standing extreme'],true);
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
      summary.textContent=`Chart markers · ${same} matched, ${markers.length-same-gaps} differed, ${gaps} incomplete. Select a date to inspect it.`;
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
      const t=document.createElement('table');
      row(t,['Record','Station '+g.y0+'–'+g.y1,sid+' extreme','Years'],true);
      for(const k of Object.keys(metrics)){
        const a=result(local,key,k),b=calendar?result(calendar,key,k):null;
        row(t,[metrics[k][0],a.best,b?.best||'—',b?b.total:'—']);
      }
      const explanation=document.createElement('small');
      explanation.textContent='Years count only readings for this calendar date in '+sid+'.';
      standing.replaceChildren(t,explanation);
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
      q.delete('focus');q.set('check',key);q.set('series',sid);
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
      showStanding(key,null,sid);
      status.textContent='Loading the ACIS period of record…';
      iemHistory().then(older=>{if(token===revision&&older)add('IEM · '+older.first+' onward',older.calendar)});
      const x=await series(sid).catch(()=>null);
      if(token!==revision||!box.isConnected)return;
      if(!x||!matchesIdentity(x.meta,sid)||(sid===id&&meta.ghcn&&!x.meta.sids.some(s=>s.split(' ')[0]===meta.ghcn))){
        status.textContent=x?'ACIS station identifiers differ. Comparison withheld.':'ACIS comparison unavailable. Showing the station archive.';
        audit.replaceChildren();ranges.replaceChildren();audited=null;return;
      }
      if(!x.calendar){
        const rows=selectedRows(x.data,sid);
        x.calendar=index(rows);x.coverage=coverage(rows);
      }
      status.textContent=x.meta.name+' · '+sid+' · available observations';
      showCoverage(x,sid);showStanding(key,x.calendar,sid);
      add('ACIS · '+sid,x.calendar);review(sid,x.calendar);
    }
    input.onchange=sel.onchange=box.querySelector('button').onclick=check;
    box.ontoggle=()=>{if(box.open)check()};
    figure.after(box);
    if(direct)box.open=true;
    return box;
  }
  window.ClimateCheck={mount};
})();

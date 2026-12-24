// Read the full ACIS series only on request. Never splice city data into the airport record.
(() => {
  'use strict';
  const areas={KCON:'CONthr',KBOS:'BOSthr',KPWM:'PWMthr',KMHT:'MHTthr',KBDL:'BDLthr',
    KBTV:'BTVthr',KALB:'ALBthr',KBGR:'BGRthr',KPVD:'PVDthr',KORH:'ORHthr',KCAR:'CARthr'};
  const offices={KCON:'gyx',KPSM:'gyx',KMHT:'gyx',KPWM:'gyx',KBOS:'box',KBDL:'box',
    KPVD:'box',KORH:'box',KBTV:'btv',KALB:'aly',KCAR:'car',KBGR:'car'};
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
    let prior=NaN,years=[],count=0,full=NaN,reading,firstYear;
    for(const r of rows){
      const v=number(k,r[column]);
      if(r[0]===date)reading=r[column];
      if(!Number.isFinite(v))continue;
      if(!Number.isFinite(full)||sign*v>sign*full)full=v;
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
    return {v,prior,years,count,firstYear,full,record,comparison,
      observed:reading==='T'?'Trace':fmt(k,v),previous:years.length?fmt(k,prior)+' ('+years.join(', ')+')':'—'};
  }
  function mount(figure,R,meta,days,loadDaily,markers=[]){
    if(!figure||!days.length)return;
    const box=document.createElement('details'),g=R.grid,D=R.daily,office=offices[meta.id];
    box.className='card';box.style.margin='10px 0';
    box.innerHTML=`<summary style="cursor:pointer;font-weight:650">Check a date against the longer climate record</summary>
      <p><label>Date <input type="date"></label> <label>Comparison <select></select></label> <button type="button" class="tbtn">Check</button></p>
      <p role="status"></p><div class="markerAudit" style="overflow:auto;max-height:18rem"></div>
      <p class="checkDate"></p><div style="overflow:auto"><table></table></div>
      <small>Previous records use earlier years with readings on the same date. The marker check uses the entire available series, including later years. Gaps and observing-day boundaries can change a result. The raw IEM summaries may include older locations. A threaded city series can span multiple sites. ACIS values may be preliminary. <a href="https://www.weather.gov/wrh/Climate${office?'?wfo='+office:''}" target="_blank" rel="noopener">NWS NOWData ↗</a>.</small>`;
    const input=box.querySelector('input'),sel=box.querySelector('select'),status=box.querySelector('[role=status]'),
      table=box.querySelector('table'),audit=box.querySelector('.markerAudit');
    if(areas[meta.id])sel.add(new Option('City series · '+areas[meta.id],areas[meta.id]));
    sel.add(new Option('Station · '+meta.id,meta.id));
    const date=d=>g.dayY[d]+'-'+String(g.dayM[d]+1).padStart(2,'0')+'-'+String(g.dayD[d]).padStart(2,'0');
    input.value=date(markers.find(r=>!r.first)?.d??days.findLast(d=>Number.isFinite(D.Tmax[d]))??days[0]);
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
      row(list,['Check date','Record','Chart',sid,'Standing extreme','Comparison'],true);
      let same=0,gaps=0;
      for(const r of markers){
        const key=date(r.d),k=r.kind,info=result(external,key,k),a=document.createElement('button');
        a.type='button';a.className='linkbtn';a.textContent=key;
        a.onclick=()=>{input.value=key;check();box.querySelector('.checkDate').scrollIntoView({block:'center'})};
        let label;
        if(!Number.isFinite(info.v)||!info.count){label='Incomplete';gaps++}
        else if(info.v!==r.v)label='Reading differs';
        else if(!info.record)label='Longer record exceeds it';
        else if(r.first||info.comparison!==(r.tie?'Tied':'Broken'))label='Prior history differs';
        else{label='Matches';same++}
        row(list,[a,metrics[k][0],fmt(k,r.v),info.observed,fmt(k,info.full),label]);
      }
      summary.textContent=`Chart markers · ${same} matched, ${markers.length-same-gaps} differed, ${gaps} incomplete. Select a date to inspect it.`;
      audit.append(summary,list);
    }
    async function check(){
      const key=input.value,token=++revision,sid=sel.value;
      table.replaceChildren();
      if(!key){status.textContent='Choose a calendar date.';return}
      local??=index(Array.from(g.dayY,(_,d)=>[date(d),D.Tmax[d],D.Tmin[d],g.climateDaily?.precip[d],g.cli?.snow[d]]));
      function add(label,calendar){
        for(const k of Object.keys(metrics)){
          const m=result(calendar,key,k);
          row(table,[label,metrics[k][0],m.observed,m.previous,m.count,m.comparison]);
        }
      }
      box.querySelector('.checkDate').textContent='Day comparison · '+key;
      row(table,['Series','Extreme','Observed','Previous record','Prior years','Result'],true);
      add(meta.id+' · '+g.y0+' onward',local);
      status.textContent='Loading the ACIS period of record…';
      if(priorSid!==sid){audit.replaceChildren();audited=null;priorSid=sid}
      const acis=series(sid).catch(()=>null);
      const older=await iemHistory();
      if(token!==revision)return;
      if(older)add('IEM · '+older.first+' onward',older.calendar);
      const x=await acis;
      if(token!==revision)return;
      if(!x){status.textContent='ACIS comparison unavailable. Available station data are shown below.';return}
      status.textContent=[x.meta?.name,sid,x.data[0][0]+' to '+x.data.at(-1)[0]].join(' · ');
      x.calendar??=index(x.data);
      add('ACIS · '+sid,x.calendar);review(sid,x.calendar);
    }
    input.onchange=sel.onchange=box.querySelector('button').onclick=check;
    box.ontoggle=()=>{if(box.open)check()};
    figure.after(box);
  }
  window.ClimateCheck={mount};
})();

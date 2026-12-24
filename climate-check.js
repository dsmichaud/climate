// On-demand comparison only. A city climate series must not silently replace the airport.
(() => {
  'use strict';
  const threads={KCON:'CONthr',KBOS:'BOSthr',KPWM:'PWMthr',KMHT:'MHTthr'};
  const cache=new Map();
  function series(sid){
    if(!cache.has(sid)){
      const q=new URLSearchParams({sid,sdate:'por',edate:'por',elems:'maxt,mint',meta:'name,sids,ll'});
      const request=fetch('https://data.rcc-acis.org/StnData?'+q,{signal:AbortSignal.timeout(30000)})
        .then(r=>{if(!r.ok)throw Error();return r.json()})
        .then(x=>{if(!x.data?.length)throw Error();return x})
        .catch(e=>{cache.delete(sid);throw e});
      cache.set(sid,request);
    }
    return cache.get(sid);
  }
  const value=v=>v!=null&&String(v).trim()&&Number.isFinite(+v)?Math.round(+v):NaN;
  function compare(rows,key){
    const day=rows.filter(r=>r[0].slice(4)===key.slice(4)&&r[0]<=key);
    return [[1,1],[2,-1],[2,1],[1,-1]].map(([col,sign])=>{
      const valid=day.filter(r=>r[0]<key&&Number.isFinite(value(r[col])));
      const best=valid.reduce((b,r)=>Math.max(b,value(r[col])*sign),-Infinity)*sign;
      const years=valid.filter(r=>value(r[col])===best).map(r=>r[0].slice(0,4));
      const v=value(day.find(r=>r[0]===key)?.[col]);
      return [Number.isFinite(v)?v+'°F':'—',years.length?best+'°F ('+years.join(', ')+')':'—',
        valid.length,!years.length||!Number.isFinite(v)?'—':best===v?'Tied':sign*(v-best)>0?'Broken':'—'];
    });
  }
  function mount(figure,R,meta,days,loadDaily){
    if(!figure||!days.length)return;
    const box=document.createElement('details'),g=R.grid,D=R.daily;
    box.className='card';box.style.margin='10px 0';
    box.innerHTML=`<summary style="cursor:pointer;font-weight:650">Check a date against the longer climate record</summary>
      <p><label>Date <input type="date"></label> <label>Comparison <select></select></label> <button type="button" class="tbtn">Check</button></p>
      <p role="status"></p><div style="overflow:auto"><table></table></div>
      <small>Each row compares that day with earlier years reporting the same calendar date. The chart uses the loaded airport record. The separate IEM series uses raw daily summaries, which may include earlier sites. ACIS can have gaps, and NWS city records may combine several locations. Verify official records with <a href="https://www.weather.gov/wrh/Climate?wfo=gyx" target="_blank" rel="noopener">NWS NOWData ↗</a>.</small>`;
    const input=box.querySelector('input'),sel=box.querySelector('select'),status=box.querySelector('[role=status]'),table=box.querySelector('table');
    if(threads[meta.id])sel.add(new Option('City series · '+threads[meta.id],threads[meta.id]));
    sel.add(new Option('Station · '+meta.id,meta.id));
    const local=Array.from(g.dayY,(y,d)=>[y+'-'+String(g.dayM[d]+1).padStart(2,'0')+'-'+String(g.dayD[d]).padStart(2,'0'),D.Tmax[d],D.Tmin[d]]);
    input.value=local[days.findLast(d=>Number.isFinite(D.Tmax[d]))??days[0]][0];
    let revision=0,history;
    function iemHistory(){
      return history??=loadDaily().then(csv=>{
        if(!csv)return [];
        const [header,...lines]=csv.trim().split(/\r?\n/);
        const keys=header.split(','),cols=['day','max_temp_f','min_temp_f'].map(k=>keys.indexOf(k));
        if(cols.includes(-1))return [];
        return lines.map(line=>{const a=line.split(',');return cols.map(i=>a[i])}).filter(r=>/^\d{4}-\d\d-\d\d$/.test(r[0]));
      }).catch(()=>[]);
    }
    async function check(){
      const key=input.value,token=++revision,sid=sel.value;
      table.replaceChildren();
      if(!key){status.textContent='Choose a calendar date.';return}
      function row(cells){const tr=table.insertRow();for(const cell of cells)tr.insertCell().textContent=cell}
      function add(label,rows){
        compare(rows,key).forEach((r,i)=>row([label,['High','Low','Warmest low','Coldest high'][i],...r]));
      }
      row(['Series','Extreme','Observed','Previous record','Prior years','Result']);
      add(meta.id+' · '+g.y0+' onward',local);
      status.textContent='Loading the ACIS period of record…';
      const older=await iemHistory();
      if(token!==revision)return;
      if(older.length)add('IEM · '+older[0][0].slice(0,4)+' onward',older);
      try{
        const x=await series(sid);
        if(token!==revision)return;
        status.textContent=[x.meta?.name,sid,x.data[0][0]+' to '+x.data.at(-1)[0]].join(' · ');
        add('ACIS · '+sid,x.data);
      }catch{if(token===revision)status.textContent='ACIS comparison unavailable. Available station data are shown below.'}
    }
    input.onchange=sel.onchange=box.querySelector('button').onclick=check;
    box.ontoggle=()=>{if(box.open)check()};
    figure.after(box);
  }
  window.ClimateCheck={mount};
})();

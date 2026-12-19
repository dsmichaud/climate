(() => {
  const url='https://raw.githubusercontent.com/dsmichaud/climate-data/forecast-preview/latest.json';
  let cached, expires=0, timer;
  window.middayPreview=async (id,history=false) => {
    const el=document.getElementById('midday');
    if(!el)return;
    clearTimeout(timer);
    const marker=document.createElement('div');
    el.replaceChildren(marker);
    if(!/^(KALB|KBOI|KBOS|KCON|KDAW|KDEN|KGSP|KMDW|KMIA|KMLB|KPHX|KPSM|KSFM)$/.test(id))return;
    const root=marker.attachShadow({mode:'open'});
    try {
      if(Date.now()>=expires){
        expires=Date.now()+300000;
        cached=fetch(url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()});
      }
      const data=await cached, s=data.stations[id];
      if(!marker.isConnected)return;
      const age=Date.now()-Date.parse(data.reference);
      const rows=s.hours.filter(([t])=>Date.parse(t)>Date.now());
      if(!(age>=0 && age<27*36e5 && rows.length))throw Error();
      const time=new Intl.DateTimeFormat('en-US',{timeZone:s.tz,weekday:'short',hour:'numeric',timeZoneName:'short'});
      const label=s.approved?'Experimental temperature correction':'Original temperatures only';
      const cells=rows.map(([t,a,b])=>{
        const d=Math.round(Number((b??a).toFixed(1))*10)-Math.round(Number(a.toFixed(1))*10);
        return '<tr><td>'+time.format(new Date(t))+'</td><td>'+a.toFixed(1)+'°</td>'+
          (s.approved?'<td><b>'+b.toFixed(1)+'°</b></td><td>'+(d>0?'+':'')+(d/10).toFixed(1)+'°</td>':'')+'</tr>';
      }).join('');
      root.innerHTML=`<style>
        details{background:#f3f9f8;color:#163e48;border:1px solid #b6d6d1;border-radius:12px;padding:12px;margin:14px 0;font:14px/1.5 system-ui;font-variant-numeric:tabular-nums}
        summary{cursor:pointer;font-weight:650}p{margin:8px 0}div{max-height:240px;overflow:auto}
        table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:right;padding:6px 3px;border-bottom:1px solid #cee2df}
        th{position:sticky;top:0;background:#dfefec}th:first-child,td:first-child{text-align:left}a{color:#00685f}
      </style><details ${history?'open':''}><summary>${id} · ${label}</summary>
      <p>NDFD · ${new Date(data.reference).toISOString().slice(0,16).replace('T',' ')} UTC · Station local time · °F</p>
      <div tabindex="0" role="region" aria-label="Upcoming forecasts"><table><thead><tr><th>Valid</th><th>Original</th>${s.approved?'<th>Adjusted</th><th>Δ</th>':''}</tr></thead><tbody>${cells}</tbody></table></div>
      <p>${s.approved?'This experiment uses one daily forecast. The latest NWS forecast may differ.':'The correction did not meet the historical screening criteria here.'}</p>
      <p>2025–26 historical mean absolute error · ${s.raw.toFixed(2)}°F original vs ${s.adjusted.toFixed(2)}°F adjusted across ${s.n.toLocaleString('en-US')} matches. Fixed sample, independent of filters. Future gains are uncertain.</p>
      <a href="https://github.com/dsmichaud/climate-data/tree/main/forecast/bias">Selection criteria</a>
      ${history?'':' · <a href="forecast-history/?station='+id+'">Forecast accuracy</a>'}</details>`;
      const details=root.querySelector('details');
      const until=Math.min(27*36e5-age,Date.parse(rows[0][0])-Date.now(),900000);
      timer=setTimeout(async()=>{
        if(!marker.isConnected)return;
        const open=details.open;
        await window.middayPreview(id,history);
        const next=el.firstChild?.shadowRoot?.querySelector('details');
        if(next)next.open=open;
      },Math.max(1000,until+50));
    }catch{
      expires=0;
      if(history)root.appendChild(document.createElement('p')).textContent='Midday comparison unavailable or out of date. Historical results are separate.';
    }
  };
})();

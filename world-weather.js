// Forecasts for stations outside the US. Match a Canadian forecast by distance.
window.WorldWeather=(()=>{
  async function json(url){
    const response=await fetch(url,{signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Forecast service unavailable');
    return response.json();
  }
  function describe(code){
    if(code==null)return '–';
    return ['Clear','Mainly clear','Partly cloudy','Overcast'][code]||
      (code>=95?'Thunderstorms':code>=85?'Snow showers':code>=80?'Rain showers':
        code>=71?'Snow':code>=66?'Freezing rain':code>=61?'Rain':
        code>=56?'Freezing drizzle':code>=51?'Drizzle':'Fog');
  }
  async function forecast(el,{country,lat,lon,tz},C,render){
    const row=(label,summary)=>'<tr><th scope="row">'+C.esc(label)+'</th><td>'+C.esc(summary)+'</td></tr>';
    if(country==='CA'){
      try{
        const bbox=[lon-.75,lat-.55,lon+.75,lat+.55].join(',');
        const data=await json('https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&limit=100&bbox='+bbox);
        const near=data.features.map(f=>{
          const [x,y]=f.geometry.coordinates;
          return {p:f.properties,km:111*Math.hypot(y-lat,(x-lon)*Math.cos(lat*Math.PI/180))};
        }).filter(x=>x.km<=60&&x.p.forecastGroup?.forecasts?.length).sort((a,b)=>a.km-b.km)[0];
        const group=near.p.forecastGroup,issued=Date.parse(group.timestamp.en);
        if(!(Math.abs(Date.now()-issued)<86400000))throw Error();
        const rows=group.forecasts.filter(f=>f.textSummary?.en).map(f=>row(f.period.textForecastName.en,f.textSummary.en));
        if(!rows.length)throw Error();
        el.innerHTML='<p><a href="https://weather.gc.ca/en/location/index.html?coords='+lat+','+lon+'">Environment Canada</a> · '+C.esc(near.p.name.en)+' · '+Math.round(near.km)+' km from station · issued '+new Date(issued).toLocaleString()+'</p><table>'+rows.join('')+'</table>';
        return;
      }catch{/* No nearby, recent city forecast. Use model guidance. */}
    }
    try{
      const {daily:d}=await json('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone='+encodeURIComponent(tz||'auto'));
      if(!el.isConnected)return;
      const days=d.time.map((key,i)=>{
        const [y,month,day]=key.split('-').map(Number);
        const f=v=>Number.isFinite(v)?v*1.8+32:NaN;
        return {key,y,m:month-1,d:day,text:describe(d.weather_code[i]),fHi:f(d.temperature_2m_max[i]),fLo:f(d.temperature_2m_min[i]),pop:d.precipitation_probability_max?.[i]};
      });
      if(render){
        render(days);
        el.insertAdjacentHTML('afterbegin','<p class="pnote">Model forecast · <a href="https://open-meteo.com/">Open-Meteo</a> · local days · peak hourly precipitation probability</p>');
        return;
      }
      const temp=v=>Number.isFinite(v)?C.fT(v*1.8+32):'–';
      el.innerHTML='<p>'+(country==='CA'?'Nearby Environment Canada forecast unavailable. ':'')+'Seven-day model forecast from <a href="https://open-meteo.com/">Open-Meteo</a> · local dates · high / low</p><table>'+d.time.map((day,i)=>row(day,describe(d.weather_code[i])+' · '+temp(d.temperature_2m_max[i])+' / '+temp(d.temperature_2m_min[i]))).join('')+'</table>';
    }catch{el.textContent='Forecast unavailable for this station.'}
  }
  return {forecast};
})();

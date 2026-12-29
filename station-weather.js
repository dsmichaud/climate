/* Display helpers for observations. Unknown is deliberately not clear or zero. */
(function(root){
  'use strict';
  const labels={FEW:'Few clouds',SCT:'Scattered',BKN:'Broken',OVC:'Overcast',VV:'Vertical visibility',CLR:'Clear',SKC:'Clear',NSC:'No significant cloud',NCD:'No cloud detected',CAVOK:'Ceiling and visibility OK'};
  const skyCode={FEW:2,SCT:4,BKN:6,OVC:8,VV:9,CLR:0,SKC:0,NSC:0,NCD:0,CAVOK:0};
  const num=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(+v)?+v:NaN;
  const main=raw=>String(raw||'').split(/\b(?:RMK|TEMPO|BECMG|NOSIG)\b/)[0];
  const wxRE=/^(?:[-+]|VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS){1,3}$|^(?:VC)?(?:TS|SH)$/;
  function rawSky(raw){
    return main(raw).trim().split(/\s+/).flatMap(token=>{
      const m=token.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(?:CB|TCU)?$|^(CLR|SKC|NSC|NCD|CAVOK)$/);
      return m?[{code:m[1]||m[3],feet:m[2]==='///'?NaN:num(m[2])*100}]:[];
    });
  }
  function skyText(layers){
    return layers.map(l=>labels[l.code]+(Number.isFinite(l.feet)?' '+l.feet.toLocaleString('en-US')+' ft':'')).join(' · ');
  }
  function rawWeather(raw){return main(raw).split(/\s+/).filter(t=>wxRE.test(t)).join(' ');}
  function pressureTendency(raw){
    const match=String(raw||'').split(/\bRMK\b/)[1]?.match(/(?:^|\s)5([0-8])(\d{3})(?=\s|$)/);
    return match?{code:+match[1],change:(+match[1]>=5?-1:1)*+match[2]/10}:null;
  }
  /** The wind group and peak-wind remark of a report, in mph. `at` is the report's time, which dates the peak. */
  function rawWind(raw,at=NaN){
    const KT=1.150779448,none={dir:NaN,wind:NaN,gust:NaN,variable:false,peak:NaN,peakTime:NaN};
    const m=main(raw).match(/(?:^|\s)(VRB|\d{3})(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)(?=\s|$)/);
    const unit=m?.[4]==='MPS'?1.94384449*KT:KT,variable=m?.[1]==='VRB';
    const pk=String(raw||'').split(/\bRMK\b/)[1]?.match(/\bPK WND \d{3}(\d{2,3})\/(\d{2})?(\d{2})(?=\s|$)/);
    let peakTime=NaN;
    if(pk&&Number.isFinite(at)){
      const t=new Date(at);
      t.setUTCSeconds(0,0);t.setUTCMinutes(+pk[3]);
      if(pk[2])t.setUTCHours(+pk[2]);
      peakTime=t.getTime();
      if(peakTime>at)peakTime-=pk[2]?864e5:36e5;
    }
    return {...none,...(m?{dir:variable?NaN:+m[1],wind:+m[2]*unit,gust:m[3]?+m[3]*unit:NaN,variable}:{}),
      ...(pk?{peak:+pk[1]*KT,peakTime}:{})};
  }
  function fromIem(row){
    let layers=rawSky(row.metar);
    if(!layers.length)layers=[1,2,3,4].flatMap(i=>Object.hasOwn(labels,row['skyc'+i])?[{code:row['skyc'+i],feet:num(row['skyl'+i])}]:[]);
    return {temp:num(row.tmpf),dew:num(row.dwpf),wind:num(row.sknt)*1.150779448,gust:num(row.gust)*1.150779448,peak:num(row.peak_wind_gust)*1.150779448,peakTime:Date.parse((row.peak_wind_time||'').replace(' ','T')+'Z'),
      direction:num(row.drct),visibility:num(row.vsby),precip:row.p01i==='T'?0:num(row.p01i),trace:row.p01i==='T',
      sky:skyText(layers),skyCode:layers.length?Math.max(...layers.map(l=>skyCode[l.code])):null,
      weather:rawWeather(row.metar)||(row.wxcodes==='M'?'':row.wxcodes||''),slp:num(row.mslp),tendency:pressureTendency(row.metar)};
  }
  function describe(ob,raw){
    const s=rawSky(raw);
    const layers=s.length?s:(ob.cloudLayers||[]).flatMap(l=>Object.hasOwn(labels,l.amount)?[{code:l.amount,feet:l.base?.value==null?NaN:Math.round(l.base.value/0.3048)}]:[]);
    let desc=String(ob.textDescription||'').trim();
    if(/^(?:[-–—]+|unknown|unavailable|n\/a)$/i.test(desc))desc='';
    const weather=rawWeather(raw);
    return [weather||desc,skyText(layers)].filter(Boolean).join(' · ')||'Unavailable';
  }
  root.StationWeather={rawSky,skyText,rawWeather,pressureTendency,rawWind,fromIem,describe};
})(globalThis);

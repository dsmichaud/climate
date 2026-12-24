(() => {
  'use strict';
  // Callouts are anchored to the true airport coordinates by the map canvas.
  const layout={CAR:[80,8],HUL:[91,22],BGR:[78,34],AUG:[60,28],PWM:[80,49],
    SFM:[60,43],PSM:[69,58],CON:[43,44],MHT:[49,58],BOS:[66,73],BTV:[23,27],
    LEB:[28,39],ALB:[9,49],ORH:[35,66],BDL:[20,62],PVD:[48,79],ACK:[79,89],
    BDR:[25,84],JFK:[8,90]};
  function legacy(r){
    if(!r)return {};
    const cover=(r[8]||'').split('/')[0].match(/\b(CLR|SKC|FEW|SCT|BKN|OVC|VV)\b/g)||[];
    return {t:r[1],td:r[2],p:r[3],w:r[4],g:r[5],dir:r[6],
      skyCode:cover.length?Math.max(...cover.map(s=>({CLR:0,SKC:0,FEW:2,SCT:4,BKN:6,OVC:8,VV:9})[s])):null};
  }
  function draw(button,id,row){
    const r=Array.isArray(row)?legacy(row):row||{};
    const active=button.matches('.current,.active');
    button.classList.add('isModel');
    button.classList.toggle('gap',!row);
    button.innerHTML=StationModel.model({temp:r.t,dew:r.td,slp:r.p,windKt:r.w,gust:r.g,
      direction:r.dir,weather:r.wx,skyCode:r.skyCode},id.replace(/^K/,'').slice(-3),x=>x,active);
    button.setAttribute('aria-label',[id,button.title,!row?'No recent report':'',
      r.t!=null?Math.round(r.t)+'°F':'',r.td!=null?'dew point '+Math.round(r.td)+'°F':'',
      r.p!=null?r.p+' hPa':'',r.w!=null?r.w+' kt':''].filter(Boolean).join(' · '));
  }
  function setup(){
    const models=document.getElementById('plotStyle').value==='models';
    document.getElementById('map').classList.toggle('models',models);
    if(models)document.getElementById('legend').textContent='Temperature / dew point (°F) · Wind (kt) · Coded SLP · Faded stations lack a recent report';
    return models;
  }
  window.ReplayPlots={draw,setup,layout};
})();

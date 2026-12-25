// Products scoped to this instance of the Now page.
(()=>{
  'use strict';
  const root='https://api.weather.gov/products/';
  const validOffice=x=>/^[A-Z]{3}$/.test(x||'');
  const matches=(x,office)=>x?.productCode==='AFD'&&x.issuingOffice?.slice(-3)===office&&Number.isFinite(Date.parse(x.issuanceTime));
  async function bulletin(office,request=fetch){
    if(!validOffice(office))throw Error('No local NWS office');
    async function get(path){
      const r=await request(root+path,{cache:'no-store',signal:AbortSignal.timeout(14000)});
      if(!r.ok)throw Error('NWS unavailable');
      return r.json();
    }
    const list=await get('types/AFD/locations/'+office);
    const latest=list['@graph']?.filter(x=>matches(x,office)&&/^[\da-f-]+$/i.test(x.id))
      .sort((a,b)=>Date.parse(b.issuanceTime)-Date.parse(a.issuanceTime))[0];
    if(!latest)throw Error('No discussion');
    const x=await get(latest.id);
    if(!matches(x,office)||x.id!==latest.id||!x.productText?.trim())throw Error('Invalid bulletin');
    return x;
  }
  const afd=`<div id="nowAfd">
    <div class="nowTools"><span role="status">Finding the local forecast office…</span>
    <button type="button" class="tbtn" disabled>Refresh</button><a hidden target="_blank" rel="noopener">Open at NWS ↗</a></div>
    <pre tabindex="0" hidden aria-label="Forecast discussion"></pre></div>`;
  function discussion(host,meta,point,fallback){
    if(!host?.isConnected)return;
    const office=[point?.cwa,point?.gridId,fallback].find(validOffice);
    const status=host.querySelector('span'),pre=host.querySelector('pre'),button=host.querySelector('button'),a=host.querySelector('a');
    if(!office){
      status.textContent='No NWS office found for this location.';
      button.hidden=true;a.hidden=false;a.href='https://www.weather.gov/';return;
    }
    a.hidden=false;
    a.href='https://forecast.weather.gov/product.php?site='+office+'&issuedby='+office+'&product=AFD&format=txt&version=1&glossary=1';
    const format=new Intl.DateTimeFormat('en-US',{timeZone:meta.tz||'UTC',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    let shown='';
    async function refresh(){
      button.disabled=true;status.textContent='Checking '+office+'…';
      try{
        const b=await bulletin(office);
        if(!host.isConnected)return;
        const time=Date.parse(b.issuanceTime);
        shown=office+' · Issued '+format.format(time);
        status.textContent=shown+(Date.now()-time>12*3600000?' · More than 12 hours old':'');
        if(pre.dataset.id!==b.id){
          pre.textContent=b.productText.trim();pre.dataset.id=b.id;pre.hidden=false;pre.scrollTop=0;
        }
      }catch{
        status.textContent=shown?shown+' · Refresh failed, showing previous issue.':office+' discussion unavailable. Retry or open at NWS.';
      }finally{button.disabled=false}
    }
    button.onclick=refresh;refresh();
    const timer=setInterval(()=>{
      if(!host.isConnected)clearInterval(timer);
      else if(!document.hidden&&!button.disabled)refresh();
    },600000);
  }
  const sat=`<div id="nowSat"><div class="nowTools">
    <label>NOAA GOES <select aria-label="Satellite image"><option value="GEOCOLOR">GeoColor</option><option value="13">Enhanced infrared · 10.3 µm</option></select></label>
    <button type="button" class="tbtn">Refresh</button><a target="_blank" rel="noopener">Satellite loops ↗</a></div>
    <p class="pnote" role="status"></p><div class="satFrame"></div></div>`;
  function region({lat,lon}){
    if(lat>=38&&lat<=48&&lon>=-81&&lon<=-65)return ['GOES19','SECTOR/ne','Northeast','ne'];
    if(lat>=24&&lat<38&&lon>=-87&&lon<=-75)return ['GOES19','SECTOR/se','Southeast','se'];
    if(lat>=25&&lat<=50&&lon>=-125&&lon<=-65)return ['GOES19','CONUS','Contiguous U.S.'];
    return [lon< -110?'GOES18':'GOES19','FD','Full disk'];
  }
  function satellite(host,meta){
    const [sat,area,name,sector]=region(meta),sel=host.querySelector('select'),frame=host.querySelector('.satFrame');
    const status=host.querySelector('p'),button=host.querySelector('button');
    const size=sector?'1200x1200':area==='CONUS'?'1250x750':'1808x1808';
    frame.style.aspectRatio=area==='CONUS'?'5 / 3':'1';
    host.querySelector('a').href='https://www.star.nesdis.noaa.gov/GOES/'+(sector?'sector.php?sat=G19&sector='+sector:area==='CONUS'?'conus.php?sat=G19':'fulldisk.php?sat=G'+sat.slice(-2));
    let run=0,active=false;
    function refresh(){
      const n=++run,img=new Image(),label=name+' · '+sel.selectedOptions[0].textContent;
      status.textContent='Loading '+label+'…';button.disabled=true;
      img.alt=label;
      img.onload=()=>{
        if(n!==run)return;
        frame.replaceChildren(img);button.disabled=false;
        status.textContent=label+' · Image time printed in UTC';
      };
      img.onerror=()=>{
        if(n!==run)return;
        status.textContent='Image unavailable.'+(frame.firstChild?' Still showing '+frame.firstChild.alt+'.':' Try the NOAA link.');
        button.disabled=false;
      };
      img.src='https://cdn.star.nesdis.noaa.gov/'+sat+'/ABI/'+area+'/'+sel.value+'/'+size+'.jpg?t='+Math.floor(Date.now()/300000);
    }
    sel.onchange=button.onclick=refresh;
    const observer=new IntersectionObserver(entries=>{
      active=entries[0].isIntersecting;
      if(active&&!run)refresh();
    },{rootMargin:'240px'});
    observer.observe(host);
    const timer=setInterval(()=>{
      if(!host.isConnected){observer.disconnect();clearInterval(timer)}
      else if(active&&!document.hidden&&!button.disabled)refresh();
    },300000);
  }
  if(typeof module==='object'&&module.exports)module.exports={region,bulletin};
  else window.NowProducts={afd,sat,discussion,satellite};
})();

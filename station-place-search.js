/* City-to-station search. City coordinates: Open-Meteo / GeoNames; stations: IEM. */
(function (root) {
  'use strict';
  const US = {
    AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado', CT:'Connecticut',
    DE:'Delaware', DC:'District of Columbia', FL:'Florida', GA:'Georgia', HI:'Hawaii', ID:'Idaho', IL:'Illinois',
    IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Louisiana', ME:'Maine', MD:'Maryland',
    MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Mississippi', MO:'Missouri', MT:'Montana',
    NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey', NM:'New Mexico', NY:'New York',
    NC:'North Carolina', ND:'North Dakota', OH:'Ohio', OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania',
    RI:'Rhode Island', SC:'South Carolina', SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah',
    VT:'Vermont', VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming'
  };
  const CA = {
    AB:'Alberta', BC:'British Columbia', MB:'Manitoba', NB:'New Brunswick', NL:'Newfoundland and Labrador',
    NS:'Nova Scotia', NT:'Northwest Territories', NU:'Nunavut', ON:'Ontario', PE:'Prince Edward Island',
    QC:'Quebec', SK:'Saskatchewan', YT:'Yukon'
  };
  const normalize=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  function parse(text) {
    const m=String(text||'').trim().match(/^([^,]{2,100}),\s*([^,]{2,32})$/u);
    if(!m || !/\p{L}/u.test(m[1]))return null;
    const alias={nf:'NL',pq:'QC',yukonterritory:'YT',washingtondc:'DC',newfoundland:'NL'};
    const reg=normalize(m[2]), key=alias[reg]||[...Object.keys(US),...Object.keys(CA)].find(k=>[k,US[k],CA[k]].some(x=>x&&normalize(x)===reg));
    if(!key)return null;
    return {city:m[1].trim(),region:key,admin:US[key]||CA[key],country:US[key]?'US':'CA'};
  }
  function choose(results, target) {
    const city=normalize(target.city), admin=normalize(target.admin);
    const regions=new Set([admin, ...(target.region==='YT'?['yukonterritory']:[]), ...(target.region==='NL'?['newfoundlandlabrador']:[])]);
    const inRegion=(Array.isArray(results)?results:[]).filter(x=>x.country_code===target.country&&regions.has(normalize(x.admin1))&&Number.isFinite(x.latitude)&&Number.isFinite(x.longitude));
    const valid=inRegion.filter(x=>/^PPL/.test(x.feature_code||'')||!x.feature_code);
    return valid.find(x=>normalize(x.name)===city)||valid.find(x=>normalize(x.name).startsWith(city))||null;
  }
  function nearest(stations, point, km, count=8) {
    const seen=new Set();
    return stations
      .filter(s=>['US','CA'].includes(s.country)&&Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&s.y0&&/^[A-Z][A-Z0-9]{3}$/.test(s.id))
      .map(s=>({...s,km:km(point.latitude,point.longitude,s.lat,s.lon)}))
      .sort((a,b)=>a.km-b.km||Number(Boolean(a.y1))-Number(Boolean(b.y1))||a.id.localeCompare(b.id))
      .filter(s=>!seen.has(s.id)&&seen.add(s.id)).slice(0,count);
  }
  const cache=new Map();
  async function lookup(target,getText) {
    const key=target.country+'|'+target.region+'|'+normalize(target.city);
    if(cache.has(key))return cache.get(key);
    if(cache.size>=40)cache.delete(cache.keys().next().value);
    const url=new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.search=new URLSearchParams({name:target.city,count:'100',language:'en',countryCode:target.country});
    const req=Promise.resolve().then(()=>getText(url.href,{timeout:7000,retries:0})).then(x=>choose(JSON.parse(x).results,target));
    cache.set(key,req);
    req.catch(()=>{if(cache.get(key)===req)cache.delete(key)});
    return req;
  }
  root.StationPlaceSearch={parse,choose,nearest,lookup};
})(typeof globalThis==='undefined'?window:globalThis);

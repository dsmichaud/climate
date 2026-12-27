/* Which recent years to show first while the rest of a long station record loads.
   The first stage always holds every year of the climatology period, so normals stay put to within
   a few hundredths of a degree (quality checks see more data later). Records, ranks and the figures
   built on the whole record, such as pressure and rain intensity, can change, and the page says so. */
(root=>{
  const PAGES=new Set(['now','y','m','graphs','region']);
  const NORMAL_YEARS=30, WORTH=8; // skip the first stage unless it saves at least this many years
  /** First year of the first stage, or null when the whole period should load at once.
      first: earliest year known to exist. clim: the Climatology period setting. thisYear: current year. */
  function start({page,y0,y1,first,clim,thisYear}){
    if(!PAGES.has(page||'y')||clim==='all')return null;
    const end=Math.min(y1,thisYear), begin=Math.max(y0,Number.isFinite(first)?first:y0);
    let from=Math.min(end,thisYear-1)-(NORMAL_YEARS-1);
    if(Array.isArray(clim))from=Math.min(from,clim[0]);
    else if(clim==='normals')from=Math.min(from,1991);
    return from-begin>=WORTH?from:null;
  }
  const api={start,PAGES};
  root.StagedLoad=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

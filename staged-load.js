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
  /** Whether a saved whole-record copy answers a request. period: years it holds. req: years asked for when it was
      saved, so a copy that starts after req[0] is known to start where the station does. */
  function usable({req,period},y0,y1){
    return y0<=period[0]&&y1>=period[1]&&(y0>=req[0]||period[0]>req[0])&&(y1<=req[1]||period[1]<req[1]);
  }
  /** Whether nearly all past years of a period are saved, so opening it needs no long download. */
  function saved(have,{y0,y1,thisYear}){
    let missing=0,past=0;
    for(let y=y0;y<=Math.min(y1,thisYear-1);y++){past++;if(!have.has(y))missing++;}
    return past>0&&missing<=1&&missing<past;
  }
  const api={start,usable,saved,PAGES};
  root.StagedLoad=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

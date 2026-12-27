/* Blanks that IEM decodes as zero.
   Older reports often lack a temperature or a dew point. IEM fills the missing one with 0°C, so Portsmouth's
   2 PM report on June 20, 1952 (dew point 0.0°C, no temperature in NOAA's original) reads 32/32°F.
   Real 32° readings are common, so a value goes only when the reports around it contradict it. Checked against
   NOAA originals for 49 station-years at ten airports: 51 of 51 false temperatures found and 0 of 236 real ones
   removed; 961 of 1,139 false dew points found and 7 of 5,810 real ones removed.
   Shared by the page and, through clean-reports.cjs, the nightly archive. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FilledReports=api;})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const ZERO=32, GAP=10, RUN=16, SPREAD=15, NEAR=24, TEMP_GAP=12, OUTAGE=48, CLEAR=7;
  const ok=Number.isFinite;
  /** Columns t (hours, ascending), T, Td, V, NaN when missing. Returns Map(index -> 'T' or 'Td'), the value to blank. */
  function flag({t,T,Td,V}){
    const out=new Map(), n=t.length, pair=i=>T[i]===ZERO&&Td[i]===ZERO;
    const sameSide=(a,b,gap)=>Math.min(a,b)>=gap||Math.max(a,b)<=-gap;
    // Temperature. The dew point is the real one, so it stays.
    const temps=[],pairs=[],dews=[];
    for(let i=0;i<n;i++){
      if(pair(i)){pairs.push(i);continue;}
      if(ok(T[i]))temps.push(i);
      if(ok(Td[i]))dews.push(i);
    }
    let k=0;
    for(const i of pairs){
      while(k<temps.length&&temps[k]<i)k++;
      const a=k>0?temps[k-1]:-1, b=k<temps.length?temps[k]:-1;
      const before=a<0?Infinity:t[i]-t[a], after=b<0?Infinity:t[b]-t[i];
      // Nothing but 32/32 for two days either way, though other reports came in: the thermometer record had stopped.
      if(Math.min(before,after)>OUTAGE){
        let others=0;
        for(let j=i-1;j>=0&&t[i]-t[j]<=OUTAGE;j--)if(!pair(j))others++;
        for(let j=i+1;j<n&&t[j]-t[i]<=OUTAGE;j++)if(!pair(j))others++;
        if(others>=3)out.set(i,'T');
      }else if(Math.max(before,after)<=NEAR&&!(V[i]<CLEAR)&&sameSide(T[a]-ZERO,T[b]-ZERO,TEMP_GAP))out.set(i,'T');
    }
    // Dew point: a stretch of exactly 32.00 that the values either side rule out, or one that holds for hours while the temperature moves.
    for(let x=0;x<dews.length;x++){
      if(Td[dews[x]]!==ZERO)continue;
      let y=x;while(y+1<dews.length&&Td[dews[y+1]]===ZERO)y++;
      const a=x>0?dews[x-1]:-1, b=y+1<dews.length?dews[y+1]:-1;
      let suspect=a>=0&&b>=0&&t[dews[x]]-t[a]<=NEAR&&t[b]-t[dews[y]]<=NEAR&&sameSide(Td[a]-ZERO,Td[b]-ZERO,GAP);
      if(!suspect&&y-x+1>=RUN){
        let lo=Infinity,hi=-Infinity;
        for(let j=x;j<=y;j++){const v=T[dews[j]];if(ok(v)){if(v<lo)lo=v;if(v>hi)hi=v;}}
        suspect=hi-lo>=SPREAD;
      }
      if(suspect)for(let j=x;j<=y;j++)if(T[dews[j]]>=ZERO+1)out.set(dews[j],'Td');
      x=y;
    }
    return out;
  }
  /** The same check on the page's hourly grid. Returns Map(hour -> 'T' or 'Td'). */
  function flagGrid(g){
    const hours=[];
    for(let h=0;h<g.T.length;h++)if(g.dist?g.dist[h]!==255:ok(g.T[h])||ok(g.Td[h])||ok(g.W?.[h]))hours.push(h);
    const pick=a=>Float32Array.from(hours,h=>a?a[h]:NaN);
    return new Map([...flag({t:hours,T:pick(g.T),Td:pick(g.Td),V:pick(g.V)})].map(([i,f])=>[hours[i],f]));
  }
  /** The day has a report whose temperature is blank beside a 32° dew point, and no temperature that supports a daily value of 32. */
  function unsupported(g,d,v,sign){
    if(!g.T||!g.Td||!(Math.abs(v-ZERO)<.05))return false;
    let blank=false;
    for(let h=d*24;h<d*24+24&&h<g.T.length;h++){
      if(ok(g.T[h])){if(sign*(g.T[h]-ZERO)>=-.5)return false;}
      else if(g.Td[h]===ZERO)blank=true;
    }
    return blank;
  }
  const value=s=>{s=String(s??'').trim();return s===''||s==='M'?NaN:+s;};
  /** Clean one IEM hourly file. Returns {text, changed: [[valid, field, published]]}; text is unchanged when nothing is. */
  function cleanCsv(text){
    const lines=text.split('\n'), at=lines.findIndex(l=>l&&l[0]!=='#'), changed=[];
    if(at<0)return {text,changed};
    const head=lines[at].trim().split(','), iv=head.indexOf('valid'), it=head.indexOf('tmpf'), id=head.indexOf('dwpf'), vis=head.indexOf('vsby');
    if(iv<0||it<0||id<0)return {text,changed};
    const rows=[];
    for(let i=at+1;i<lines.length;i++){
      const f=lines[i].split(','), t=Date.parse(String(f[iv]).replace(' ','T')+'Z')/36e5;
      if(ok(t))rows.push({t,T:value(f[it]),Td:value(f[id]),V:vis<0?NaN:value(f[vis]),i});
    }
    rows.sort((a,b)=>a.t-b.t);
    const col=k=>rows.map(r=>r[k]);
    for(const [k,field] of flag({t:col('t'),T:col('T'),Td:col('Td'),V:col('V')})){
      const i=rows[k].i, f=lines[i].split(','), j=field==='T'?it:id;
      changed.push([f[iv],head[j],f[j]]);f[j]='M';lines[i]=f.join(',');
    }
    return {text:changed.length?lines.join('\n'):text,changed};
  }
  return {flag,flagGrid,unsupported,cleanCsv};
});

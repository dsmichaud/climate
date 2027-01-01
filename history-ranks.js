// Full daily records are independent of the loaded hourly grid and the normal.
(()=>{
  'use strict';
  const DAY=86400000,keys=['hi','lo','p','snow'],finite=Number.isFinite;
  const date=(y,m,d)=>Date.UTC(y,m,d)/DAY;
  const parts=t=>{const x=new Date(t*DAY);return [x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate()]};
  const stamp=(g,d)=>date(g.dayY[d],g.dayM[d],g.dayD[d]);
  // One continuous array per variable. Missing values stay null, including missing snow.
  function pack(book,rows){
    const {selectSources,number}=require('./climate-check.js');
    const chosen=selectSources(book.sources,'auto'),fields={},names={area:book.area,acis:'ACIS '+book.id,ghcn:'NOAA '+book.id,iem:'IEM '+book.id};
    for(const [i,k] of keys.entries()){
      const pick=chosen[k];
      if(!pick)continue;
      const stat=pick.stats[k],base=Date.parse(stat.first)/86400000;
      const data=Array(1+Date.parse(stat.last)/86400000-base).fill(null);
      for(const r of rows[pick.code]){
        if(r[0]<stat.first||r[0]>stat.last)continue;
        const v=number(k,r[i+1]);
        if(!finite(v))continue;
        if(i<2){
          const hi=number('hi',r[1]),lo=number('lo',r[2]);
          if(v< -90||v>140||hi<lo||hi-lo>70)continue;
        }else if(v<0||v>=(k==='p'?30:60))continue;
        // Retain source precision for multi-day means. Daily ties use whole degrees.
        data[Date.parse(r[0])/86400000-base]=i<2?Number(r[i+1]):v;
      }
      fields[k]={base,data,years:stat.years,name:names[pick.code]};
    }
    return {id:book.id,version:1,until:book.until,fields};
  }
  /** The same from a daily record already loaded with the station: Map(date, {tmax, tmin, prcp, snow}), °F and inches. */
  function fromDaily(id,rows,name){
    const columns={hi:'tmax',lo:'tmin',p:'prcp',snow:'snow'},fields={},list=[...rows].sort((a,b)=>a[0]<b[0]?-1:1);
    for(const k of keys){
      const good=list.filter(([,r])=>{
        const v=r[columns[k]];if(!finite(v))return false;
        return k==='p'||k==='snow'?v>=0&&v<(k==='p'?30:60):v>=-90&&v<=140&&!(r.tmax<r.tmin||r.tmax-r.tmin>70);
      });
      if(!good.length)continue;
      const base=Date.parse(good[0][0])/DAY,data=Array(1+Date.parse(good.at(-1)[0])/DAY-base).fill(null);
      for(const [day,r] of good)data[Date.parse(day)/DAY-base]=r[columns[k]];
      fields[k]={base,data,years:new Set(good.map(([day])=>day.slice(0,4))).size,name};
    }
    return Object.keys(fields).length?{id,version:1,fields}:null;
  }
  function aggregate(read,start,end){
    const n=end-start+1,sum={hi:0,lo:0,p:0,snow:0},count={hi:0,lo:0,p:0,snow:0};
    for(let t=start;t<=end;t++){
      const hi=read('hi',t),lo=read('lo',t);
      if(n===1||finite(hi)&&finite(lo)&&hi>=lo){
        if(finite(hi)){sum.hi+=n===1?Math.round(hi):hi;count.hi++}
        if(finite(lo)){sum.lo+=n===1?Math.round(lo):lo;count.lo++}
      }
      for(const k of ['p','snow']){
        const v=read(k,t);
        if(finite(v)){sum[k]+=v;count[k]++}
      }
    }
    const x={};
    for(const k of keys)x[k]=count[k]&&count[k]>=n*.9?sum[k]/(k==='hi'||k==='lo'?count[k]:1):NaN;
    x.mean=(x.hi+x.lo)/2;
    return x;
  }
  // Shift by whole calendar years. Full February always ends on the last
  // day of that February. A rolling window keeps its length.
  function span(start,end,mode,shift){
    const [y,m,d]=parts(start),[z,b,c]=parts(end);
    let last=date(z+shift,b,c);
    if(mode==='day')return parts(last)[1]===b?[last,last]:null;
    if(mode==='rolling'){
      if(parts(last)[1]!==b)last--;
      return [last-(end-start),last];
    }
    if(parts(end+1)[1]!==b||parts(last)[1]!==b)last=date(z+shift,b+1,1)-1;
    return [date(y+shift,m,d),last];
  }
  function rank(sample,value){
    if(!finite(value)||sample.length<2)return null;
    const n=sample.length,below=sample.filter(v=>v<value-1e-7).length,above=sample.filter(v=>v>value+1e-7).length;
    return {n,ties:n-above-below,high:above+1,low:below+1,pct:100*(n-1+below-above)/(2*(n-1))};
  }
  function compute(fields,start,end,mode,current,limit=Infinity){
    const [target]=parts(end),series=Object.values(fields);
    if(!series.length||end<start)return {};
    const first=parts(Math.min(...series.map(f=>f.base)))[0],last=parts(Math.max(...series.map(f=>f.base+f.data.length-1)))[0];
    const read=(k,t)=>{const f=fields[k];return f?.data[t-f.base]};
    const comparisons=new Map([[target,current]]);
    for(let y=first;y<=last;y++){
      if(y===target)continue;
      const bounds=span(start,end,mode,y-target);
      if(bounds&&bounds[1]<=limit)comparisons.set(y,aggregate(read,...bounds));
    }
    const out={};
    for(const k of ['hi','mean','lo','p','snow']){
      const available=[...comparisons].filter(([,x])=>finite(x[k]));
      const score=rank(available.map(([,x])=>x[k]),current[k]);
      if(score){
        const years=available.map(([y])=>y);
        out[k]={...score,first:Math.min(...years),last:Math.max(...years)};
      }
    }
    return out;
  }
  const cache=new Map();
  async function load(id){
    if(cache.has(id))return cache.get(id);
    if(cache.size>=3)cache.delete(cache.keys().next().value);
    const task=(async()=>{
      const r=await fetch('https://dsmichaud.github.io/climate/data/'+encodeURIComponent(id)+'/rank-days.json.gz',{signal:AbortSignal.timeout(12000)});
      if(!r.ok)throw Error();
      const b=await r.arrayBuffer(),blob=new Blob([b]);
      const data=await (new Uint8Array(b)[0]===31?new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))):new Response(blob)).json();
      if(data.id!==id||data.version!==1||!Object.keys(data.fields).length)throw Error();
      return data;
    })().catch(e=>{cache.delete(id);throw e});
    cache.set(id,task);return task;
  }
  const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
  function describe(k,r){
    if(!r)return 'Insufficient coverage';
    const [upper,lower]=k==='snow'?['snowiest','least snowy']:k==='p'?['wettest','driest']:['warmest','coldest'];
    if(r.ties===r.n)return 'All '+r.n+' equal · 50th percentile';
    const p=r.pct>0&&r.pct<1?r.pct.toFixed(1)+'th percentile':ord(Math.round(r.pct))+' percentile';
    return (r.ties>1?'Tied ':'')+ord(Math.min(r.high,r.low))+' '+(r.high<=r.low?upper:lower)+' of '+r.n+' · '+p;
  }
  // Preserve the strongest daily temperature distinction across date, month and archive.
  function distinction(field,day,limit,value,r){
    if(!r||r.n<3||Math.min(r.low,r.high)>1||r.high===r.low)return '';
    const saved=field.data[day-field.base];
    // Today is not in the series yet, so its live reading stands for itself.
    if(day<=limit&&(!finite(saved)||Math.round(saved)!==Math.round(value)))return '';
    const high=r.high===1,month=parts(day)[1];
    let label='date',tie=r.ties>1,monthTie=false,everTie=false,monthBest=true,everBest=true;
    for(let i=0;i<field.data.length&&field.base+i<=limit;i++){
      if(!finite(field.data[i])||field.base+i===day)continue;
      const x=Math.round(field.data[i]),better=high?x>value:x<value;
      if(!better&&x!==value)continue;
      if(better)everBest=false;
      else everTie=true;
      if(parts(field.base+i)[1]===month){
        if(better){monthBest=false;break}
        monthTie=true;
      }
    }
    if(everBest){label='archive-wide';tie=everTie}
    else if(monthBest){label='month';tie=monthTie}
    return (tie?'Tied ':'')+label+' record '+(high?'high':'low');
  }
  const made=new WeakMap();
  function own(id,rows){if(!made.has(rows))made.set(rows,fromDaily(id,rows,'Environment Canada'));return made.get(rows)}
  // The series to compare with: the full daily record where published, else the loaded years.
  async function prepare(R,meta,days,loadedOnly,precip,until){
    const g=R.grid,base=stamp(g,0),start=stamp(g,days[0]),end=stamp(g,days.at(-1));
    const loaded={hi:R.daily.Tmax,lo:R.daily.Tmin,p:precip,snow:g.cli?.snow};
    const read=(k,t)=>loaded[k]?.[t-base];
    const current=aggregate(read,start,end);
    const limit=Date.parse(until)/DAY;
    let book;
    // Canada's whole daily record comes with the station (canada.js).
    if(!loadedOnly)try{book=g.gaugeFile&&g.officialDaily?.size?own(meta.id,g.officialDaily):await load(meta.id)}catch{}
    const fields={};
    for(const k of keys){
      const a=loaded[k];let f=book?.fields[k];
      // Snowfall partly from observers nearby is ranked against the same mix of winters, not the airport's few alone. An
      // area's own long record is kept.
      if(k==='snow'&&g.snowFill&&globalThis.SnowHistory&&!loadedOnly&&!(f&&book.area&&f.name===book.area))f=SnowHistory.series(g.snowFill,t=>f?.data[t-f.base]??read('snow',t),limit)||f;
      if(!a&&!f)continue;
      const years=new Set();
      if(a)for(let i=0;i<a.length;i++)if(finite(a[i])&&base+i<=limit)years.add(g.dayY[i]);
      fields[k]=f&&(f.mixed||f.years>=years.size)?f:{base,data:a,name:'Loaded '+g.y0+'–'+g.y1};
    }
    return {fields,book,read,current,start,end,limit};
  }
  // `partial` is a day still under way: only a record it has already reached is shown. Resolves true when a daily record was broken.
  async function mount(host,R,meta,days,mode,loadedOnly,precip,until,partial=false){
    if(!host||!days.length)return false;
    const note=host.querySelector('[data-rank-note]');
    if(!loadedOnly)note.textContent='Loading full daily history…';
    const {fields,book,current,start,end,limit}=await prepare(R,meta,days,loadedOnly,precip,until);
    if(!host.isConnected)return false;
    let broken=false;
    const groups=new Map(),results=compute(fields,start,end,mode,current,limit);
    for(const el of host.querySelectorAll('[data-rank]')){
      const k=el.dataset.rank,r=results[k];
      if(partial&&!(r&&r.ties<r.n&&(k==='lo'?r.low===1:r.high===1))){el.textContent='so far';continue}
      el.textContent=describe(k,r);
      if(!r)continue;
      if(mode==='day'&&(k==='hi'||k==='lo')){
        const label=distinction(fields[k],end,limit,current[k],r);
        if(label){
          const badge=document.createElement('strong');
          badge.textContent=label;badge.style.cssText='display:block;color:'+(r.high===1?'#a1262c':'#24589c');
          el.append(label.startsWith('Tied')?badge:checkLink(badge));
          broken||=!label.startsWith('Tied');
        }
      }
      if(mode==='day'&&(k==='p'||k==='snow')&&r.n>=3&&r.high===1&&r.ties===1&&current[k]>0){
        el.replaceChildren(checkLink(el.textContent));broken=true;
      }
      const name=k==='mean'?[...new Set([fields.hi?.name,fields.lo?.name])].join(' / '):fields[k].name;
      const label=name+' · '+r.first+'–'+r.last;
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label).push(({hi:'high',mean:'mean',lo:'low',snow:'snow',p:'precipitation'})[k]);
    }
    if(partial&&!groups.size)note.textContent='Ranks appear once the day is over.';
    else note.textContent=(loadedOnly?'Loaded years':book?'Full period of record':'Full history unavailable · using loaded years')+
      (groups.size?' · '+[...groups].map(([label,v])=>v.join(', ')+' — '+label).join(' | '):' · Too few comparable periods');
    return broken;
  }
  // Opens the record check at the foot of a day page.
  function checkLink(content){
    const a=document.createElement('a');
    a.href='#recordCheck';a.dataset.scroll='';a.className='recordLink';a.append(content);
    return a;
  }
  const help='<details class="method"><summary>How to read the ranks</summary><div>Higher percentiles mean warmer or wetter conditions, or more snow. The lowest value is at 0 and the highest at 100. Ties share the midpoint of their positions. Each year counts once, using the displayed observation for the selected year. Comparisons use the same calendar dates, or 30 days ending on the corresponding date. A period needs 90% coverage per measurement. Temperature averages use paired highs and lows. Amounts sum reported days only. The longest series is selected for each measurement by years with data. Area records can include earlier sites. Daily temperatures tie at whole °F. A rank compares the displayed reading, even when the reference file has a different reading that day. Record badges require a matching reading in that series. Change the comparison period in Settings. Normals and graph records have separate controls.</div></details>';
  if(typeof module==='object'&&module.exports)module.exports={pack,fromDaily,prepare,span,rank,aggregate,compute,describe,date,parts};
  else window.HistoryRanks={mount,help,prepare,load,date,parts,span,aggregate,compute};
})();

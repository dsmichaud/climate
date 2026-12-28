// "Unusual right now" across the archive: every station ranked against its own record, and a digest of each finished week.
// The nightly build writes the result. The page runs the same code when that file is missing, so the two agree.
// Ranks come from history-ranks.js and records from unusual.js, as on the station pages.
(()=>{
  'use strict';
  const node=typeof module==='object'&&module.exports;
  const H=node?require('./history-ranks.js'):window.HistoryRanks,U=node?require('./unusual.js'):window.Unusual;
  const {date,parts,span,aggregate,compute}=H,finite=Number.isFinite,STALE=3;
  const iso=t=>new Date(t*864e5).toISOString().slice(0,10);
  const sunday=t=>t-new Date(t*864e5).getUTCDay();
  const reader=fields=>(k,t)=>{const f=fields[k],v=f?.data[t-f.base];return finite(v)?v:NaN};
  const complete=(read,t)=>finite(read('hi',t))&&finite(read('lo',t));

  /** Place of a value from whichever end of the record it is nearer: [rank, direction, years, ties with other years]. */
  const place=x=>x?x.high<=x.low?[x.high,1,x.n,x.ties-1]:[x.low,-1,x.n,x.ties-1]:null;
  /** One stretch at one station against the same dates in every other year. */
  function stretch(fields,read,normal,start,end,mode){
    const cur=aggregate(read,start,end),r=compute(fields,start,end,mode,cur,end),out={end};
    if(finite(cur.mean)&&r.mean?.n>9){
      let sum=0,n=0;for(let t=start;t<=end;t++){const v=normal(t);if(finite(v)){sum+=v;n++}}
      if(n)out.t={v:cur.mean,dep:cur.mean-sum/n,rank:place(r.mean),first:r.mean.first};
    }
    for(const k of ['p','snow'])if(finite(cur[k])&&r[k]?.n>9){
      // Usual amount: the same dates in 1991-2020, or every year when fewer than 20 of those are on file.
      const all=[],base=[],[y]=parts(end);
      for(let q=r[k].first;q<=r[k].last;q++){if(q===y)continue;const b=span(start,end,mode,q-y);if(!b||b[1]>end)continue;const v=aggregate(read,...b)[k];if(finite(v)){all.push(v);if(q>=1991&&q<=2020)base.push(v)}}
      const use=base.length>=20?base:all;
      out[k]={v:cur[k],usual:use.reduce((a,b)=>a+b,0)/use.length,rank:place(r[k]),first:r[k].first};
    }
    return out;
  }
  /** Records set or tied from `start` to `end`, as they stood on `limit`. */
  function records(fields,read,start,end,limit){
    const out=[];
    for(let t=start;t<=end;t++){
      const cur={};for(const k of ['hi','lo','p','snow'])cur[k]=read(k,t);
      const [y,m,d]=parts(t),first=parts(Math.min(...Object.values(fields).map(f=>f.base)))[0];
      // Most days are not the most extreme on their date, so check that before reading the whole record.
      const top=Object.keys(cur).some(k=>{let v=cur[k];if(!finite(v)||(k==='p'||k==='snow')&&!v)return false;
        if(k==='hi'||k==='lo')v=Math.round(v);let up=true,down=k==='hi'||k==='lo';
        for(let q=first;q<=y&&(up||down);q++){const x=date(q,m,d);if(x===t||x>limit||parts(x)[1]!==m)continue;let w=read(k,x);if(!finite(w))continue;if(k==='hi'||k==='lo')w=Math.round(w);if(w>v)up=false;if(w<v)down=false}
        return up||down});
      if(!top)continue;
      const r=U.day(fields,t,cur,limit);if(!r?.lead.scope)continue;
      const of=k=>r.all.filter(x=>x.c.k===k&&x.scope)[0];
      out.push({t,head:r.headline,k:r.lead.c.k,v:r.lead.v,scope:r.lead.scope,years:r.lead.dateYears});
      for(const a of r.also){const x=of(a.k);out.push({t,head:a.title,k:a.k,v:a.v,scope:x.scope,years:x.dateYears})}
    }
    return out;
  }
  function week(fields,read,normal,start,end){
    const out=stretch(fields,read,normal,start,end,'rolling');
    let last=end;if(!complete(read,last))last--;
    if(complete(read,last)){
      const side=t=>complete(read,t)?Math.sign((read('hi',t)+read('lo',t))/2-normal(t)):0,s=side(last);let a=last;
      while(s&&side(a-1)===s)a--;
      if(s&&last-a>=9)out.run={days:last-a+1,sign:s,start:a};
    }
    for(let t=start;t<=end;t++){
      const best=(key,v,sign=1)=>{if(finite(v)&&(!out[key]||sign*(v-out[key].v)>0))out[key]={t,v}};
      if(complete(read,t)){const d=(read('hi',t)+read('lo',t))/2-normal(t);if(finite(d)&&(!out.day||Math.abs(d)>Math.abs(out.day.v)))out.day={t,v:d}}
      best('low',read('lo',t),-1);best('high',read('hi',t));
      if(read('p',t)>0)best('wet',read('p',t));if(read('snow',t)>0)best('white',read('snow',t));
    }
    const got=records(fields,read,start,end,end);if(got.length)out.records=got;
    return out;
  }
  /** The latest day with both a high and a low, within 60 days of `until`. */
  function lastDay(read,until){
    let end=until;
    while(end>until-60&&!complete(read,end))end--;
    return end;
  }
  /** The latest day that at least half of the stations have finished. */
  const typical=ends=>[...ends].sort((a,b)=>b-a)[Math.floor((ends.length-1)/2)];
  /** The dates ranked: 7 days, 30 days and the year. Early in January that is still the year that just ended. */
  function plan(through){
    const [y]=parts(through),jan=date(y,0,1),young=through-jan<29;
    return {d7:{start:through-6,end:through,mode:'rolling'},d30:{start:through-29,end:through,mode:'rolling'},
      year:young?{start:date(y-1,0,1),end:jan-1,mode:'year'}:{start:jan,end:through,mode:'year'}};
  }
  /** Last day of the latest week to write up. A week runs Sunday to Saturday and waits for the Monday after it, when late reports are in. */
  function lastWeek(today,through){
    const end=sunday(today)-1;
    return today-end<2||through<end?end-7:end;
  }
  /** One of those stretches at a station whose own record may stop a day or two sooner. */
  function own({start,end,mode},last){
    const e=Math.min(end,last);
    return [mode==='year'?start:e-(end-start),e,mode];
  }
  /** `books` are the published rank-days files. `info(id)` gives {name}. */
  function build(books,info,{weeks=8}={}){
    const S=books.filter(b=>b?.fields?.hi&&b.fields.lo).map(b=>{
      const read=reader(b.fields),until=Date.parse(b.until)/864e5-1;
      return {id:b.id,fields:b.fields,read,until,end:lastDay(read,until)};
    });
    if(!S.length)return null;
    const through=typical(S.map(s=>s.end));
    const live=S.filter(s=>s.end>=through-STALE),stations={},windows={};
    for(const s of live)Object.assign(s,U.normals(s.fields,s.end));
    for(const b of books)if(b)stations[b.id]={...info(b.id),end:S.find(s=>s.id===b.id)?.end??null};
    for(const [key,w] of Object.entries(plan(through))){
      const rows={},left=[],{start,end}=w;
      for(const s of live){
        const x=stretch(s.fields,s.read,s.normal,...own(w,s.end));
        if(x.t||x.p||x.snow)rows[s.id]=x;
      }
      for(const id in stations)if(!rows[id]?.t)left.push(id);
      windows[key]={start,end,rows,left};
    }
    const list=[];
    let end=lastWeek(Math.max(...S.map(s=>s.until))+1,through);
    for(let i=0;i<weeks;i++,end-=7){
      const rows={};
      for(const s of live){const x=week(s.fields,s.read,s.normal,end-6,end);if(Object.keys(x).length>1)rows[s.id]=x}
      list.push({start:end-6,end,rows});
    }
    return {version:1,built:new Date().toISOString(),through,stations,windows,weeks:list};
  }

  /* ---------- words ---------- */
  const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
  const day=t=>{const [,m,d]=parts(t);return MONTHS[m]+' '+d};
  const brief=t=>{const [,m,d]=parts(t);return MONTHS[m].slice(0,3)+' '+d};
  const WORDS={t:['warmest','coldest'],p:['wettest','driest'],snow:['snowiest','least-snowy']};
  /** "2nd-warmest of 70", or "Warmest of 70". A value many years share, such as no snow, is not a rank. */
  function rankText(k,rank){
    if(!rank)return '–';
    const [r,dir,n,ties]=rank;
    if(ties>4)return `Same as ${ties} other years`;
    const w=WORDS[k][dir>0?0:1],s=r===1?w:ord(r)+'-'+w;
    return (ties?'Tied '+s:s[0].toUpperCase()+s.slice(1))+' of '+n;
  }
  const order={ever:0,month:1,date:2},biggest=(a,b)=>order[a.scope]-order[b.scope]||b.years-a.years||a.t-b.t;
  const high=(rows,f)=>rows.reduce((a,r)=>{const v=f(r[1]);return finite(v)&&(!a||v>a.v)?{id:r[0],x:r[1],v}:a},null);
  const plural=(n,w)=>n+' '+w+(n===1?'':'s');
  /** "46 of 60 stations ran warmer than normal, and 11 had a top-three warm week." `top` counts top-three weeks: [warm, cold]. */
  function mostly(n,up,top,noun){
    const warm=up*2>=n,k=warm?up:n-up,t=top[warm?0:1];
    return `${k===n?n===2?'Both':`All ${n}`:`${k} of ${n}`} ${noun} ran ${warm?'warmer':'colder'} than normal${t?`, and ${t===1?'one':t} had a top-three ${warm?'warm':'cold'} week`:''}.`;
  }
  const topThree=rows=>[1,-1].map(d=>rows.filter(([,x])=>x.t.rank[0]<=3&&x.t.rank[1]===d).length);
  /** The few things worth saying about one week at the chosen stations. */
  function facts(w,ids,fmt){
    const rows=Object.entries(w.rows).filter(([id])=>!ids||ids.includes(id)),out=[],ranked=rows.filter(([,x])=>x.t);
    const add=(label,text,id,path)=>out.push({label,text,id,path});
    const page=t=>{const [y,m,d]=parts(t);return `h/${y}/${m+1}/${d}`},[y,m]=parts(w.end);
    const side=v=>`${fmt.diff(Math.abs(v))} ${v>=0?'above':'below'} normal`;
    let lead='';
    if(ranked.length){
      const up=ranked.filter(([,x])=>x.t.dep>0).length,n=ranked.length;
      lead=n===1?`This week ran ${side(ranked[0][1].t.dep)}.`:mostly(n,up,topThree(ranked),'stations');
      const a=high(ranked,x=>Math.abs(x.t.dep));
      add(a.x.t.dep>0?'Warmest for the time of year':'Coldest for the time of year',`${side(a.x.t.dep)}, ${rankText('t',a.x.t.rank).replace(/^./,c=>c.toLowerCase())} years`,a.id,`h/${y}/${m+1}`);
    }
    const run=high(rows,x=>x.run?.days);
    if(run)add('Longest run',`${run.v} days in a row ${run.x.run.sign>0?'above':'below'} normal`,run.id,'graphs');
    const d=high(rows,x=>x.day&&Math.abs(x.day.v));
    if(d)add('Biggest departure in a day',`${side(d.x.day.v)} on ${day(d.x.day.t)}`,d.id,page(d.x.day.t));
    const wet=high(rows,x=>x.wet?.v);
    if(wet?.v>=.25)add('Wettest day',`${fmt.p(wet.v)} on ${day(wet.x.wet.t)}`,wet.id,page(wet.x.wet.t));
    const white=high(rows,x=>x.white?.v);
    if(white?.v>=1)add('Snowiest day',`${fmt.snow(white.v)} on ${day(white.x.white.t)}`,white.id,page(white.x.white.t));
    const cold=high(rows,x=>x.low&&-x.low.v);
    if(cold)add('Lowest temperature',`${fmt.t(cold.x.low.v)} on ${day(cold.x.low.t)}`,cold.id,page(cold.x.low.t));
    const recs=rows.flatMap(([id,x])=>(x.records||[]).map(r=>({id,...r}))).sort(biggest);
    return {lead,facts:out,records:recs,stations:rows.length};
  }
  const kind=r=>r.k==='p'?'precipitation':r.k==='snow'?'snow':/coldest|lowest/i.test(r.head)?'cold':'warmth';
  const listed=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'';
  /** One week across the U.S. cities, kept to what the page and the feed show. `rows` are week() results by city. */
  function gather(rows,start,end,years){
    const all=Object.entries(rows),ranked=all.filter(([,x])=>x.t?.rank[2]>=years);
    const runs=ranked.filter(([,x])=>x.run).map(([id,x])=>({id,...x.run})).sort((a,b)=>b.days-a.days||(a.id<b.id?-1:1));
    const records=all.flatMap(([id,x])=>(x.records||[]).filter(r=>r.years>=years).map(r=>({id,...r}))).sort(biggest);
    // Only the cities that lead one of the facts are needed to say them.
    const keep=new Set(facts({end,rows:Object.fromEntries(ranked)},null,US).facts.map(f=>f.id)),lead={};
    for(const [id,x] of ranked)if(keep.has(id)){const {records,p,snow,...rest}=x;lead[id]=rest}
    return {start,end,cities:ranked.length,up:ranked.filter(([,x])=>x.t.dep>0).length,top:topThree(ranked),rows:lead,runs:runs.slice(0,5),records};
  }
  /** The words for such a week. */
  function nation(w,fmt){
    const n=w.records.length,kinds=['warmth','cold','precipitation','snow'].map(k=>[w.records.filter(r=>kind(r)===k).length,k]).filter(x=>x[0]);
    const big=['ever','month'].map(s=>w.records.filter(r=>r.scope===s).length);
    return {lead:w.cities?mostly(w.cities,w.up,w.top,'cities'):'',facts:facts(w,null,fmt).facts.filter(f=>f.label!=='Longest run'),
      runs:w.runs.map(r=>({...r,text:`${r.days} days ${r.sign>0?'above':'below'} normal, since ${day(r.start)}`})),records:w.records,
      count:n?`${plural(n,'record')} set or tied`:'No records set',
      split:n?`${listed(kinds.map(([c,k])=>c+' for '+k))}. ${big[0]||big[1]?listed([big[0]&&big[0]+' for any time of year',big[1]&&big[1]+' for the month',n>big[0]+big[1]&&'the rest for the date'].filter(Boolean)):'All for the date'}.`:''};
  }
  const US={t:v=>Math.round(v)+'°F',diff:v=>v.toFixed(1)+'°F',p:v=>v.toFixed(2)+' in',snow:v=>(+v.toFixed(1))+' in'};
  const value=(r,fmt)=>r.k==='p'?fmt.p(r.v):r.k==='snow'?fmt.snow(r.v):fmt.t(r.v);
  /** RSS: one entry for each finished week, in °F and inches. `cities` is country/weeks.json, where there is one. */
  function feed(data,site,cities){
    const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const name=id=>data.stations[id].name,year=t=>parts(t)[0];
    const across=(week,link)=>{
      const w=cities?.weeks.find(c=>c.start===week.start);if(!w?.cities)return '';
      const f=nation(w,US),at=id=>`<a href="${x(site+'country/?show=7&city='+id)}">${x(cities.names[id])}</a>`;
      return `<h3>Across U.S. cities</h3><p>${x(f.lead)}</p><ul>${f.facts.map(q=>`<li><b>${x(q.label)}:</b> ${at(q.id)}, ${x(q.text)}</li>`).join('')}</ul>`+
        (f.runs.length?`<p><b>Longest runs</b></p><ul>${f.runs.map(r=>`<li>${at(r.id)}: ${x(r.text)}</li>`).join('')}</ul>`:'')+
        `<p><b>${x(f.count)}</b>${f.split?'<br>'+x(f.split):''}</p>`+(f.records.length?`<ul>${f.records.slice(0,10).map(r=>`<li>${at(r.id)}, ${brief(r.t)}: ${x(r.head)}, ${value(r,US)}</li>`).join('')}</ul>${f.records.length>10?`<p><a href="${x(link)}#cities">See all ${f.records.length}</a></p>`:''}`:'');
    };
    const items=data.weeks.map(w=>{
      const f=facts(w,null,US),link=site+'digest/?week='+iso(w.start),at=(id,path)=>`${site}#/${id}/1900-${year(w.end)}/${path}`;
      const html=`<p>${x(f.lead)}</p><ul>${f.facts.map(q=>`<li><b>${x(q.label)}:</b> <a href="${x(at(q.id,q.path))}">${x(name(q.id))}</a>, ${x(q.text)}</li>`).join('')}</ul>`+
        (f.records.length?`<p><b>${plural(f.records.length,'record')} set or tied</b></p><ul>${f.records.slice(0,10).map(r=>{const [y,m,d]=parts(r.t);return `<li><a href="${x(at(r.id,`h/${y}/${m+1}/${d}`))}">${x(name(r.id))}, ${brief(r.t)}</a>: ${x(r.head)}, ${value(r,US)}</li>`}).join('')}</ul>${f.records.length>10?`<p><a href="${x(link)}">See all ${f.records.length}</a></p>`:''}`:'<p>No records.</p>')+across(w,link);
      return `<item><title>${x(`Week of ${day(w.start)}, ${year(w.start)}: ${plural(f.records.length,'record')}`)}</title><link>${x(link)}</link><guid isPermaLink="true">${x(link)}</guid><pubDate>${new Date((w.end+2)*864e5+43200000).toUTCString()}</pubDate><description>${x(html)}</description></item>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Station Climate: the week at the stations</title><link>${site}digest/</link><atom:link href="${site}data/digest.xml" rel="self" type="application/rss+xml"/><description>Records, runs and unusual weather at the archived stations and across U.S. cities, once a week.</description><language>en-us</language><lastBuildDate>${new Date(data.built).toUTCString()}</lastBuildDate>\n${items.join('\n')}\n</channel></rss>\n`;
  }
  const api={build,week,gather,nation,lastWeek,facts,feed,rankText,value,day,brief,iso,parts,stretch,lastDay,typical,plan,own,STALE};
  if(node)module.exports=api;else window.Digest=api;
})();

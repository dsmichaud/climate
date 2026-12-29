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
      if(s&&last>a)out.run={days:last-a+1,sign:s,start:a};
    }
    for(let t=start;t<=end;t++){
      const best=(key,v,sign=1)=>{if(finite(v)&&(!out[key]||sign*(v-out[key].v)>0))out[key]={t,v}};
      if(complete(read,t)){const d=(read('hi',t)+read('lo',t))/2-normal(t);if(d>0)best('up',d);if(d<0)best('down',d,-1)}
      best('low',read('lo',t),-1);best('high',read('hi',t));
      // Rain and snow on the days on file. A week with a day missing has no total to rank, but at least this much fell.
      if(read('p',t)>0){best('wet',read('p',t));out.rain=(out.rain||0)+read('p',t)}if(read('snow',t)>0){best('white',read('snow',t));out.fall=(out.fall||0)+read('snow',t)}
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
  const plural=(n,w)=>n+' '+w+(n===1?'':'s');
  /** "46 of 60 stations ran warmer than normal, and 11 had a top-three warm week." `top` counts top-three weeks: [warm, cold]. */
  function mostly(n,up,top,noun){
    const warm=up*2>=n,k=warm?up:n-up,t=top[warm?0:1];
    return `${k===n?n===2?'Both':`All ${n}`:`${k} of ${n}`} ${noun} ran ${warm?'warmer':'colder'} than normal${t?`, and ${t===1?'one':t} had a top-three ${warm?'warm':'cold'} week`:''}.`;
  }
  const topThree=rows=>[1,-1].map(d=>rows.filter(([,x])=>x.t.rank[0]<=3&&x.t.rank[1]===d).length);
  // What leads a week: how to read it from one station's week, and which end counts.
  const LEADS={warm:[x=>x.t?.dep>0&&{v:x.t.dep,rank:x.t.rank}],cool:[x=>x.t?.dep<0&&{v:x.t.dep,rank:x.t.rank},-1],
    runUp:[x=>x.run?.sign>0&&{v:x.run.days,t:x.run.start}],runDown:[x=>x.run?.sign<0&&{v:x.run.days,t:x.run.start}],
    up:[x=>x.up],down:[x=>x.down,-1],high:[x=>x.high],low:[x=>x.low,-1],
    wet:[x=>x.rain>0&&{v:x.rain,rank:x.p?.rank}],rain:[x=>x.wet],snowy:[x=>x.fall>0&&{v:x.fall,rank:x.snow?.rank}],white:[x=>x.white]};
  const ahead=(k,a,b)=>!b||!!a&&(LEADS[k][1]||1)*(a.v-b.v)>=0?a:b;
  /** One week at any set of stations, kept to what the page and the feed show. `rows` are week() results by station.
   *  Leads and records need `years` comparable years, where that is given. */
  function gather(rows,start,end,years=0){
    const all=Object.entries(rows),use=all.filter(([,x])=>!years||x.t?.rank[2]>=years),ranked=use.filter(([,x])=>x.t),leads={};
    for(const k in LEADS)for(const [id,x] of use){const v=LEADS[k][0](x);if(v)leads[k]=ahead(k,leads[k],{id,...v})}
    const records=all.flatMap(([id,x])=>(x.records||[]).filter(r=>r.years>=years).map(r=>({id,...r}))).sort(biggest);
    return {start,end,ranked:ranked.length,up:ranked.filter(([,x])=>x.t.dep>0).length,top:topThree(ranked),leads,records};
  }
  /** Two sets of stations as one. No station may be in both. */
  function join(a,b){
    const leads={};
    for(const k in LEADS){const x=ahead(k,a.leads[k],b.leads[k]);if(x)leads[k]=x}
    return {start:a.start,end:a.end,ranked:a.ranked+b.ranked,up:a.up+b.up,top:a.top.map((n,i)=>n+b.top[i]),leads,records:[...a.records,...b.records].sort(biggest)};
  }
  /** The archived stations and the U.S. cities as one list, each place once. `cities` is country/weeks.json, whose `pages`
   *  names the archived station that stands for the same place as a city. `ids` keeps to those archived stations alone. */
  function whole(data,i,cities,ids){
    const w=data.weeks[i],both=!ids&&cities?.version===2&&cities.weeks.find(c=>c.start===w.start);
    const twice=both?Object.values(cities.pages):[],rows=Object.entries(w.rows).filter(([id])=>ids?ids.includes(id):!twice.includes(id));
    const own=gather(Object.fromEntries(rows),w.start,w.end);
    return both?join(both,own):own;
  }
  const signed=(v,f)=>(v<0?'−':'+')+f(Math.abs(v));
  /** The words for a week's leads, in warm and cold pairs and then rain and snow. */
  function facts(w,fmt){
    const [y,m]=parts(w.end),page=t=>{const [y,m,d]=parts(t);return `h/${y}/${m+1}/${d}`};
    const LABELS=[['warm','Warmest for the time of year'],['cool','Coldest for the time of year'],['runUp','Longest run above normal'],['runDown','Longest run below normal'],
      ['up','Day furthest above normal'],['down','Day furthest below normal'],['high','Highest temperature'],['low','Lowest temperature'],['wet','Wettest week'],['rain','Wettest day'],['snowy','Snowiest week'],['white','Snowiest day']];
    return LABELS.filter(([k])=>w.leads[k]).map(([k,label])=>{
      const x=w.leads[k],run=/^run/.test(k),mean=k==='warm'||k==='cool'||k==='wet'||k==='snowy';
      return {k,label,id:x.id,rank:x.rank,path:run?'graphs':mean?`h/${y}/${m+1}`:page(x.t),note:run?'since '+brief(x.t):mean?'':brief(x.t),
        text:run?plural(x.v,'day'):k==='wet'||k==='rain'?fmt.p(x.v):k==='white'||k==='snowy'?fmt.snow(x.v):k==='high'||k==='low'?fmt.t(x.v):signed(x.v,fmt.diff)};
    });
  }
  const summary=w=>w.ranked>1?mostly(w.ranked,w.up,w.top,'stations'):'';
  const kind=r=>r.k==='p'?'precip':r.k==='snow'?'snow':/coldest|lowest/i.test(r.head)?'cold':'warm';
  const US={t:v=>Math.round(v)+'°F',diff:v=>v.toFixed(1)+'°F',p:v=>v.toFixed(2)+' in',snow:v=>(+v.toFixed(1))+' in'};
  const value=(r,fmt)=>r.k==='p'?fmt.p(r.v):r.k==='snow'?fmt.snow(r.v):fmt.t(r.v);
  /** "2/125" for one of the five most extreme at the end it is on, else ''. */
  const place5=(rank,dir)=>rank&&rank[0]<=5&&rank[1]===dir&&rank[3]<=4?rank[0]+'/'+rank[2]:'';
  /** RSS: one entry for each finished week, in °F and inches. `cities` is country/weeks.json, where there is one. */
  function feed(data,site,cities){
    const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),year=t=>parts(t)[0];
    const items=data.weeks.map((_,i)=>{
      const w=whole(data,i,cities),link=site+'digest/?week='+iso(w.start),n=w.records.length;
      const at=(id,path)=>{const own=data.stations[id]?id:cities.pages[id];return `<a href="${x(own?`${site}#/${own}/1900-${year(w.end)}/${path}`:site+'city/?city='+id)}">${x(data.stations[id]?.name||cities.names[id])}</a>`};
      const html=`<p>${x(summary(w))}</p><ul>${facts(w,US).map(q=>`<li><b>${x(q.label)}:</b> ${at(q.id,q.path)}, ${x(q.text)}${q.note?(q.k[0]==='r'&&q.k!=='rain'?' ':' on ')+x(q.note):''}</li>`).join('')}</ul>`+
        (n?`<p><b>${plural(n,'record')} set or tied</b></p><ul>${w.records.slice(0,10).map(r=>{const [y,m,d]=parts(r.t);return `<li>${at(r.id,`h/${y}/${m+1}/${d}`)}, ${brief(r.t)}: ${x(r.head)}, ${value(r,US)}</li>`}).join('')}</ul>${n>10?`<p><a href="${x(link)}#records">See all ${n}</a></p>`:''}`:'<p>No records.</p>');
      return `<item><title>${x(`Week of ${day(w.start)}, ${year(w.start)}: ${plural(n,'record')}`)}</title><link>${x(link)}</link><guid isPermaLink="true">${x(link)}</guid><pubDate>${new Date((w.end+2)*864e5+43200000).toUTCString()}</pubDate><description>${x(html)}</description></item>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Station Climate: the week at the stations</title><link>${site}digest/</link><atom:link href="${site}data/digest.xml" rel="self" type="application/rss+xml"/><description>Records, runs and unusual weather at the archived stations and across U.S. cities, once a week.</description><language>en-us</language><lastBuildDate>${new Date(data.built).toUTCString()}</lastBuildDate>\n${items.join('\n')}\n</channel></rss>\n`;
  }
  const api={build,week,gather,join,whole,summary,kind,signed,place5,lastWeek,facts,feed,rankText,value,day,brief,iso,parts,stretch,lastDay,typical,plan,own,STALE};
  if(node)module.exports=api;else window.Digest=api;
})();

'use strict';
(async()=>{
 const $=id=>document.getElementById(id),D=Digest,{date,parts}=HistoryRanks,q=new URLSearchParams(location.search),finite=Number.isFinite;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const stored=k=>{try{return localStorage.getItem(k)}catch{return null}};
 // Same units as the rest of the site.
 const metric=/^si/.test(stored('stationClimate.units')||''),deg=metric?'°C':'°F',conv=v=>metric?(v-32)/1.8:v,neg=s=>/^-0(\.0+)?$/.test(s)?s.slice(1):s.replace('-','−');
 const num={hi:v=>neg(conv(v).toFixed(metric?1:0)),mean:v=>neg(conv(v).toFixed(1)),p:v=>metric?String(Math.round(v*25.4)):v.toFixed(2),snow:v=>metric?(v*2.54).toFixed(1):v.toFixed(1)};num.lo=num.hi;
 const unit={hi:deg,lo:deg,mean:deg,p:metric?' mm':' in',snow:metric?' cm':' in'},say=(k,v)=>num[k](v)+unit[k],diff=v=>`${(metric?v/1.8:v).toFixed(1)}${deg}`;
 const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'],LONG=[31,29,31,30,31,30,31,31,30,31,30,31];
 const full=t=>{const [y,m,d]=parts(t);return `${MONTHS[m].slice(0,3)} ${d}, ${y}`},slot=(m,d)=>date(2000,m,d)-date(2000,0,1);
 const json=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
 const ranks=json('../data/country/ranks.json').then(x=>x.version===1?x:null).catch(()=>null),list=json('../country/map.json').then(x=>x.cities).catch(()=>[]);
 // The city asked for, else the one with the visitor's own station, else Boston.
 let sid=q.get('city')||'';
 if(!sid){const r=await ranks,mine=(()=>{try{const x=JSON.parse(stored('sc-recent')||'[]')[0];return typeof x==='string'?x:x?.id}catch{}})();sid=Object.keys(r?.pages||{}).find(k=>r.pages[k]===mine)||'BOSthr'}
 list.then(cities=>{
  const all=cities.map(c=>({sid:c[0],name:c[1]+', '+c[2]})).sort((a,b)=>a.name<b.name?-1:1),go=c=>{if(c&&c.sid!==sid)location.search='?city='+c.sid};
  $('names').innerHTML=all.map(c=>`<option value="${esc(c.name)}">`).join('');
  const find=exact=>{const s=$('find').value.trim().toLowerCase();if(s)go(all.find(c=>c.name.toLowerCase()===s)||!exact&&(all.find(c=>c.name.toLowerCase().startsWith(s))||all.find(c=>c.name.toLowerCase().includes(s))))};
  $('find').oninput=()=>find(true);$('find').onchange=()=>find(false);$('find').onkeydown=e=>{if(e.key==='Enter')find(false)};
 });
 let C;
 try{if(!/^[A-Za-z0-9]{3,11}$/.test(sid))throw Error();C=await json(`../data/city/${sid}.json`);if(C.version!==1)throw Error()}
 catch{$('wait').textContent='This city’s record did not load. Find another city, or reload the page to try again.';return}
 const doubtful=new Set((C.doubt||[]).map(([k,t])=>k+t)),odd='<small class="doubt">Doubtful: far from every nearby city</small>';
 document.title=C.name+' records · Station Climate';$('name').textContent=C.name;$('map').href='../country/?city='+sid;

 function standing(r){
  const row=r?.rows[sid],page=r?.pages[sid],late=(r?.through??C.through)-C.through>3;
  $('sub').innerHTML=`Official daily record since ${Math.min(...Object.values(C.since))}, through ${full(C.through)}.${late?' No newer reports have come in.':''}${page?` <a href="../#/${page}/1900-${new Date().getFullYear()}/graphs">Open the station pages</a>`:''}`;
  if(!row){$('ranks').hidden=true;return}
  const yr=parts(r.windows.year.end),cols=[['d7','7 days'],['d30','30 days'],['year',yr[1]===11&&yr[2]===31?yr[0]:yr[0]+' so far']];
  $('standing').innerHTML=`<table><thead><tr><th></th>${cols.map(c=>`<th scope="col">${c[1]}</th>`).join('')}</tr></thead><tbody>${[['t','Average'],['p','Rain and melted snow'],['snow','Snow']].map(([k,label])=>`<tr><th scope="row">${label}</th>${cols.map(([w])=>{
   const x=row[w]?.[k];if(!x)return '<td>–<small>Not ranked</small></td>';
   return `<td><b>${k==='t'?say('mean',x.v):say(k,x.v)}</b><small>${k==='t'?`${diff(Math.abs(x.dep))} ${x.dep>=0?'above':'below'} normal`:`usually ${say(k,x.usual)}`}</small><small>${esc(D.rankText(k,x.rank))}</small></td>`}).join('')}</tr>`).join('')}</tbody></table>`;
 }

 // The past twelve months against the record and normal ranges. The chosen day also sets the table below it.
 const R=C.recent,N=C.normals?.days,n=R.hi.length,at=t=>slot(...parts(t).slice(1)),rec=(j,i)=>C.dates[j][0][i];
 let pick=C.through;
 const broke=(j,k,i)=>{const t=R.from+i,s=at(t);return finite(R[k][i])&&R[k][i]===rec(j,s)&&C.dates[j][1][s]===parts(t)[0]};
 function words(){
  const count=(j,k)=>R[k].filter((_,i)=>broke(j,k,i)).length,a=count(0,'hi'),b=count(2,'lo'),s=(x,w)=>`${x||'no'} record ${w}${x===1?'':'s'}`;
  $('broke').textContent=a||b?`${C.name.split(',')[0]} set or tied ${s(a,'high')} and ${s(b,'low')} for the date.`:'No record highs or lows for the date were set or tied.';
  $('key').innerHTML=[['Record range','#e4e8ed'],...(N?[['Normal range','#b3bfcc']]:[]),['Each day’s low to high','#0b57d0']].map(([t,c])=>`<span><i style="--c:${c}"></i>${t}</span>`).join('')+(a?'<span><i class="dot" style="--c:#b3261e"></i>Record high</span>':'')+(b?'<span><i class="dot" style="--c:#6b2fa0"></i>Record low</span>':'');
 }
 function chart(){
  const w=Math.max(280,$('chart').clientWidth),h=w<520?240:300,l=34,t=10,b=22,step=(w-l)/n,X=i=>l+i*step;
  const known=[...C.dates[0][0],...C.dates[2][0]].filter(finite).map(conv),gap=metric?10:20,lo=Math.floor((Math.min(...known)-1)/gap)*gap,top=Math.max(...known)+2,Y=v=>t+(1-(conv(v)-lo)/(top-lo))*(h-t-b);
  const band=(hi,lw,fill)=>{let up='',dn='';for(let i=0;i<n;i++){const s=at(R.from+i),a=hi(s),z=lw(s);if(!finite(a)||!finite(z))continue;up+=`${up?'L':'M'}${X(i).toFixed(1)} ${Y(a).toFixed(1)}H${X(i+1).toFixed(1)}`;dn=`L${X(i+1).toFixed(1)} ${Y(z).toFixed(1)}H${X(i).toFixed(1)}`+dn}return `<path d="${up}${dn}Z" fill="${fill}"/>`};
  let o=band(s=>rec(0,s),s=>rec(2,s),'#e4e8ed')+(N?band(s=>N[0][s],s=>N[1][s],'#b3bfcc'):''),bars='',dots='';
  for(let v=lo;v<=top;v+=gap){const y=t+(1-(v-lo)/(top-lo))*(h-t-b);o+=`<line x1="${l}" x2="${w}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-opacity=".08"/><text x="${l-6}" y="${y+4}" text-anchor="end">${neg(String(v))}°</text>`}
  for(let i=0;i<n;i++){
   const a=R.hi[i],z=R.lo[i],x=(X(i)+step/2).toFixed(1),[,m,d]=parts(R.from+i);
   if(finite(a)&&finite(z))bars+=`M${x} ${(Y(a)-.5).toFixed(1)}V${(Y(z)+.5).toFixed(1)}`;
   if(broke(0,'hi',i))dots+=`<circle cx="${x}" cy="${(Y(a)-3).toFixed(1)}" r="3.5" fill="#b3261e" stroke="#fff"/>`;
   if(broke(2,'lo',i))dots+=`<circle cx="${x}" cy="${(Y(z)+3).toFixed(1)}" r="3.5" fill="#6b2fa0" stroke="#fff"/>`;
   if(d===15&&(w>=520||m%2===0))o+=`<text x="${x}" y="${h-5}" text-anchor="middle">${MONTHS[m].slice(0,3)}</text>`;
  }
  $('chart').innerHTML=`<svg viewBox="0 0 ${w} ${h}" height="${h}" tabindex="0" role="img" aria-label="Daily lows and highs over the past twelve months, against the record and normal ranges. Arrow keys step through the days, and the chosen day is described below.">${o}<path d="${bars}" stroke="#0b57d0" stroke-width="${Math.max(.8,step*.72).toFixed(2)}" fill="none"/>${dots}<g></g></svg>`;
  const svg=$('chart').firstChild;
  svg._mark=()=>{const i=pick-R.from,x=(X(i)+step/2).toFixed(1);svg.querySelector('g').innerHTML=i>=0&&i<n?`<line x1="${x}" x2="${x}" y1="${t}" y2="${h-b}" stroke="var(--ink)" stroke-width="1.5"/>`:''};
  const from=e=>{const r=svg.getBoundingClientRect(),i=Math.floor(((e.clientX-r.left)/r.width*w-l)/step);choose(R.from+Math.min(n-1,Math.max(0,i)))};
  svg.onpointerdown=from;svg.onpointermove=e=>{if(e.pointerType==='touch'||e.buttons)from(e)};
  svg.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();choose(Math.min(C.through,Math.max(R.from,pick+d)))}};
  svg._mark();
 }
 const LABEL=[['hi','Record high'],['hi','Coldest high'],['lo','Record low'],['lo','Warmest low'],['p','Wettest'],['snow','Snowiest']];
 function choose(t){
  pick=t;const [,m,d]=parts(t),s=slot(m,d),i=t-R.from,own=i>=0&&i<n;
  $('m').value=m;$('d').innerHTML=Array.from({length:LONG[m]},(_,i)=>`<option>${i+1}</option>`).join('');$('d').value=d;
  $('day').textContent=own?full(t):`${MONTHS[m]} ${d}`;
  const seen=own?[['hi','high'],['lo','low']].filter(([k])=>finite(R[k][i])).map(([k,w])=>`${w} ${say(k,R[k][i])}`):[];
  if(own&&R.p?.[i]>0)seen.push(say('p',R.p[i])+' of precipitation');if(own&&R.snow?.[i]>0)seen.push(say('snow',R.snow[i])+' of snow');
  const words=[own?seen.length?`Measured: ${seen.join(', ')}.`:'Nothing on file for this day yet.':'',N&&finite(N[0][s])&&finite(N[1][s])?`Normal: high ${say('hi',N[0][s])}, low ${say('lo',N[1][s])}.`:''];
  $('seen').textContent=words.filter(Boolean).join(' ');
  const cell=j=>{const v=rec(j,s),y=C.dates[j][1][s],k=LABEL[j][0];return `<td>${LABEL[j][1]}<b>${finite(v)?say(k,v):'–'}</b><small>${finite(v)?y:C.since[k]?'None on file':'Not measured'}</small>${finite(v)&&doubtful.has(k+date(y,m,d))?odd:''}</td>`};
  $('date').innerHTML=`<tbody><tr>${[0,1,4].map(cell).join('')}</tr><tr>${[2,3,5].map(cell).join('')}</tr></tbody>`;
  $('chart').firstChild?._mark?.();
 }

 function normals(){
  const M=C.normals?.months;if(!M||!finite(M[0][0])){$('normals').hidden=true;return}
  const keys=['hi','lo','p','snow'],fmt=(k,v)=>finite(v)?k==='hi'||k==='lo'?num.mean(v):num[k](v):'–',mean=a=>a.every(finite)?a.reduce((x,v,i)=>x+v*[31,28.25,31,30,31,30,31,31,30,31,30,31][i],0)/365.25:NaN,sum=a=>a.every(finite)?a.reduce((x,v)=>x+v,0):NaN;
  const on=keys.map((_,i)=>M[i].some(finite)),row=(name,v,c='')=>`<tr${c}><th scope="row">${name}</th>${keys.map((k,i)=>on[i]?`<td>${fmt(k,v[i])}</td>`:'').join('')}</tr>`;
  const head=[`High, ${deg}`,`Low, ${deg}`,`Precip.,${unit.p}`,`Snow,${unit.snow}`];
  $('months').innerHTML=`<thead><tr><th></th>${head.map((x,i)=>on[i]?`<th scope="col">${x}</th>`:'').join('')}</tr></thead><tbody>${MONTHS.map((m,i)=>row(innerWidth<420?m.slice(0,3):m,M.map(c=>c[i]))).join('')}${row('Year',[mean(M[0]),mean(M[1]),sum(M[2]),sum(M[3])],' class="all"')}</tbody>`;
  $('basis').textContent='NOAA’s official normals, 1991–2020.'+(on[3]?'':' It has none for snowfall here.');
 }

 // Depth of snow on the ground. A city where it never reached an inch has no section.
 function ground(){
  const G=C.ground,top=G?.best[12];if(!(top?.[0]>=1)){$('ground').hidden=true;return}
  const inch=v=>metric?`${Math.round(v*2.54)} cm`:`${v} in`,d=v=>metric?(v*2.54).toFixed(v*2.54<10?1:0):v.toFixed(1),name=C.name.split(',')[0],wy=y=>`${y-1}–${String(y).slice(2)}`;
  const record=`The deepest on record was <b>${say('snow',top[0]).replace('.0','')}</b> on ${full(top[1])}.`;
  if(!G.months){$('deep').innerHTML=record;$('depths').hidden=true;$('winters').textContent=`Averages need ten winters measured through. ${name} has ${G.winters||'none'} since ${G.since}.`;return}
  const days=v=>v>=1?Math.round(v):v>0?'under 1':0,months=[9,10,11,0,1,2,3,4].filter(m=>G.months[m]>=.05||G.best[m]?.[0]>=1);
  $('deep').innerHTML=`A winter has <b>${days(G.over[0])} ${days(G.over[0])===1?'day':'days'}</b> with ${inch(1)} or more on the ground, ${days(G.over[1])} with ${inch(6)} and ${days(G.over[2])} with ${inch(12)}. ${record}`;
  $('depths').innerHTML=`<thead><tr><th></th><th scope="col">Average depth,${unit.snow}</th><th scope="col">Deepest,${unit.snow}</th><th scope="col">When</th></tr></thead><tbody>${months.map(m=>{const b=G.best[m];return `<tr><th scope="row">${innerWidth<420?MONTHS[m].slice(0,3):MONTHS[m]}</th><td>${d(G.months[m])}</td><td>${b?num.snow(b[0]).replace(/\.0$/,''):'–'}</td><td>${b?full(b[1]):'–'}</td></tr>`}).join('')}</tbody>`;
  $('winters').textContent=`Averages of ${G.winters} winters, ${wy(G.from)} to ${wy(G.to)}.${G.through<C.through-400?` Depth has not been measured here since ${full(G.through)}.`:''}`;
 }

 function best(){
  const m=+$('when').value,whole=m===12,noun=whole?'year':'month',rows=[];
  const add=(label,k,b,when,mark)=>{
   if(!b){rows.push(`<tr><th scope="row">${label}</th><td>–</td><td>${C.since[k==='mean'?'hi':k]?'None on file':'Not measured'}</td></tr>`);return}
   const [v,t,more,prior,next]=b,sayNext=next?`Next: ${say(k,next[0])}, ${when(next[1])}`:'';
   rows.push(`<tr><th scope="row">${label}</th><td><b>${say(k,v)}</b></td><td>${when(t)}<small>${more?`Also ${more>1?`${more} other times, most recently `:''}${when(prior)}`:sayNext}</small>${mark&&doubtful.has(k+t)?odd:''}</td></tr>`);
  };
  const day=C.days[m],span=C.spans[m];
  [['Highest temperature','hi'],['Coldest high','hi'],['Lowest temperature','lo'],['Warmest low','lo'],['Wettest day','p'],['Snowiest day','snow']].forEach(([label,k],i)=>add(label,k,day[i],full,true));
  [['Warmest','mean'],['Coldest','mean'],['Wettest','p'],['Driest','p'],['Snowiest','snow']].forEach(([label,k],i)=>add(`${label} ${i===4&&whole?'winter':noun}`,k,span[i],i===4&&whole?y=>`${y-1}–${String(y).slice(2)}`:String));
  $('best').innerHTML=`<thead><tr><th></th><th scope="col">Record</th><th scope="col">When</th></tr></thead><tbody>${rows.join('')}</tbody>`;
 }

 $('wait').hidden=true;for(const id of ['ranks','year','normals','ground','records','how'])$(id).hidden=false;
 $('m').innerHTML=MONTHS.map((x,i)=>`<option value="${i}">${innerWidth<420?x.slice(0,3):x}</option>`).join('');
 $('when').innerHTML='<option value="12">All year</option>'+MONTHS.map((x,i)=>`<option value="${i}">${x}</option>`).join('');$('when').onchange=best;
 // A date picked by name is shown within the chart when it can be.
 const named=()=>{const m=+$('m').value,d=Math.min(+$('d').value,LONG[m]),[y]=parts(C.through);const t=[y,y-1].map(y=>date(y,m,d)).find(t=>t<=C.through&&t>=R.from&&parts(t)[1]===m);choose(t??date(2000,m,d))};
 $('m').onchange=$('d').onchange=named;
 words();chart();choose(C.through);normals();ground();best();standing(await ranks);
 let wide=$('chart').clientWidth;new ResizeObserver(()=>{const w=$('chart').clientWidth;if(w!==wide){wide=w;chart()}}).observe($('chart'));
})();

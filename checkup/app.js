'use strict';
(async()=>{
 const $=id=>document.getElementById(id),N=StationNotes,finite=Number.isFinite;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 // Same units as the rest of the site.
 const metric=(()=>{try{return /^si/.test(localStorage.getItem('stationClimate.units')||'')}catch{return false}})(),unit=metric?'°C':'°F',conv=v=>metric?v/1.8:v;
 const amount=v=>N.amount(v,metric),signed=v=>{const t=Math.abs(conv(v)).toFixed(1);return (t==='0.0'?'':v>0?'+':'−')+t};
 const NAME={hi:'Highs',lo:'Lows'},SHORT=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 let D;try{const r=await fetch('../data/checkup/stations.json',{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error();D=await r.json();if(D.version!==1)throw Error()}
 catch{$('wait').textContent='The check-up did not load. Reload the page to try again.';return}
 const ids=Object.keys(D.stations),name=id=>globalThis.CityNames?.[id]||D.stations[id].name||id;
 ids.sort((a,b)=>name(a).localeCompare(name(b)));
 const flagged=id=>['hi','lo'].filter(k=>D.stations[id][k].flag||D.stations[id][k].recent),judged=id=>['hi','lo'].filter(k=>D.stations[id][k].judged);
 const day=d=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'});
 const asked=(new URLSearchParams(location.search).get('station')||'').toUpperCase();
 let id=ids.includes(asked)?asked:ids.includes('KPSM')?'KPSM':ids[0];
 $('station').innerHTML=ids.map(x=>`<option value="${x}">${esc(name(x))}</option>`).join('');

 function heading(s){
  const f=['hi','lo'].filter(k=>s[k].flag);
  if(f.length===2&&s.hi.flag.size*s.lo.flag.size<0)return `${name(id)}’s highs are running ${s.hi.flag.size>0?'warm':'cool'} and its lows ${s.lo.flag.size>0?'warm':'cool'}`;
  if(f.length===2)return `${name(id)} is running ${s.hi.flag.size>0?'warm':'cool'}`;
  if(f.length)return `${name(id)}’s ${f[0]==='hi'?'highs':'lows'} are running ${s[f[0]].flag.size>0?'warm':'cool'}`;
  if(flagged(id).length)return `${name(id)} has been well off its neighbors for two weeks`;
  if(!judged(id).length)return `${name(id)} can’t be checked right now`;
  return `${name(id)} is in step with its neighbors`;
 }
 function words(s){
  const f=flagged(id),note={hi:s.hi.flag,lo:s.lo.flag,recent:{hi:s.hi.recent,lo:s.lo.recent}},say=[];
  if(f.length){
   say.push(N.text(note,{metric,id}));
   const d=['hi','lo'].filter(k=>s[k].flag).map(k=>[k,s[k].flag]);
   if(d.length)say.push(`${N.list(d.map(([k,x],i)=>`${x.agree===x.of?`All ${x.of}`:`${x.agree} of ${x.of}`} airports ${i?'show it in the':'show the change in'} ${k==='hi'?'highs':'lows'}`)).replace(/ and All/,' and all')}.`);
   say.push('The readings are left as reported.');
  }else if(!judged(id).length)say.push(s.last&&s.last<new Date(Date.parse(D.today)-10*864e5).toISOString().slice(0,10)?`Its last high or low is from ${day(s.last)}.`:'Too few days or nearby airports have reports to compare.');
  else{
   say.push(judged(id).length===2?'Neither its highs nor its lows have drifted from the airports around it.':`Its ${judged(id)[0]==='hi'?'highs have':'lows have'} not drifted from the airports around it. The other could not be checked.`);
  }
  if(judged(id).length&&s.last&&s.last<new Date(Date.parse(D.today)-5*864e5).toISOString().slice(0,10))say.push(`Its last high or low is from ${day(s.last)}.`);
  return say.join(' ');
 }
 function chart(s){
  const a=s.hi.line,b=s.lo.line,n=Math.max(a.length,b.length),vals=[...a,...b].filter(finite);
  $('graph').hidden=!vals.length;if(!vals.length)return;
  const [y0,m0]=s.from.split('-').map(Number),at=i=>[y0+Math.floor((m0-1+i)/12),(m0-1+i)%12];
  const w=Math.max(280,$('chart').clientWidth),h=w<520?230:280,l=34,r=8,t=14,g=24,step=metric?.5:1,lim=Math.max(step,Math.ceil(Math.max(...vals.map(v=>Math.abs(conv(v))))/step*1.02)*step);
  const X=i=>l+i/(n-1)*(w-l-r),Y=v=>t+(lim-v)/(2*lim)*(h-t-g);let o='';
  const every=lim/step>4?2*step:step;
  for(let v=0;v<=lim+1e-9;v+=every)for(const q of v?[v,-v]:[0])o+=`<line x1="${l}" x2="${w-r}" y1="${Y(q)}" y2="${Y(q)}" stroke="${q?'var(--soft)':'var(--muted)'}"/><text x="${l-6}" y="${Y(q)+4}" text-anchor="end">${q>0?'+':q<0?'−':''}${+Math.abs(q).toFixed(1)}</text>`;
  const gap=w<520?4:2;for(let i=0;i<n;i++){const [y,m]=at(i);if(!m&&y%gap===0)o+=`<text x="${X(i)}" y="${h-6}" text-anchor="middle">${y}</text><line x1="${X(i)}" x2="${X(i)}" y1="${h-g}" y2="${h-g+4}" stroke="var(--rule)"/>`}
  for(const {on} of StationMoves.moves(id).filter(m=>m.on.length>6)){ // a dashed line where the station was moved
   const i=(+on.slice(0,4)-y0)*12+ +on.slice(5,7)-m0;if(i<0||i>=n)continue;
   const end=i>n*.8;o+=`<line x1="${X(i)}" x2="${X(i)}" y1="${t}" y2="${h-g}" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="${X(i)+(end?-6:6)}" y="${t+10}" text-anchor="${end?'end':'start'}">Station moved</text>`;
  }
  for(const [line,c] of [[b,'lo'],[a,'hi']]){let p='',on=false;line.forEach((v,i)=>{if(finite(v)){p+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(conv(v)).toFixed(1);on=true}else on=false});o+=`<path d="${p}" fill="none" stroke="var(--${c})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`}
  const said=k=>{const e=s[k].line.findLast(finite);return e===undefined?'':`${NAME[k]} end at ${signed(e)}.`};
  $('chart').innerHTML=`<svg viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="12-month averages of ${esc(name(id))} against nearby airports, ${unit}, ${y0} to ${at(n-1)[0]}. Zero is the usual difference. ${said('hi')} ${said('lo')} Arrow keys step through the months.">${o}<g id="dot"></g></svg>`;
  const svg=$('chart').firstChild;let k=n-1;
  const set=i=>{
   k=Math.min(n-1,Math.max(0,i));const [y,m]=at(k),got=['hi','lo'].filter(q=>finite(s[q].line[k]));
   svg.querySelector('#dot').innerHTML=`<line x1="${X(k)}" x2="${X(k)}" y1="${t}" y2="${h-g}" stroke="var(--rule)"/>`+got.map(q=>`<circle cx="${X(k)}" cy="${Y(conv(s[q].line[k]))}" r="4.5" fill="var(--${q})" stroke="var(--surface)" stroke-width="1.5"/>`).join('');
   $('pick').textContent=`12 months to ${SHORT[m]} ${y}: ${got.length?got.map((q,j)=>`${NAME[q].toLowerCase()} ${signed(s[q].line[k])}${unit}`).join(', '):'too few reports'}`;
  };
  const point=e=>{const q=svg.getBoundingClientRect();set(Math.round(((e.clientX-q.left)/q.width*w-l)/(w-l-r)*(n-1)))};
  svg.addEventListener('pointermove',point);svg.addEventListener('pointerdown',point);
  svg.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,PageUp:-12,PageDown:12}[e.key];if(d){e.preventDefault();set(k+d)}});
  set(n-1);
 }
 function airports(s){
  const f=['hi','lo'].filter(k=>s[k].flag);$('near').hidden=!s.near.length;
  $('nearHead').textContent=f.length?'The change against each airport':'Compared with';
  $('airports').innerHTML=`<thead><tr><th scope="col">Airport</th><th scope="col">${metric?'Kilometers':'Miles'} away</th>${f.map(k=>`<th scope="col">${NAME[k]}, ${unit}</th>`).join('')}</tr></thead><tbody>${[...s.near].sort((a,b)=>a.miles-b.miles).map(x=>`<tr><td>${esc(x.name)}</td><td>${metric?Math.round(x.miles*1.609):x.miles}</td>${f.map(k=>`<td>${finite(x[k])?signed(x[k]):'–'}</td>`).join('')}</tr>`).join('')}</tbody>`;
 }
 function table(){
  const f=ids.filter(x=>flagged(x).length),short=ids.filter(x=>!judged(x).length&&!flagged(x).length);
  $('count').textContent=`${f.length?`${f.length} of ${ids.length} stations ${f.length===1?'has':'have'} drifted from the airports around ${f.length===1?'it':'them'}.`:`No station has drifted from the airports around it.`}${short.length?` ${N.list(short.map(name))} can’t be checked, for lack of recent reports.`:''} Checked through ${day(D.today)}.`;
  const cell=(s,k)=>{const x=s[k];return x.flag?`<td class="on">${amount(x.flag.size)} ${N.tone(x.flag.size)}<small>since ${N.when(x.flag.since)}</small></td>`:x.recent?`<td class="on">${amount(x.recent.size)} ${N.tone(x.recent.size)}<small>last two weeks</small></td>`:`<td class="no">${x.judged?'Steady':'Not checked'}</td>`};
  const big=x=>Math.max(0,...['hi','lo'].flatMap(k=>[D.stations[x][k].flag,D.stations[x][k].recent]).filter(Boolean).map(q=>Math.abs(q.size)));
  $('rows').innerHTML=`<thead><tr><th scope="col">Station</th><th scope="col">Highs</th><th scope="col">Lows</th></tr></thead><tbody>${[...ids].sort((a,b)=>big(b)-big(a)||name(a).localeCompare(name(b))).map(x=>`<tr><td><a href="?station=${x}" data-id="${x}">${esc(name(x))}</a></td>${cell(D.stations[x],'hi')}${cell(D.stations[x],'lo')}</tr>`).join('')}</tbody>`;
 }
 function draw(){
  const s=D.stations[id];$('station').value=id;
  $('said').textContent=heading(s);$('also').textContent=words(s);$('moves').textContent=StationMoves.history(id,metric);
  $('unit').textContent=`${unit}, 12-month averages. Zero is the usual difference.`;
  chart(s);airports(s);
 }
 const go=(x,push)=>{id=x;if(push)history.pushState(null,'','?station='+x);draw()};
 $('wait').hidden=true;for(const x of ['one','all','how'])$(x).hidden=false;
 document.querySelectorAll('[data-diff]').forEach(e=>{e.textContent=`${+conv(+e.dataset.diff).toFixed(1)}${unit}`});
 draw();table();
 $('station').onchange=e=>go(e.target.value,true);
 $('rows').addEventListener('click',e=>{const a=e.target.closest('[data-id]');if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();go(a.dataset.id,true);scrollTo({top:0});$('station').focus({preventScroll:true})}});
 addEventListener('popstate',()=>{const x=(new URLSearchParams(location.search).get('station')||'').toUpperCase();if(ids.includes(x))go(x)});
 let wide=$('chart').clientWidth;new ResizeObserver(()=>{if($('chart').clientWidth!==wide){wide=$('chart').clientWidth;chart(D.stations[id])}}).observe($('chart'));
})();

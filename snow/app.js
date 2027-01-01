'use strict';
(async()=>{
 const $=id=>document.getElementById(id),S=SnowHistory,id=(new URLSearchParams(location.search).get('station')||'KPSM').toUpperCase();
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const metric=(()=>{try{return /^si/.test(localStorage.getItem('stationClimate.units')||'')}catch{return false}})();
 // What a reader should know about the observers of one station. The evidence is in README.md.
 const NOTES={
  KPSM:['Greenland sent no snowfall reports for nearly all of 2014–15, one of the snowiest winters here, so its averages and ranks leave that winter out.','Greenland’s April 1974 is missing, and Concord and Portland had snow that month, so 1973–74 is not ranked.'],
  KDAW:['The volunteers in Dover, North Berwick and Barrington are closest but often miss days, so some recent winters come from Sanford, which tends to get more snow. Compare neighboring winters with care.'],
  KSFM:['Sanford’s 2025–26 total was well below every observer around it and many days were blank, so that winter comes from Cape Neddick.'],
  KLEB:['Hanover reported no snow in two storms of early 2005 that brought several inches on both sides of it, and it often misses days after 2010, so those winters come from Woodstock. Woodstock tends to get more snow than Lebanon.']
 };
 // Same units as the rest of the site.
 const conv=v=>metric?v*2.54:v,num=v=>conv(v).toFixed(1),unit=metric?'cm':'in',word=v=>metric?'cm':num(v)==='1.0'?'inch':'inches',amount=v=>`${num(v)} ${word(v)}`;
 const day=(d,year=true)=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',...(year&&{year:'numeric'})}),short=d=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
 const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th'),name=w=>S.label(w).replace('–','\u2060–\u2060'),page=path=>`../#/${id}/1900-${new Date().getFullYear()}/${path}`;
 const P=S.STATIONS[id];
 // Every airport with a record: the six whose observers were picked by hand, and those pick.cjs chose for.
 const found=await S.index(),at=k=>S.STATIONS[k]?.place||found?.airports[k]?.[0]||k,known={...found?.airports,...S.STATIONS};
 $('stations').innerHTML=Object.keys(known).sort((a,b)=>at(a)<at(b)?-1:1).map(k=>`<option value="${esc(at(k))}${found?.airports[k]?', '+found.airports[k][1]:''} (${k})">`).join('');
 $('station').value=S.has(id)?`${at(id)} (${id})`:'';
 $('station').onfocus=e=>e.target.select();
 $('station').onchange=e=>{const v=e.target.value.trim(),k=(v.match(/\(([A-Z0-9]{3,4})\)$/)||[,v])[1].toUpperCase(),hit=known[k]?k:known['K'+k]?'K'+k:null;if(hit)location.search='?station='+hit;else $('wait').hidden=false,$('wait').textContent='Choose an airport from the list.'};
 if(!S.has(id)){$('wait').textContent=found?'There is no snowfall record for this station. It hardly ever snows there, or nobody close by measured it. Choose another airport.':'The list of airports did not load. Reload the page to try again.';return}
 const place0=at(id),site=P?.site||'the airport';
 document.title=`Snow by winter, ${place0} · Station Climate`;
 let D;try{D=await S.load(id,'../data/')}catch{$('wait').textContent='The snowfall record did not load. Reload the page to try again.';return}
 if(!D){$('wait').textContent='There is no snowfall record for this station.';return}
 const src=Object.fromEntries(D.sources.map(s=>[s.id,s])),tint=Object.fromEntries(D.sources.map((s,i)=>[s.id,`var(--s${i+1})`])),color=s=>tint[s],W=D.winters,whole=W.filter(w=>w.whole),latest=W.at(-1),N=D.normal,place=s=>`${src[s].airport||src[s].who.startsWith('Weather station')?'at':'in'} ${src[s].at}`,ranked=w=>w.whole&&w.of>=S.FEWEST;

 function words(){
  const n=D.now;
  $('said').textContent=n?`${amount(n.total)} of snow ${Date.now()-Date.parse(n.through)>14*864e5?`${place(n.source)} this winter through ${day(n.through,false)}, the latest report`:`so far this winter ${place(n.source)}`}.${n.usual===null?'':` The average by ${day(n.through,false)} is ${num(n.usual)}.`}`:`${amount(latest.total)} of snow in ${name(latest.end)}`;
  const w=latest;let more='';
  if(w.whole){
   const say=w.since;
   more=(ranked(w)&&say&&(say[1]===null||w.end-say[1]>3)?`, the ${say[0]} ${say[1]?'since '+name(say[1]):'on file'}`:'')+(ranked(w)?`. That ranks ${ord(w.rank)} of the ${w.of} full winters measured there`:'');
  }
  $('last').textContent=`The winter of ${name(w.end)} brought ${amount(w.total)} ${place(w.source)}${more}.${N?` A full winter ${place(N.source)} averages ${num(N.total)} (${N.winters<25?`${N.winters} winters from `:''}${N.from}–${N.to}).`:''}`;
  $('key').innerHTML=D.sources.filter(s=>s.used).map(s=>`<span><i class="sw" style="--c:${color(s.id)}"></i>${esc(s.name)}</span>`).join('')+(W.some(w=>!w.whole)?`<span><i class="sw part" style="--c:${color(W.find(w=>!w.whole).source)}"></i>Part of a winter</span>`:'');
 }

 const about=w=>`<b><a href="${page('hs/'+w.end)}">${name(w.end)}</a>: ${w.whole?'':'at least '}${amount(w.total)}</b>, measured ${esc(place(w.source))}.${w.whole?!ranked(w)?'':` ${w.rank===1?'Snowiest':ord(w.rank)+' snowiest'} of ${w.of} there.`:' Part of this winter is missing.'}${w.most?` Biggest day: ${num(w.most[1])} on <a href="${page('h/'+w.most[0].split('-').map(Number).join('/'))}">${day(w.most[0])}</a>.`:''}`;
 function chart(){
  const w=Math.max(280,$('chart').clientWidth),h=w<520?230:290,l=32,t=22,b=24,y0=W[0].end,n=latest.end-y0+1,step=(w-l)/n,gap=step>7?2:1,top=Math.max(...W.map(x=>conv(x.total)))*1.04,Y=v=>t+(1-v/top)*(h-t-b),X=y=>l+(y-y0)*step;
  const tick=metric?100:40;let o='';
  for(let v=0;v<=top;v+=tick)o+=`<line x1="${l}" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v?'var(--soft)':'var(--rule)'}"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
  for(const x of W){const a=X(x.end)+gap/2,z=X(x.end+1)-gap/2,y=Y(conv(x.total)),r=Math.min(4,(z-a)/2);o+=`<path data-y="${x.end}" d="M${a} ${h-b}V${y+r}Q${a} ${y} ${a+r} ${y}H${z-r}Q${z} ${y} ${z} ${y+r}V${h-b}Z" fill="${color(x.source)}"${x.whole?'':' opacity=".4"'}/>`}
  for(let y=Math.ceil(y0/10)*10;y<=latest.end;y+=w<520?20:10)o+=`<text x="${Math.min(w-22,X(y)+step/2)}" y="${h-6}" text-anchor="middle">${name(y)}</text>`;
  const best=whole.reduce((m,x)=>x.total>m.total?x:m),mark=[best,...(latest.whole&&latest!==best?[latest]:[])];
  for(const x of mark)o+=`<text class="v" x="${Math.min(w-14,X(x.end)+step/2)}" y="${Y(conv(Math.max(...W.filter(q=>Math.abs(q.end-x.end)*step<16+step).map(q=>q.total))))-6}" text-anchor="middle">${Math.round(conv(x.total))}</text>`;
  $('chart').innerHTML=`<svg viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="Snowfall by winter, ${unit}. The snowiest was ${name(best.end)} with ${amount(best.total)}. Arrow keys step through the winters.">${o}</svg>`;
  const svg=$('chart').firstChild;let k=W.length-1;
  const set=i=>{k=i;for(const p of svg.querySelectorAll('path')){const on=+p.dataset.y===W[i].end;p.setAttribute('stroke',on?'var(--ink)':'none');p.setAttribute('stroke-width','1.5')}$('pick').innerHTML=about(W[i])};
  const at=e=>{const r=svg.getBoundingClientRect(),y=y0+Math.floor(((e.clientX-r.left)/r.width*w-l)/step);set(W.reduce((m,x,i)=>Math.abs(x.end-y)<Math.abs(W[m].end-y)?i:m,0))};
  svg.addEventListener('pointermove',at);svg.addEventListener('pointerdown',at);
  svg.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();set(Math.min(W.length-1,Math.max(0,k+d)))}});
  $('pick').innerHTML=about(best);
 }

 let all=false;
 function table(){
  const o=$('order').value,rows=[...W].sort((a,b)=>o==='new'?b.end-a.end:b.whole-a.whole||(o==='most'?b.total-a.total:a.total-b.total)||b.end-a.end),show=[3,4,5,6,7,8,9,10],names=['Oct','Nov','Dec','Jan','Feb','Mar','Apr','May'];
  $('table').innerHTML=`<thead><tr><th scope="col">Winter</th><th scope="col">Total, ${unit}</th><th scope="col" class="at">Measured at</th>${names.map(n=>`<th scope="col" class="m">${n}</th>`).join('')}<th scope="col" class="r">Rank there</th><th scope="col">Biggest day</th></tr></thead><tbody>${rows.slice(0,all?undefined:12).map(w=>`<tr><td><a href="${page('hs/'+w.end)}">${name(w.end)}</a></td><td class="t">${num(w.total)}${w.whole?'':'+'}</td><td class="at"><i class="sw" style="--c:${color(w.source)}"></i>${esc(src[w.source].at)}</td>${show.map(i=>`<td class="m">${num(w.months[i])}</td>`).join('')}<td class="r">${ranked(w)?`${w.rank} of ${w.of}`:'–'}</td><td>${w.most?`${num(w.most[1])}<span class="dt">, ${short(w.most[0])}</span>`:'–'}</td></tr>`).join('')}</tbody>`;
  $('more').hidden=all;$('more').textContent=`Show all ${W.length} winters`;
 }

 function people(){
  // Runs of winters, such as 1956–57 to 1967–68 and 1969–70.
  const runs=s=>{const r=[];for(const w of W.filter(w=>w.source===s)){if(r.at(-1)?.[1]===w.end-1)r.at(-1)[1]=w.end;else r.push([w.end,w.end])}return r.map(([a,z])=>a===z?name(a):`${name(a)} to ${name(z)}`).join(', ').replace(/, ([^,]*)$/,' and $1')};
  const lines=D.sources.filter(s=>s.used).map(s=>`<p><i class="sw" style="--c:${color(s.id)}"></i><b>${esc(s.who)}</b>${s.miles?`, ${metric?Math.round(s.miles*1.609)+' km':Math.round(s.miles)+' miles'} from ${site}`:''}: ${runs(s.id)}.</p>`);
  const say=[];
  for(const p of D.pairs)if(src[p.a].used&&src[p.b].used&&(D.sources.length<5||[p.a,p.b].includes(N?.source)))say.push(`In ${p.winters} winters that ${src[p.a].at} and ${src[p.b].name===src[p.b].at?src[p.b].at:'the '+src[p.b].name} both measured, they averaged ${num(p.means[0])} and ${num(p.means[1])} ${metric?'cm':'inches'}.`);
  // Winters nobody measured, as runs.
  const have=new Set(W.map(w=>w.end)),out=[];for(let y=W[0].end;y<latest.end;y++)if(!have.has(y)){if(out.at(-1)?.[1]===y-1)out.at(-1)[1]=y;else out.push([y,y])}
  if(out.length)say.push(`No observer close enough measured ${out.map(([a,z])=>a===z?name(a):`${name(a)} to ${name(z)}`).join(', ').replace(/, ([^,]*)$/,' and $1')}.`);
  if(D.left?.length)say.push(`The airport’s own reports for ${D.left.map(name).join(', ')} show far less snow than everyone around it measured, so they are left out.`);
  if(!P)say.push('These observers were chosen automatically: close to the airport, near its height, with long records. Each winter shown was compared with the observers around it where there were at least two, and winters that disagreed with them were passed over.');
  for(const t of NOTES[id]||[])say.push(t);
  $('people').innerHTML=lines.join('')+`<p>${esc(say.join(' '))}</p>`;
 }
 document.querySelector('.near').textContent=!P?'the nearest observers':P.near.map(k=>({KCON:'Concord',KPWM:'Portland',KBOS:'Boston',KBTV:'Burlington'})[k]).join(' and ');
 $('wait').hidden=true;for(const x of ['top','list','who','how'])$(x).hidden=false;
 words();chart();table();people();
 if(D.sources.length===1)$('how').querySelector('p').textContent='A winter runs from July through June.';
 $('order').onchange=table;$('more').onclick=()=>{all=true;table()};
 let wide=$('chart').clientWidth;new ResizeObserver(()=>{if($('chart').clientWidth!==wide){wide=$('chart').clientWidth;chart()}}).observe($('chart'));
})();

'use strict';
(async()=>{
 const $=id=>document.getElementById(id),S=SnowHistory,id=(new URLSearchParams(location.search).get('station')||'KPSM').toUpperCase();
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const metric=(()=>{try{return /^si/.test(localStorage.getItem('stationClimate.units')||'')}catch{return false}})();
 // Same units as the rest of the site.
 const conv=v=>metric?v*2.54:v,num=v=>conv(v).toFixed(1),unit=metric?'cm':'in',word=v=>metric?'cm':num(v)==='1.0'?'inch':'inches',amount=v=>`${num(v)} ${word(v)}`;
 const day=(d,year=true)=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',...(year&&{year:'numeric'})}),short=d=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
 const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th'),name=w=>S.label(w).replace('–','\u2060–\u2060'),page=path=>`../#/${id}/1900-${new Date().getFullYear()}/${path}`;
 if(!S.has(id)){$('wait').innerHTML='Snow by winter covers Portsmouth only so far. <a href="?station=KPSM">Open Portsmouth</a>';return}
 let D;try{D=await S.load(id,'../data/')}catch{$('wait').textContent='The snowfall record did not load. Reload the page to try again.';return}
 const src=Object.fromEntries(D.sources.map(s=>[s.id,s])),color=s=>`var(--${s})`,W=D.winters,whole=W.filter(w=>w.whole),latest=W.at(-1);

 function words(){
  const n=D.now,at=n&&src[n.source].at;
  $('said').textContent=n?`${amount(n.total)} of snow so far this winter. The average by ${day(n.through,false)} is ${num(n.usual)}.`:`${amount(latest.total)} of snow in ${name(latest.end)}`;
  const w=latest;let more='';
  if(w.whole){
   const before=whole.filter(x=>x.end<w.end).reverse(),up=before.find(x=>x.total>=w.total),down=before.find(x=>x.total<=w.total);
   const far=x=>x?w.end-x.end:Infinity,say=far(up)>=far(down)?['most',up]:['least',down];
   more=(far(say[1])>3?`, the ${say[0]} ${say[1]?'since '+name(say[1].end):'on file'}`:'')+`. That ranks ${ord(w.rank)} of the ${w.of} full winters measured there`;
  }
  $('last').textContent=`Measured in ${at||src[w.source].at}. The winter of ${name(w.end)} brought ${amount(w.total)}${more}. A full winter averages ${num(D.normal.total)} (${D.normal.from}–${D.normal.to}).`;
  $('key').innerHTML=D.sources.filter(s=>s.used).map(s=>`<span><i class="sw" style="--c:${color(s.id)}"></i>${esc(s.name)}</span>`).join('')+(W.some(w=>!w.whole)?`<span><i class="sw part" style="--c:${color(W.find(w=>!w.whole).source)}"></i>Part of a winter</span>`:'');
 }

 const about=w=>`<b><a href="${page('hs/'+w.end)}">${name(w.end)}</a>: ${w.whole?'':'at least '}${amount(w.total)}</b>, measured ${w.source==='pease'?'at':'in'} ${esc(src[w.source].at)}.${w.whole?` ${w.rank===1?'Snowiest':ord(w.rank)+' snowiest'} of ${w.of} there.`:' Part of this winter is missing.'}${w.most?` Biggest day: ${num(w.most[1])} on <a href="${page('h/'+w.most[0].split('-').map(Number).join('/'))}">${day(w.most[0])}</a>.`:''}`;
 function chart(){
  const w=Math.max(280,$('chart').clientWidth),h=w<520?230:290,l=32,t=22,b=24,y0=W[0].end,n=latest.end-y0+1,step=(w-l)/n,gap=step>7?2:1,top=Math.max(...W.map(x=>conv(x.total)))*1.04,Y=v=>t+(1-v/top)*(h-t-b),X=y=>l+(y-y0)*step;
  const tick=metric?100:40;let o='';
  for(let v=0;v<=top;v+=tick)o+=`<line x1="${l}" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v?'var(--soft)':'var(--rule)'}"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
  for(const x of W){const a=X(x.end)+gap/2,z=X(x.end+1)-gap/2,y=Y(conv(x.total)),r=Math.min(4,(z-a)/2);o+=`<path data-y="${x.end}" d="M${a} ${h-b}V${y+r}Q${a} ${y} ${a+r} ${y}H${z-r}Q${z} ${y} ${z} ${y+r}V${h-b}Z" fill="${color(x.source)}"${x.whole?'':' opacity=".4"'}/>`}
  for(let y=Math.ceil(y0/10)*10;y<=latest.end;y+=w<520?20:10)o+=`<text x="${X(y)+step/2}" y="${h-6}" text-anchor="middle">${name(y)}</text>`;
  const best=whole.reduce((m,x)=>x.total>m.total?x:m),mark=[best,...(latest.whole&&latest!==best?[latest]:[])];
  for(const x of mark)o+=`<text class="v" x="${Math.min(w-14,X(x.end)+step/2)}" y="${Y(conv(x.total))-6}" text-anchor="middle">${Math.round(conv(x.total))}</text>`;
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
  $('table').innerHTML=`<thead><tr><th scope="col">Winter</th><th scope="col">Total, ${unit}</th><th scope="col" class="at">Measured at</th>${names.map(n=>`<th scope="col" class="m">${n}</th>`).join('')}<th scope="col" class="r">Rank there</th><th scope="col">Biggest day</th></tr></thead><tbody>${rows.slice(0,all?undefined:12).map(w=>`<tr><td><a href="${page('hs/'+w.end)}">${name(w.end)}</a></td><td class="t">${num(w.total)}${w.whole?'':'+'}</td><td class="at"><i class="sw" style="--c:${color(w.source)}"></i>${esc(src[w.source].at)}</td>${show.map(i=>`<td class="m">${num(w.months[i])}</td>`).join('')}<td class="r">${w.whole?`${w.rank} of ${w.of}`:'–'}</td><td>${w.most?`${num(w.most[1])}<span class="dt">, ${short(w.most[0])}</span>`:'–'}</td></tr>`).join('')}</tbody>`;
  $('more').hidden=all;$('more').textContent=`Show all ${W.length} winters`;
 }

 function people(){
  // Runs of winters, such as 1956–57 to 1967–68 and 1969–70.
  const runs=s=>{const r=[];for(const w of W.filter(w=>w.source===s)){if(r.at(-1)?.[1]===w.end-1)r.at(-1)[1]=w.end;else r.push([w.end,w.end])}return r.map(([a,z])=>a===z?name(a):`${name(a)} to ${name(z)}`).join(', ').replace(/, ([^,]*)$/,' and $1')};
  const lines=D.sources.filter(s=>s.used).map(s=>`<p><i class="sw" style="--c:${color(s.id)}"></i><b>${esc(s.who)}</b>${s.miles?`, ${metric?Math.round(s.miles*1.609)+' km':Math.round(s.miles)+' miles'} from Pease`:''}: ${runs(s.id)}.</p>`);
  const say=[];
  for(const p of D.pairs)if(src[p.a].used&&src[p.b].used)say.push(`In ${p.winters} winters that ${src[p.a].at} and ${p.b==='portsmouth'?'the Portsmouth observer':src[p.b].at} both measured, they averaged ${num(p.means[0])} and ${num(p.means[1])} ${metric?'cm':'inches'}.`);
  if(W.some(w=>w.end===2015&&w.source==='northhampton'))say.push('Greenland sent no snowfall reports for nearly all of 2014–15, one of the snowiest winters here, so its averages and ranks leave that winter out.');
  if(W.some(w=>w.end===1974&&!w.whole))say.push('Greenland’s April 1974 is missing, and Concord and Portland had snow that month, so 1973–74 is not ranked.');
  $('people').innerHTML=lines.join('')+`<p>${esc(say.join(' '))}</p>`;
 }
 $('wait').hidden=true;for(const x of ['top','list','who','how'])$(x).hidden=false;
 words();chart();table();people();
 $('order').onchange=table;$('more').onclick=()=>{all=true;table()};
 let wide=$('chart').clientWidth;new ResizeObserver(()=>{if($('chart').clientWidth!==wide){wide=$('chart').clientWidth;chart()}}).observe($('chart'));
})();

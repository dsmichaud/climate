'use strict';
(async()=>{
 const $=id=>document.getElementById(id),D=Digest,q=new URLSearchParams(location.search),finite=Number.isFinite;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const stored=k=>{try{return localStorage.getItem(k)}catch{return null}};
 // Same units as the rest of the site.
 const metric=/^si/.test(stored('stationClimate.units')||''),u=metric?'°C':'°F';
 const fmt={t:v=>`${Math.round(metric?(v-32)/1.8:v)}${u}`,diff:v=>`${(metric?v/1.8:v).toFixed(1)}${u}`,p:v=>metric?`${Math.round(v*25.4)} mm`:`${v.toFixed(2)} in`,snow:v=>metric?`${+(v*2.54).toFixed(1)} cm`:`${+v.toFixed(1)} in`};
 let data;
 const json=async(url,ms)=>{const r=await fetch(url,{signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error(r.status);return r.json()};
 try{data=await json('../data/digest.json',12000);if(data.version!==1)throw Error()}
 catch{ // tonight's file is missing: work it out here from the same station records
  try{
   const {stations}=await json('../data/index.json',20000),ids=Object.keys(stations),books=[],queue=[...ids];let n=0;
   await Promise.all([1,2,3,4].map(async()=>{while(queue.length){const id=queue.shift();books.push(await HistoryRanks.load(id).catch(()=>({id})));$('wait').textContent=`Reading station records, ${++n} of ${ids.length}…`}}));
   await new Promise(r=>setTimeout(r,30));
   data=D.build(books,id=>({name:(globalThis.CityNames?.[id]||stations[id].meta.name||id)+(stations[id].meta.state?', '+stations[id].meta.state:'')}),{weeks:4})
  }catch{}
 }
 if(!data){$('wait').textContent='The station records did not load. Reload the page to try again.';return}
 const notes=await StationNotes.load('../data/');
 $('wait').hidden=true;for(const id of ['ranks','week','how'])$(id).hidden=false;
 const nation=await json('../data/country/weeks.json',12000).then(x=>x.version===1?x:null).catch(()=>null);
 const favs=(()=>{try{return JSON.parse(stored('sc-favs')||'[]').map(x=>typeof x==='string'?x:x?.id).filter(id=>data.stations[id])}catch{return []}})();
 const wins=data.windows,yr=D.parts(wins.year.end),whole=yr[1]===11&&yr[2]===31;
 const S={win:({7:'d7',30:'d30',year:'year'})[q.get('show')]||'d30',by:['t','p','snow'].includes(q.get('by'))?q.get('by'):'t',mine:q.get('mine')==='1'&&favs.length>0,week:Math.max(0,data.weeks.findIndex(w=>D.iso(w.start)===q.get('week')))};
 const name=id=>esc(data.stations[id].name),to=(id,path,text)=>`<a href="../#/${id}/1900-${new Date().getFullYear()}/${path}">${text}</a>`;
 const seg=(el,items,now,pick)=>{el.innerHTML=items.map(([k,t])=>`<button type="button" data-k="${k}" aria-pressed="${k===now}">${t}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(b){pick(b.dataset.k);draw();el.querySelector(`[data-k="${b.dataset.k}"]`)?.focus()}}};
 const list=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0];
 function ranks(){
  const w=wins[S.win],k=S.by,y=D.parts(w.end),path=S.win==='d30'?'graphs':S.win==='year'?`h/${y[0]}`:`h/${y[0]}/${y[1]+1}`;
  const size=x=>k==='t'?x.dep:x.v-x.usual,rows=Object.entries(w.rows).filter(([id,x])=>x[k]&&(!S.mine||favs.includes(id))).sort((a,b)=>size(b[1][k])-size(a[1][k]));
  const most=Math.max(...rows.map(([,x])=>Math.abs(size(x[k]))),.01),f=k==='t'?fmt.diff:fmt[k];
  const top=(x,dir)=>x.rank[0]<=3&&x.rank[1]===dir&&x.rank[3]<=4;
  const words={t:['warmest','coldest'],p:['wettest','driest'],snow:['snowiest','least snowy']}[k],hi=rows.filter(([,x])=>top(x[k],1)).length,lo=rows.filter(([,x])=>top(x[k],-1)).length;
  const said=[[hi,words[0]],[lo,words[1]]].filter(([n])=>n).sort((a,b)=>b[0]-a[0]);
  $('rankLead').textContent=!rows.length?`No ${k==='snow'?'snow':k==='p'?'precipitation':'temperature'} records to rank here.`
   :!said.length?'No station is in its top three for these dates.'
   :said.length===1&&said[0][0]>1?`${said[0][0]} of ${rows.length} stations rank in their three ${said[0][1]} for these dates.`
   :`Of ${rows.length} stations, ${said.map(([n,w])=>n===1?`one ranks in its three ${w}`:`${n} rank in their three ${w}`).join(' and ')} for these dates.`;
  $('rows').closest('table').className='rk'+(k==='t'?'':' wet');
  const dates=S.win==='year'&&whole?yr[0]:`${D.brief(w.start)} to ${D.brief(w.end)}`;
  $('vh').textContent=k==='t'?`Against normal, ${dates}`:`Total, ${dates}`;
  $('rows').innerHTML=rows.map(([id,x])=>{const v=x[k],d=size(v);
   return `<tr${top(v,1)||top(v,-1)?' class="top"':''}><td>${to(id,path,name(id))}${x.end<w.end?`<small>to ${D.day(x.end)}</small>`:''}</td><td><div class="bar"><span>${k==='t'?(d>=0?'+':'−')+f(Math.abs(d)):f(v.v)}</span><i${d<0?' class="lo"':''} style="width:${Math.max(1,Math.abs(d)/most*100).toFixed(0)}%"></i></div>${k==='t'?'':`<small>usually ${f(v.usual)}</small>`}</td><td>${D.rankText(k,v.rank)}</td></tr>`}).join('');
  // Temperature ranks of a station whose thermometer has drifted come with the caution from the nightly check-up.
  const caution=k==='t'?rows.filter(([id,x])=>StationNotes.text(notes[id],{from:D.iso(w.start),to:D.iso(x.end)})):[];
  $('caution').hidden=!caution.length;
  if(caution.length)$('caution').innerHTML=`${caution.length===1?'One station has':caution.length+' stations have'} drifted from the airports around ${caution.length===1?'it':'them'}, which can move a rank: ${list(caution.map(([id])=>`<a href="../checkup/?station=${id}">${name(id).replace(/, ..$/,'')}</a>`))}.`;
  const without=Object.keys(data.stations).filter(id=>!w.rows[id]?.[k]&&(!S.mine||favs.includes(id)));
  $('left').textContent=without.length?`Not ranked, too few days on file: ${list(without.map(id=>data.stations[id].name))}.`:'';
 }
 function week(){
  const w=data.weeks[S.week],f=D.facts(w,S.mine?favs:null,fmt),[y]=D.parts(w.end);
  const solo=S.mine&&favs.length===1;
  $('wh').textContent='Week of '+D.day(w.start)+(solo?' in '+data.stations[favs[0]].name.replace(/, ..$/,''):'');
  $('weekLead').textContent=f.lead||'No complete week at these stations.';
  $('facts').innerHTML=f.facts.map(x=>`<div><dt>${x.label}</dt><dd>${solo?to(x.id,x.path,x.text[0].toUpperCase()+x.text.slice(1)):to(x.id,x.path,name(x.id))+', '+x.text}</dd></div>`).join('');
  $('records').textContent=f.records.length?`${f.records.length} record${f.records.length===1?'':'s'} set or tied`:'No records set';
  const row=r=>{const [a,m,d]=D.parts(r.t);return `<tr><td>${to(r.id,`h/${a}/${m+1}/${d}`,D.brief(r.t))}</td><td>${solo?esc(r.head):name(r.id)}<small>${solo?'':esc(r.head.replace(/ on record$/,''))+', '}${r.years} years on file</small></td><td>${D.value(r,fmt)}</td></tr>`};
  $('recs').innerHTML=f.records.slice(0,8).map(row).join('');
  more($('more'),f.records.slice(8).map(row),'');
 }
 function more(m,rows,how){
  m.hidden=!rows.length;m.open=false;
  m.querySelector('summary').textContent=`${rows.length} more${how}`;m.querySelector('tbody').innerHTML=rows.join('');
 }
 // The same week across the ranked U.S. cities. It keeps its place when only saved stations are chosen above.
 function cities(){
  const start=data.weeks[S.week].start,w=nation?.weeks.find(x=>x.start===start);
  $('cities').hidden=!w?.cities;if(!w?.cities)return;
  const f=D.nation(w,fmt),city=id=>`<a href="../country/?show=7&city=${id}">${esc(nation.names[id])}</a>`;
  $('cw').textContent=`${D.brief(w.start)} to ${D.brief(w.end)}`;$('cLead').textContent=f.lead;
  $('cFacts').innerHTML=f.facts.map(x=>`<div><dt>${x.label}</dt><dd>${city(x.id)}, ${x.text}</dd></div>`).join('');
  $('runs').hidden=!f.runs.length;$('cRuns').innerHTML=f.runs.map(r=>`<div><dt>${city(r.id)}</dt><dd>${r.text}</dd></div>`).join('');
  $('city-records').textContent=f.count;$('cSplit').textContent=f.split;
  const row=r=>`<tr><td>${D.brief(r.t)}</td><td>${city(r.id)}<small>${esc(r.head.replace(/ on record$/,''))}, ${r.years} years on file</small></td><td>${D.value(r,fmt)}</td></tr>`;
  const place=r=>{const [,name,state]=nation.names[r.id].match(/^(.*), (..)$/);return state+name};
  $('cRecs').innerHTML=f.records.slice(0,8).map(row).join('');
  more($('cMore'),f.records.slice(8).sort((a,b)=>place(a)<place(b)?-1:place(a)>place(b)?1:a.t-b.t).map(row),', by state');
 }
 // Links to everything below the ranking, named as the sections are.
 function jumps(){
  const on=!$('cities').hidden,items=[['week',$('wh').textContent],['records','Station records'],...(on?[['cities','Across U.S. cities'],...($('runs').hidden?[]:[['runs','Longest runs']]),['city-records','City records']]:[])];
  $('jumps').innerHTML=items.map(([id,text])=>`<a href="#${id}">${esc(text)}</a>`).join('');$('jumps').hidden=false;
 }
 function draw(){
  if(favs.length){$('who').hidden=false;$('who').className='picks';seg($('who').firstElementChild||$('who').appendChild(Object.assign(document.createElement('div'),{className:'seg'})),[['all','All stations'],['mine','My stations']],S.mine?'mine':'all',k=>S.mine=k==='mine')}
  seg($('win'),[['d7','7 days'],['d30','30 days'],['year',whole?String(yr[0]):yr[0]+' so far']],S.win,k=>S.win=k);
  seg($('by'),[['t','Temperature'],['p','Precipitation'],['snow','Snow']],S.by,k=>S.by=k);
  ranks();week();cities();jumps();
  const p=new URLSearchParams();if(S.win!=='d30')p.set('show',S.win==='d7'?7:'year');if(S.by!=='t')p.set('by',S.by);if(S.mine)p.set('mine',1);if(S.week||q.get('week'))p.set('week',D.iso(data.weeks[S.week].start));
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:''))
 }
 $('weeks').innerHTML=data.weeks.map((w,i)=>`<option value="${i}">${D.brief(w.start)} to ${D.brief(w.end)}, ${D.parts(w.end)[0]}</option>`).join('');
 $('weeks').value=S.week;$('weeks').onchange=e=>{S.week=+e.target.value;draw()};
 const jump=['week','records','cities','runs','city-records'].find(id=>location.hash==='#'+id);
 draw();
 if(jump&&$(jump).offsetParent)$(jump).scrollIntoView({behavior:'instant'})
})();

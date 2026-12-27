'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value;
const el=(tag,text='')=>{let e=document.createElement(tag);e.textContent=text;return e};
const presets={
 coast:['Coastal contrast','hour',2,[['contrast','ge',15]]],
 warm99:['Unusual warmth','hour',1,[['pct','ge',99]]],
 cold01:['Arctic outbreak','hour',3,[['pct','le',1]]],
 flash:['Flash freeze','hour',1,[['previousT','gt',32],['T','le',32],['priorRain','ge',.01]]],
 ice:['Prolonged icing','hour',3,[['wx','eq',4],['T','le',32]]],
 storm:['Thunderstorms','hour',1,[['wx','eq',3]]],
 humid:['Tropical dew point','hour',1,[['Td','ge',75]]],
 surge:['30°F rise in 6h','hour',1,[['Tdelta6','ge',30]]],
 pease:['NE wind & snow','hour',2,[['G','ge',40.28],['T','ge',28],['T','le',34],['D','ge',30],['D','le',90],['V','le',.5],['wx','eq',1]]],
 cooling:['Rapid cooling','hour',1,[['Tdelta3','le',-15]]],
 warming:['Rapid warming','hour',1,[['Tdelta3','ge',15]]],
 crossing:['Freeze crossing','hour',1,[['previousT','gt',32],['T','le',32]]],
 swing:['Large daily range','day',1,[['range','ge',40]]],
 dry:['Dew point drop','hour',1,[['Tddelta6','le',-15]]],
 pressure:['Pressure fall','hour',1,[['SLPdelta3','le',-6]]],
 heat:['Heat wave','day',3,[['high','ge',90]]],
 snow:['Blizzard candidates','hour',3,[['wind','ge',35],['V','le',.25],['wx','eq',7]]],
 wind:['High winds','hour',1,[['G','ge',50]]],
 muggy:['Hot & humid','hour',3,[['T','ge',85],['Td','ge',70]]],
 cold:['Bitter cold','hour',6,[['WC','le',0]]],
 fog:['Dense fog','hour',2,[['V','le',.25],['wx','eq',2]]],
 wet:['Heavy rain','day',1,[['precip','ge',2]]],
 night:['Warm nights','day',2,[['low','ge',70]]],
 freeze:['Freezing rain','hour',1,[['wx','eq',4],['T','le',32]]]
};
let manifest,serial=0,q,result,shown,inspections=new Map();
const worker=new Worker('engine.js?v=3'),mNames='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const selectedMonths=()=>Array.from($('months').querySelectorAll('input:checked'),x=>+x.value);
const label=k=>k==='reference'?(q.station==='KCON'?'KPSM':'KCON')+' °F':hourly[k]||daily[k],unit=()=>q.mode==='hour'?'h':'d';
function invalidate(){
 serial++;$('results').hidden=true;$('status').textContent='';$('go').disabled=!manifest;
 $('presets').querySelectorAll('button').forEach(b=>b.classList.remove('on'));
 const n=selectedMonths().length;$('monthText').textContent=n===12?'All months':n+' months selected';
 $('share').textContent='Copy link';$('note').textContent=''
}
function updateStation(){
 const st=manifest.stations[val('station')],years=st.eventYears;
 for(const c of $('compare').querySelectorAll('input')){
  c.parentElement.hidden=c.value===val('station');
  if(c.parentElement.hidden)c.checked=false
 }
 syncCompare();
 $('climate').href='../?hourly='+val('station');
 $('range').textContent=st.tz+' · '+years.length+' archive years ('+years[0]+'–'+years.at(-1)+'). Current year preliminary. '+(val('mode')==='hour'?'End before start includes midnight.':'')
}
function mode(){
 $('startLabel').hidden=$('endLabel').hidden=val('mode')==='day';
 $('length').textContent=val('mode')==='day'?'Minimum days':'Minimum hours';
 $('rules').replaceChildren();updateStation()
}
function hints(){
 $('add').disabled=$('rules').childElementCount>=8;
 for(let r of $('rules').children)r.lastChild.disabled=$('rules').childElementCount===1;
 const hasChange=Array.from($('rules').children).some(r=>changes[r.firstChild.value]);
 $('hint').textContent=hasChange?'Change = ending value minus earlier value. Use negative numbers for drops. Missing hours break the interval.':val('mode')==='hour'?'Consecutive local hours. Daily filters apply to the whole date.':'Consecutive calendar days. Missing readings cannot match.'
}
function rule(k=val('mode')==='hour'?'T':'high',op='ge',n=val('mode')==='hour'?80:90){
 let row=el('div');row.className='rule';
 const field=el('select');field.setAttribute('aria-label','Variable');
 for(const group of (val('mode')==='hour'?[hourly,daily]:[daily])){
  let g=el('optgroup');g.label=group===daily?'Daily':'Hourly';
  for(let [key,name] of Object.entries(group))g.append(new Option(name,key));field.append(g)
 }
 field.value=k;
 const remove=el('button','×');remove.type='button';remove.setAttribute('aria-label','Remove condition');remove.onclick=()=>{row.remove();invalidate();hints()};
 function controls(){
  row.replaceChildren(field);
  if(categories[field.value]){
   const c=el('select');c.className='cat';c.setAttribute('aria-label','Category');
   categories[field.value].forEach((x,i)=>c.add(new Option(x,i)));c.value=n;row.append(c)
  }else{
   const sign=el('select');sign.setAttribute('aria-label','Operator');
   for(const [id,s] of Object.entries(operators))sign.add(new Option(s,id));sign.value=op;
   const num=el('input');num.type='number';num.step='.01';num.required=true;num.value=n;num.setAttribute('aria-label','Threshold');
   row.append(sign,num)
  }
  row.append(remove)
 }
 field.onchange=()=>{op='ge';n=categories[field.value]?0:'';controls();invalidate();hints()};
 controls();$('rules').append(row);hints()
}
function preset(key){
 const [,kind,duration,rules]=presets[key];
 invalidate();$('mode').value=kind;mode();$('duration').value=duration;$('join').value='all';$('h0').value=0;$('h1').value=23;
 for(const c of $('months').querySelectorAll('input'))c.checked=key!=='pease'||[12,1,2,3].includes(+c.value);
 invalidate();
 rules.forEach(r=>rule(...r));$('pre-'+key).classList.add('on')
}
function read(){
 return {station:val('station'),compare:selectedStations(),mode:val('mode'),duration:+val('duration'),from:val('from'),to:val('to'),h0:+val('h0'),h1:+val('h1'),join:val('join'),months:selectedMonths(),
 rules:Array.from($('rules').children,r=>[r.firstChild.value,r.children.length===3?'eq':r.children[1].value,+r.lastChild.previousSibling.value])}
}
function restore(p){
 if(!p||typeof p.station!=='string'||!Object.hasOwn(manifest.stations,p.station)||!['hour','day'].includes(p.mode)||!['all','any'].includes(p.join)||!Array.isArray(p.months)||!Array.isArray(p.rules)||!p.rules.length||p.rules.length>8)return false;
 for(let [k,o,n] of p.rules)if(typeof k!=='string'||typeof o!=='string'||!(Object.hasOwn(daily,k)||p.mode==='hour'&&Object.hasOwn(hourly,k))||!Object.hasOwn(operators,o)||!Number.isFinite(n)||categories[k]&&!categories[k][n])return false;
 if(p.compare!==undefined&&(!Array.isArray(p.compare)||p.compare.length>3||p.compare.some(id=>typeof id!=='string'||!Object.hasOwn(manifest.stations,id))))return false;
 for(const c of $('compare').querySelectorAll('input'))c.checked=(p.compare||[]).includes(c.value);
 for(let id of ['station','mode','duration','from','to','h0','h1','join'])$(id).value=p[id];
 for(let c of $('months').querySelectorAll('input'))c.checked=p.months.includes(+c.value);
 mode();p.rules.forEach(r=>rule(...r));invalidate();return true
}
function run(auto=false,focus=''){
 if(!$('query').reportValidity())return;
 if(!auto)$('status').scrollIntoView({block:'center',behavior:'smooth'});
 q=read();
 if(q.rules.some(r=>r[0]==='contrast')&&[q.station,...q.compare].some(id=>manifest.stations[id].tz!=='America/New_York')){$('status').textContent='Choose Eastern time stations for all comparisons with Concord.';return}$('results').hidden=true;$('note').textContent='';$('comparison').hidden=true;
 focused=focus;
 if(q.from>q.to||!q.months.length){$('status').textContent='Check the date order and select at least one month.';return}
 if(q.mode==='hour'&&q.rules.every(([k])=>Object.hasOwn(daily,k))){$('status').textContent='Choose Day for daily conditions or include an hourly variable.';return}
 $('go').disabled=true;$('status').textContent='Searching '+q.station+'…';
 let url=new URL(location.href);url.search='';url.searchParams.set('q',JSON.stringify(q));if(focus)url.searchParams.set('event',focus);history.replaceState(null,'',url);
 worker.postMessage({...q,last:manifest.eventLast,serial:++serial})
}
function stamp(i){
 if(i<0)return '—';
 return new Date(epoch+i*dayMs/(q.mode==='hour'?24:1)).toISOString().slice(0,q.mode==='hour'?16:10).replace('T',' ')
}
function display(k,n){
 if(n===null)return '—';
 if(k==='wx')return categories.wx.filter((_,i)=>n&(1<<i)).join(', ')||'No matching code';
 return categories[k]?.[n]??String(label(k)?.includes('°F')?Math.round(n):n)
}
function extreme(n){return display(q.rules[0][0],n)}
function describe([k,op,n]){return label(k)+' '+operators[op]+' '+(categories[k]?.[n]??n)}
function renderSummary(){
 const {list,known,eligible,hits,valid,byYear}=result,box=$('summary');box.replaceChildren();
 box.append(el('strong',list.length.toLocaleString()+' events'),document.createTextNode(' · '+hits.toLocaleString()+' matching '+(q.mode==='hour'?'hours':'days')));
 box.append(el('small',q.station+' · '+q.rules.map(describe).join(q.join==='all'?' AND ':' OR ')));
 box.append(el('small',known.toLocaleString()+' / '+eligible.toLocaleString()+' selected slots with all fields available.'));
 if(known<eligible*.8)box.lastChild.classList.add('coverage');
 const missingKeys=q.rules.filter((_,i)=>!valid[i]).map(r=>label(r[0]));
 if(missingKeys.length)box.append(el('small','No data for '+missingKeys.join(', ')+'.'));
 if(!list.length){box.append(el('small','Try a shorter duration, wider date range or less restrictive thresholds.'));return}
 const years=Object.keys(byYear),top=Math.max(...Object.values(byYear)),bars=el('div');bars.id='bars';
 for(let y=+q.from.slice(0,4);y<=+q.to.slice(0,4);y++){
  const bar=el('div'),n=byYear[y]||0;bar.style.height=(100*n/top)+'%';bar.title=y+' · '+n+' events';bars.append(bar)
 }
 box.append(bars,el('small','Events by start year · '+q.from.slice(0,4)+'–'+q.to.slice(0,4)+' · Peak '+top+' in '+years.filter(y=>byYear[y]===top).slice(0,4).join(', ')));
}
function bounds(a,b,i){
 const hours=q.mode==='hour',step=hours?3600000:dayMs,shift=hours?1800000:0;
 return {start:epoch+a*step-shift,end:epoch+(b+1)*step-shift,anchor:epoch+(i<0?a:i)*step+(hours?0:dayMs/2)}
}
function narrative(body,a,b,x,i){
 const card=el('div'),text=el('div'),span=bounds(a,b,i);
 card.className='narrative';
 const longer=result.list.filter(r=>r[1]-r[0]>b-a).length;
 const count=result.list.length;
 card.append(el('strong','Weather summary · '+q.station),el('p',
  'The search found '+(a===b?'one matching ':b-a+1+' consecutive matching ')+(q.mode==='hour'?'hour':'day')+(a===b?'':'s')+'. '+
  (count===1?'This was the only match in the selected search.':longer?longer+' of '+count+' matches lasted longer.':'No other match among the '+count+' events lasted longer.')));
 const [k,op]=q.rules[0];
 if(i>=0&&x!=null&&!categories[k]&&count>1){
  const values=result.list.filter(r=>r[2]!=null);
  const lower=op.startsWith('l'),more=values.filter(r=>lower?r[2]<x:r[2]>x).length;
  card.append(el('p',label(k)+' · '+display(k,x)+(q.mode==='day'?' on ':' at ')+stamp(i)+'. '+(more?more+' of '+values.length+' matches with this measurement had a '+(lower?'lower minimum':'higher maximum')+'.':'This was the '+(lower?'lowest':'highest')+' value among matches with this measurement, including ties.')))
 }
 text.textContent='Reading station reports…';card.append(text,el('small','Routine observations in local time. Search hours are rounded to the nearest hour. Daily summaries can include extremes missed by hourly reports. Counts reflect your filters and available data. Summary winds are in knots.'));
 body.append(card);
 EventNarrative.discover(text,{stations:manifest.stations,id:q.station,...span}).catch(()=>{text.textContent='Weather summary unavailable. The search results are still shown below.'})
}
function replayURL(a,b,i){
 const site=q.station;
 if(!'KPSM KCON KDAW KMHT K1P1 KLEB KBTV KALB KSFM KPWM KBVY KBOS'.split(' ').includes(site))return '';
 const hour=q.mode==='hour',peak=i<0?a:i,step=hour?24:1;
 const day=Math.floor(peak/step),first=Math.floor(a/step),last=Math.floor(b/step);
 const start=Math.max(0,last-first<=11?first-1:day-6),end=Math.min(start+13,Math.max(day,last+1),Math.floor((Date.parse(manifest.eventThrough)-epoch)/dayMs));
 const date=n=>new Date(epoch+n*dayMs).toISOString().slice(0,10);
 const k=q.rules[0][0],field=k.startsWith('SLP')?'p':k.startsWith('Td')?'td':['wind','G','maxwind'].includes(k)?'g':['V','minvis','wx','P','precip','snow'].includes(k)?'v':['W','D'].includes(k)?'w':'t';
 const args={event:'custom',station:site,from:date(start),to:date(end),hour:(day-start)*24+(hour?peak%24:12),field};
 const range=bounds(a,b,i),base=epoch+start*dayMs;
 if(range.start>=base&&range.end<=epoch+(end+1)*dayMs)args.match=[range.start,range.end,range.anchor].map(t=>(t-base)/60000).join(',');
 return '../stories/?'+new URLSearchParams(args)
}
function paint(){
 inspections.clear();$('list').replaceChildren();
 const visible=result.list.slice(0,shown);
 const target=focused&&result.list.find(row=>stamp(row[0])===focused);
 if(target&&!visible.includes(target))visible.unshift(target);
 for(let [a,b,x,i] of visible){
  let item=el('details'),head=el('summary'),body=el('div');item.className='event';
  head.append(el('b',(b-a+1)+' '+unit()),el('strong',stamp(a)+(a===b?'':' → '+stamp(b))),el('small',label(q.rules[0][0])+' · '+extreme(x)+(i>=0?' at '+stamp(i):'')));
  item.append(head,body);$('list').append(item);
  item.ontoggle=()=>{
   if(!item.open||body.children.length)return;
   let links=el('div');links.className='links';
   const replay=replayURL(a,b,i);
   if(replay){const play=el('a',q.mode==='day'?'▶ Replay · noon on peak day':'▶ Replay around peak');play.href=replay;links.append(play)}
   const center=new Date(bounds(a,b,i).anchor);
   const field=q.rules[0][0],thermal=/^(T|high|low|HI|WC|pct|range)/.test(field);
   const analog=el('a','Find analogs');
   analog.href='analogs.html?'+new URLSearchParams({station:q.station,event:'custom',date:center.toISOString().slice(0,10),hour:center.getUTCHours(),profile:thermal?'thermal':/^(W|G|D|wind|SLP)/.test(field)?'wind':'storm',clock:thermal?1:0});
   links.append(analog);
   for(let [title,j] of [['Open first day',a],['Open peak day',i]]){
    if(j<0||title==='Open peak day'&&stamp(a).slice(0,10)===stamp(i).slice(0,10))continue;
    let [year,m,d]=stamp(j).slice(0,10).split('-'),link=el('a',title);
    link.href='../#/'+q.station+'/'+year+'-'+year+'/h/'+year+'/'+(+m)+'/'+(+d);links.append(link)
   }
   const share=el('a','Link to event'),u=new URL(location.href);u.searchParams.set('event',stamp(a));
   share.href=u.href;links.append(share);
   const save=el('button','☆ Save event');
   save.onclick=()=>{
    try{
     const key='discoveredEvents',prior=JSON.parse(localStorage.getItem(key)||'[]');
     const row={link:share.href,title:q.station+' · '+stamp(a)+' → '+stamp(b),criteria:q.rules.map(describe).join(q.join==='all'?' and ':' or '),replay};
     localStorage.setItem(key,JSON.stringify([row,...prior.filter(r=>r.link!==row.link)]));
     save.textContent='★ Saved to library'
    }catch{save.textContent='Use Link to event instead'}
   };
   links.append(save, Object.assign(el('a','Saved events'),{href:'library.html#bookmarks'}));
   body.append(links);narrative(body,a,b,x,i);if(b-a>=100)body.append(el('small','First 100 slots shown.'));
   let div=el('div');div.className='scroll';body.append(div);inspections.set(a,div);
   worker.postMessage({inspect:true,serial,begin:a,end:b})
  };
  if(target&&target[0]===a){item.open=true;requestAnimationFrame(()=>item.scrollIntoView({block:'center'}))}
 }
 if(focused&&!target)$('note').textContent='The linked event is no longer in the available observations.';
 focused='';
 $('more').hidden=shown>=result.list.length
}
function sort(){
 const sign=q.rules[0][1].startsWith('l')?1:-1,order=val('sort');
 result.list.sort((a,b)=>order==='old'?a[0]-b[0]:order==='new'?b[0]-a[0]:
 (order==='value'?(a[2]===null)-(b[2]===null)||(a[2]===null?0:sign*(a[2]-b[2])):(b[1]-b[0])-(a[1]-a[0]))||b[0]-a[0]);
 shown=35;paint()
}
worker.onmessage=({data:r})=>{
 if(r.serial!==serial)return;
 if(r.comparison){comparisonRow(r.comparison,r);return}
 if(r.inspect){
  const box=inspections.get(r.begin);if(!box)return;
  let table=el('table'),head=el('tr');table.append(head);
  const change=r.keys.length===2&&changes[r.keys[1]];
  if(change&&!change.previous){
   const u=change.base==='SLP'?'mb':'°F';
   for(const x of ['Local end',change.hours+'h ago','End','Δ '+u])head.append(el('th',x));
   for(const [i,now,delta] of r.rows){
    const tr=el('tr'),before=delta===null?'—':Number((now-delta).toFixed(2));
    const rounded=x=>u==='°F'&&Number.isFinite(x)?Math.round(x):x;
    for(const x of [stamp(i),rounded(before),rounded(now)??'—',delta===null?'—':(rounded(delta)>0?'+':'')+rounded(delta)])tr.append(el('td',x));
    table.append(tr)
   }
   box.replaceChildren(table);return
  }
  for(const x of ['Local time',...r.keys.map(label)])head.append(el('th',x));
  for(let [i,...cols] of r.rows){let tr=el('tr');tr.append(el('td',stamp(i)));cols.forEach((x,k)=>tr.append(el('td',display(r.keys[k],x))));table.append(tr)}
  box.replaceChildren(table);return
 }
 $('go').disabled=false;
 if(r.error){$('status').textContent='The archive could not be read. Retry in an updated browser.';return}
 result=r;$('results').hidden=false;$('status').textContent='';$('csv').disabled=!r.list.length;
 renderSummary();comparisons();sort()
};
worker.onerror=()=>{$('go').disabled=false;$('status').textContent='Search paused. Reload to try again.'};
$('more').onclick=()=>{shown+=50;paint()};$('sort').onchange=sort;
$('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('share').textContent='Copied'}catch{prompt('Copy this search URL',location.href)}};
$('csv').onclick=()=>{
 const rowURL=a=>{const u=new URL(location.href);u.searchParams.set('event',stamp(a));return u.href};
 const all=[['Station','Start local','End local','Duration '+unit(),'First condition extreme','Extreme time','Conditions','Event URL'],...result.list.map(([a,b,x,i])=>[q.station,stamp(a),stamp(b),b-a+1,extreme(x),stamp(i),q.rules.map(describe).join(q.join==='all'?' AND ':' OR '),rowURL(a)])];
 const csv=all.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 let a=el('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=q.station+'-events.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
};
async function init(){
 manifest=await (await fetch('../data/hourly.json',{cache:'no-cache'})).json();
 for(const [id,s] of Object.entries(manifest.stations))s.name=globalThis.CityNames?.[id]||s.name;
 const params=new URLSearchParams(location.search),id=params.get('station')||'KPSM';
 if(manifest.eventVersion!==2)throw Error('Reload archive');
 for(let k of Object.keys(manifest.stations).sort()){
  const name=k+' · '+manifest.stations[k].name;
  $('station').add(new Option(name,k));
  const l=el('label'),c=el('input');c.type='checkbox';c.value=k;c.onchange=syncCompare;
  l.append(c,name);$('compare').append(l)
 }
 showSaved();
 const supported=Object.hasOwn(manifest.stations,id);
 if(supported)$('station').value=id;
 const others=(params.get('compare')||'').toUpperCase().split(',').filter(k=>k!==id&&Object.hasOwn(manifest.stations,k)).slice(0,3);
 for(const c of $('compare').querySelectorAll('input'))c.checked=others.includes(c.value);
 for(let key of ['from','to']){$(key).min='1991-01-01';$(key).max=manifest.eventThrough}
 $('from').value=$('from').min;$('to').value=$('to').max;
 for(let k of ['h0','h1'])for(let i=0;i<24;i++)$(k).add(new Option((i%12||12)+(i<12?' AM':' PM'),i));
 mNames.forEach((name,i)=>{let l=el('label'),c=el('input');c.type='checkbox';c.value=i+1;c.checked=true;l.append(c,name);$('months').append(l)});
 for(let [key,[name]] of Object.entries(presets)){let b=el('button',name);b.id='pre-'+key;b.onclick=()=>preset(key);$('presets').append(b)}
 $('query').oninput=invalidate;$('station').onchange=updateStation;$('mode').onchange=()=>{mode();rule()};
 $('add').onclick=()=>{rule();invalidate()};$('query').onsubmit=e=>{e.preventDefault();run()};
 const key=params.get('preset');preset(Object.hasOwn(presets,key)?key:'heat');
 if(params.has('q')){try{if(restore(JSON.parse(params.get('q')))){run(true,params.get('event')||'');return}}catch{}$('status').textContent='Invalid saved search. Review the filters.';return}
 if(!supported){$('status').textContent='That station is not archived. Choose one of the listed airports.';return}
 run(true,params.get('event')||'')
}
let focused='';
const selectedStations=()=>Array.from($('compare').querySelectorAll('input:checked'),c=>c.value);
function syncCompare(){
 const n=selectedStations().length;
 $('compareTitle').textContent=n?'Comparing with '+selectedStations().join(', '):'Compare airports';
 for(const c of $('compare').querySelectorAll('input'))c.disabled=!c.checked&&n>=3
}
function comparisons(){
 const box=$('comparison');box.replaceChildren();box.hidden=!q.compare.length;
 if(box.hidden)return;
 const table=el('table'),head=el('tr');table.append(head);
 for(const title of ['Airport','Events',q.mode==='day'?'Days':'Hours','Coverage'])head.append(el('th',title));
 for(const id of [q.station,...q.compare]){
  const row=el('tr'),name=el('td',id);row.id='cmp-'+id;
  if(id!==q.station){
   const link=el('a',id),url=new URL(location.href);url.search='';
   url.searchParams.set('q',JSON.stringify({...q,station:id,compare:q.compare.map(k=>k===id?q.station:k)}));
   link.href=url.href;name.replaceChildren(link)
  }
  row.append(name,el('td','…'),el('td','…'),el('td','…'));table.append(row)
 }
 box.append(table,el('small','Select an airport for its events. Coverage shows slots with every field. Counts include partial records.'));
 comparisonRow(q.station,{...result,count:result.list.length})
}
function comparisonRow(id,r){
 const row=$('cmp-'+id);if(!row)return;
 const cells=row.children;
 const count=v=>r.error?'—':v.toLocaleString('en-US');
 cells[1].textContent=count(r.count);cells[2].textContent=count(r.hits);
 cells[3].textContent=r.error?'Unavailable':(100*r.known/r.eligible).toFixed(1)+'%';
 if(!r.error&&r.known/r.eligible<.8)cells[3].style.color='#a34519'
}
const storeKey='station-climate.events.2';
function savedItems(){
 try{
  const a=JSON.parse(localStorage.getItem(storeKey)||'[]');
  return Array.isArray(a)?a.filter(x=>x&&typeof x.name==='string'&&x.query).slice(0,30):[]
 }catch{return []}
}
function showSaved(){
 const items=savedItems();$('saved').replaceChildren();
 items.forEach((item,i)=>$('saved').add(new Option(item.name,i)));$('savedBox').hidden=!items.length
}
function persist(items){
 try{localStorage.setItem(storeKey,JSON.stringify(items));showSaved();return true}
 catch{$('note').textContent='Storage unavailable. Use Copy link to keep your search.';return false}
}
$('save').onclick=()=>{
 const name=prompt('Name this search on this device',q.station+' · '+describe(q.rules[0]))?.trim();
 if(!name)return;
 const items=savedItems();
 if(items.length>=30){$('note').textContent='Remove a saved search to make room.';return}
 if(persist([{name,query:q},...items]))$('note').textContent='Saved in this browser as '+name+'.'
};
$('openSaved').onclick=()=>{
 const item=savedItems()[+val('saved')];
 if(item&&restore(item.query))run();else $('status').textContent='This saved search is unavailable.'
};
$('removeSaved').onclick=()=>{
 const items=savedItems(),index=+val('saved');
 if(items[index]&&confirm('Remove '+items[index].name+'?')){items.splice(index,1);persist(items)}
};
init().catch(e=>{$('status').textContent='Could not load the station list. Reload to retry.';console.error(e)});

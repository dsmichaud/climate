(function(root){
'use strict';
const DAY=864e5, iso=t=>new Date(t).toISOString().slice(0,10);
function scope(kind,date) {
 const t=Date.parse(date+'T00:00:00Z'); if(!Number.isFinite(t)||iso(t)!==date) return [];
 const {0:y,1:m}=date.split('-').map(Number);
 if(kind==='day') return Array.from({length:24},(_,h)=>({label:String(h).padStart(2,'0')+':00',days:[date],h}));
 if(kind==='year') return Array.from({length:12},(_,k)=>{
   const a=Date.UTC(y,k,1),b=Date.UTC(y,k+1,1);
   return {label:iso(a).slice(0,7),days:Array.from({length:(b-a)/DAY},(_,j)=>iso(a+j*DAY))};
 });
 const a=kind==='month'?Date.UTC(y,m-1,1):t-29*DAY, b=kind==='month'?Date.UTC(y,m,1):t+DAY;
 return Array.from({length:(b-a)/DAY},(_,j)=>{const k=iso(a+j*DAY);return {label:k,days:[k]}});
}
function compute(e,bins,measure='T'){
 const g=e.grid,D=e.R.daily, avg=a=>a.length?a.reduce((p,v)=>p+v,0)/a.length:null;
 const normals=new Map();
 const get=(d,h)=>{
  const array=measure==='high'||measure==='low'?g.T:g[measure];
  if(h!=null)return array?.[d*24+h];
  if(measure==='T'||measure==='high'||measure==='low')return D[measure==='T'?'Tavg':measure==='high'?'Tmax':'Tmin']?.[d];
  let total=0,n=0;
  for(let j=0;j<24;j++){const v=array?.[d*24+j];if(Number.isFinite(v)){total+=v;n++;}}
  return n>=18?total/n:null;
 };
 // Use the same 1991–2020 reference at every station; never silently substitute another period.
 const hs=bins[0]?.h==null?[null]:[...Array(24).keys()];
 for(let d=0;d<g.nDays;d++) if(g.dayY[d]>=1991&&g.dayY[d]<=2020){
  const key=iso((g.t0+d)*DAY).slice(5);
  for(const h of hs){const v=get(d,h),k=key+'|'+h;if(Number.isFinite(v)){if(!normals.has(k))normals.set(k,[]);normals.get(k).push(v);}}
 }
 return bins.map(b=>{
  let obs=[], ref=[];
  for(const k of b.days){
    const d=Date.parse(k+'T00:00:00Z')/DAY-g.t0;
    if(d>=0&&d<g.nDays){const v=get(d,b.h??null);if(Number.isFinite(v))obs.push(v);}
    const a=normals.get(k.slice(5)+'|'+(b.h??null));if(a?.length>=15)ref.push(avg(a));
  }
  const min=Math.ceil(.8*b.days.length);
  return {label:b.label, obs:obs.length>=min?avg(obs):null, normal:ref.length>=min?avg(ref):null, n:obs.length, expected:b.days.length, refN:ref.length};
 });
}
function mount(el,{entries,ids,r,Data,C,UI,near,favs,recents}){
 const query=el.querySelector('#tcStation'), hits=el.querySelector('#tcHits'), list=el.querySelector('#tcList');
 const current=[...new Set(ids)].slice(0,4); let searchSeq=0, chart=null;
 const esc=C.esc;
 const labels=()=>list.innerHTML=current.map(x=>'<button type="button" class="tbtn" data-remove="'+esc(x)+'">'+esc(x)+' ×</button>').join(' ')||'No stations selected';
 const add=id=>{if(!current.includes(id)&&current.length<4)current.push(id);labels();};
 el.querySelector('#tcSaved').innerHTML=[...new Set([...favs,...recents])].slice(0,14).map(x=>'<button type="button" class="tbtn" data-add="'+esc(x)+'">'+esc(x)+'</button>').join(' ');
 el.addEventListener('click',ev=>{const a=ev.target.closest('[data-add]'), b=ev.target.closest('[data-remove]');if(a)add(a.dataset.add);if(b){current.splice(current.indexOf(b.dataset.remove),1);labels();}});
 query.oninput=async()=>{
  const seq=++searchSeq,q=query.value.trim(), target=root.StationPlaceSearch?.parse(q); if(!q){hits.innerHTML='';return;}
  let a=Data.Stations.search(q,8), cls=Data.classifyId(q);
  if(target){hits.textContent='Finding stations…';try{const p=await root.StationPlaceSearch.lookup(target,Data.getText);a=p?near(p):[];}catch{a=[];}}
  else if(cls.kind==='metar'&&!a.some(s=>s.id===cls.id))a.push({id:cls.id,name:'Use identifier'});
  if(seq!==searchSeq)return;
  hits.innerHTML=a.slice(0,8).map(s=>'<button type="button" class="tbtn" data-add="'+esc(s.id)+'">'+esc(s.id+' '+s.name)+'</button>').join(' ')||'No matching station.';
 };
 labels();
 const kind=el.querySelector('#tcKind'), metric=el.querySelector('#tcMetric'), date=el.querySelector('#tcDate'), out=el.querySelector('#tcOut'), status=el.querySelector('#tcStatus');
 const today=new Date();today.setDate(today.getDate()-1);date.value=localStorage.getItem('sc-tc-date')||iso(today);kind.value=localStorage.getItem('sc-tc-kind')||'last30';metric.value=localStorage.getItem('sc-tc-metric')||'T';
 function draw(){
  const bins=scope(kind.value,date.value);if(!bins.length)return;
  if (!entries.length) return;
  chart?.dispose();chart=null;
  const pairs=entries.map(e=>[e.id,compute(e,bins,metric.value)]), fig=el.querySelector('#tcChart'), colors=['#3594d1','#ed7336','#5caa70','#9b64c4'];
  const unit=()=>metric.value==='W'?C.sU():C.tU(), num=x=>x==null?null:metric.value==='W'?C.cS(x):C.cT(x);
  const series=pairs.flatMap(([id,a],ix)=>['obs','normal'].map(k=>({name:id+(k==='obs'?' observed':' 1991–2020 ref.'),type:'line',showSymbol:bins.length<=24,connectNulls:false,itemStyle:{color:colors[ix]},lineStyle:{type:k==='obs'?'solid':'dashed',color:colors[ix]},data:a.map(v=>num(v[k]))})));
  if(root.echarts&&fig.clientWidth){chart=root.echarts.init(fig);chart.setOption({grid:{top:66,right:20,left:56,bottom:44},legend:{type:'scroll'},tooltip:{trigger:'axis',valueFormatter:x=>Number.isFinite(x)?x.toFixed(1)+' '+unit():'—'},xAxis:{type:'category',data:bins.map(x=>x.label)},yAxis:{type:'value',scale:true,name:unit()},series});}
  const fmt=v=>v==null?'—':metric.value==='W'?C.fS(v,0):C.fT(v,1);
  out.innerHTML='<div class="dt-wrap tall"><table class="dt"><thead><tr><th>Local time</th>'+pairs.map(([id])=>'<th>'+esc(id)+' observed / reference</th>').join('')+'</tr></thead><tbody>'+bins.map((b,i)=>'<tr><th scope="row">'+b.label+'</th>'+pairs.map(([,a])=>'<td>'+fmt(a[i].obs)+' / '+fmt(a[i].normal)+(a[i].expected>1?' <small>('+a[i].n+'/'+a[i].expected+' observed days)</small>':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  status.textContent=entries.length<2?'Choose at least two stations to compare.':pairs.some(([,a])=>a.some(x=>x.normal!=null))?'Reference values require at least 15 calendar-year samples per hour or day.':'No 1991–2020 reference reached 15 matching calendar-year samples in the loaded record.';
 }
 el.querySelector('#tcGo').onclick=()=>{
  if(current.length<2){status.textContent='Choose at least two stations.';return;}
  if(!scope(kind.value,date.value).length){status.textContent='Choose a valid date.';return;}
  localStorage.setItem('sc-tc-date',date.value);localStorage.setItem('sc-tc-kind',kind.value);localStorage.setItem('sc-tc-metric',metric.value);localStorage.setItem('sc-tc-open','1');
  const y=+date.value.slice(0,4), start=kind.value==='last30'?+scope(kind.value,date.value)[0].label.slice(0,4):y;
  if(current.join(',')!==ids.join(',')||start<r.y0||y>r.y1 || r.y0>1991){
    const url=UI.compareLink(current,r.month,[Math.min(1991,start,r.y0),Math.max(2020,y,r.y1)]);
    if(url!==location.hash){UI.go(url);return;}
  }
  draw();
 };
 if(localStorage.getItem('sc-tc-open')==='1'&&entries.length>1)requestAnimationFrame(()=>{if(el.isConnected){el.open=true;draw();}});
}
const html='<details id="tcBox" class="method"><summary>Compare observations by date</summary><div><p>Compare observations and a 1991–2020 reference on one scale. Daily wind and dew point require at least 18 available hours. In hourly view, High and Low show hourly temperature. Times are each airport’s local clock: aligned by local hour or calendar date, not by simultaneous UTC instant. The last 30 days include the chosen ending date. Annual view groups days by month; monthly points need 80% daily coverage.</p><div class="ctl"><label class="tsel">Find station <input type="search" placeholder="City, ST, airport, or ID" id="tcStation"></label></div><div id="tcHits"></div><p>Saved and recent: <span id="tcSaved"></span></p><p>Selected (up to four): <span id="tcList"></span></p><div class="ctl"><label class="tsel">Range <select id="tcKind"><option value="day">Day: hourly</option><option value="last30">Last 30 days</option><option value="month">Calendar month</option><option value="year">Calendar year</option></select></label><label class="tsel">Measure <select id="tcMetric"><option value="T">Temperature</option><option value="high">Daily high</option><option value="low">Daily low</option><option value="Td">Dew point</option><option value="W">Wind speed</option></select></label><label class="tsel">Date <input type="date" id="tcDate"></label><button class="primary" type="button" id="tcGo">Run comparison</button></div><p id="tcStatus" aria-live="polite"></p><div id="tcChart" style="height:360px"></div><div id="tcOut"></div></div></details>';
const api={scope,compute,mount,html};if(typeof module!=='undefined')module.exports=api;else root.StationTimeCompare=api;
})(globalThis);

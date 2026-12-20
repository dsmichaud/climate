(()=>{
'use strict';
const panel=document.getElementById('nwsPanel');
if(!panel)return;
const api='https://mesonet.agron.iastate.edu/api/1/', hour=3600000;
const eastern=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const wallHour=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});
// The station grid uses wall hours. Use the first occurrence in fall and 03:00 for a skipped spring hour.
function utc(t){
 for(const offset of [4,5])if(+wallHour.format(t+offset*hour)===new Date(t).getUTCHours())return t+offset*hour;
 return Math.floor(t/hour)*hour+5*hour;
}
const labels={AFD:'Forecast discussion',SFD:'Forecast discussion',WSW:'Winter weather',NPW:'Non-precipitation message',HLS:'Hurricane local statement',CFW:'Coastal flooding',FFW:'Flash flood warning',FLW:'Flood warning',SVR:'Severe thunderstorm warning',TOR:'Tornado warning',SPS:'Special weather statement',TCP:'Tropical advisory',TCD:'Tropical discussion'};
const offices={KGYX:'Gray / Portland',KBOX:'Boston',KNHC:'Hurricane Center',KBTV:'Burlington',KALY:'Albany'};
const texts=new Map(),days=new Map();
let catalog,state,delay,version=0;
panel.innerHTML=`<details><summary>National Weather Service · <span id="nwCount"></span></summary>
<div class="nwBody">
<p>Historical discussions, warnings and updates through the replay clock. <span id="nwLead">Includes a 24-hour lead-in.</span> Times use archive timestamps or a later WMO header when available. Archive coverage varies. These are not current alerts.</p>
<div class="nwControls"><label>Office<select id="nwOffice"></select></label><label>Products<select id="nwType"><option value="">All products</option><option value="discussion">Discussions</option><option value="message">Warnings &amp; statements</option></select></label></div>
<p id="nwStatus" role="status"></p>
<label id="nwChoices">Bulletins · newest first<select id="nwList"></select></label>
<div class="nwControls"><strong id="nwTime"></strong><a target="_blank" rel="noopener" id="nwSource">IEM archive ↗</a><button id="nwReady" hidden>Read latest saved text</button><button id="nwRetry" hidden>Retry</button></div>
<pre id="nwText"></pre></div></details>`;
const el=id=>panel.querySelector('#nw'+id), box=panel.querySelector('details'),office=el('Office'),kind=el('Type'),list=el('List'),body=el('Text'),retry=el('Retry');
function parse(id){
 if(!/^\d{12}-K[A-Z]{3}-[A-Z0-9]+-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(id))return;
 const [d,cc,,pil]=id.split('-'),code=pil.slice(0,3);
 if(!Object.hasOwn(labels,code))return;
 return {id,cc,pil,code,t:Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6,8),+d.slice(8,10),+d.slice(10))};
}
function adjust(r){
 const m=texts.get(r.id)?.match(/\b[A-Z]{4}\d{1,2}\s+[A-Z]{4}\s+(\d\d)(\d\d)(\d\d)\b/);
 if(!m)return;
 const d=new Date(r.t);
 for(const delta of [0,1]){
  const stamp=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+delta,+m[2],+m[3]);
  if(new Date(stamp).getUTCDate()===+m[1]&&stamp>r.t){r.t=stamp;break}
 }
}
async function get(path,json=false){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
 try{
  const res=await fetch(path,{signal:controller.signal});
  if(!res.ok)throw Error(res.status);
  if(json)return await res.json();
  const text=await res.text();
  if(!text.trim()||/<html/i.test(text))throw Error('Invalid text');
  return text.trim();
 }finally{clearTimeout(timeout)}
}
async function populate(s){
 s.loading=true;s.failed=0;render();
 try{
  if(s.custom){
   const queue=[];
   for(let t=Math.floor(s.start/86400000)*86400000;t<=s.end;t+=86400000)
    queue.push(s.cc+'&date='+new Date(t).toISOString().slice(0,10));
   const total=queue.length;
   s.rows=[];
   async function worker(){
    while(queue.length&&state===s){
     const key=queue.shift();
     try{
      if(!days.has(key)){
       const result=await get(api+'nws/afos/list.json?cccc='+key,true);
       days.set(key,result.data.map(x=>parse(x.product_id)).filter(Boolean));
      }
      s.rows.push(...days.get(key));
     }catch{s.failed++}
     if(state===s){s.done=(s.done||0)+1;s.total=total;render()}
    }
   }
   s.done=0;
   await Promise.all([worker(),worker()]);
  }else{
   catalog ||= await get('briefings.json',true);
   for(const [id,text] of Object.entries(catalog.texts))texts.set(id,text);
   s.rows=catalog[s.id].map(parse).filter(Boolean);
  }
  s.rows.forEach(adjust);
 }catch{s.failed++}
 if(state===s){s.loading=false;render()}
}
function display(r,v){
 if(version!==v||!box.open)return;
 if(!texts.has(r.id)){
  body.textContent='Retrieving original bulletin…';
  get(api+'nwstext/'+r.id).then(text=>{
   texts.set(r.id,text);
   adjust(r);if(version===v)render(r.id)
  }).catch(()=>{
   if(version===v){body.textContent='Text unavailable here. Try the IEM archive link or retry.';retry.hidden=false}
  });
  return;
 }
 body.textContent=texts.get(r.id).replace(/[\x00-\x08\x0b-\x1f]/g,'');
 body.scrollTop=0;
}
function render(pin){
 const s=state,v=++version;
 clearTimeout(delay);
 const rows=s.rows.filter(r=>r.t>=s.start&&r.t<=s.now&&(!office.value||office.value===r.cc)&&
 (!kind.value||kind.value===(['SFD','AFD','TCD'].includes(r.code)?'discussion':'message'))).sort((a,b)=>b.t-a.t);
 const title=r=>eastern.format(r.t)+' · '+r.pil+' · '+labels[r.code];
 el('Count').textContent=s.custom&&!s.requested?'Load discussions & warnings':s.loading?'Loading archive…':rows.length?rows.length+' bulletins · '+title(rows[0]):s.failed?'Archive incomplete':'No matching bulletins yet';
 body.textContent='';el('Time').textContent='';el('Source').hidden=true;retry.hidden=!s.failed||s.loading;
 el('Status').textContent=s.loading?'Checking archive'+(s.total?' · '+s.done+' of '+s.total+' UTC dates':'')+'…':s.failed?'Archive incomplete. Some dates could not be loaded.':!rows.length?'No matching products through this hour. Try another office or move forward.':'';
 el('Choices').hidden=!rows.length;
 el('Ready').hidden=true;
 list.replaceChildren();
 if(!box.open||!rows.length)return;
 for(const r of rows)list.add(new Option(title(r),r.id));
 const r=rows.find(x=>x.id===(pin||s.pin))||rows[0];
 if(s.pin!==r.id)s.pin=null;
 list.value=r.id;
 const ready=rows.find(x=>texts.has(x.id));
 if(ready&&!texts.has(r.id)){
  el('Ready').hidden=false;
  el('Ready').onclick=()=>{s.pause();s.pin=ready.id;render()};
 }
 el('Time').textContent=title(r)+' · '+new Date(r.t).toISOString().slice(11,16)+' UTC';
 if(!s.legacy){
  el('Source').href='https://mesonet.agron.iastate.edu/p.php?pid='+r.id;
  el('Source').hidden=false;
 }
 if(texts.has(r.id))display(r,v);
 else if(!s.loading){body.textContent='Loading…';delay=setTimeout(()=>display(r,v),600)}
}
function start(e,pause,docs){
 window.StormImages?.start(e,pause);
 box.open=false;kind.value='';el('Lead').hidden=!!docs;
 const custom=e.id==='custom'||!!e.onDemand;
 office.replaceChildren();
 if(!custom)office.add(new Option('All offices',''));
 for(const cc of (custom?['KGYX','KBOX','KBTV','KALY','KNHC']:e.id==='bob'?['KGYX','KBOX','KNHC']:['KGYX','KBOX']))office.add(new Option(offices[cc],cc));
 const origin=Date.UTC(1993,2,7);
 const s=state={id:e.id,custom,pause,legacy:!!docs,cc:office.value,rows:[],now:0,start:docs?origin:utc(Date.parse(e.from))-24*hour,end:docs?Infinity:utc(Date.parse(e.to)+24*hour-60000)};
 if(docs){
  docs.forEach(([minute,key,text],i)=>{
   const cc={PWM:'KGYX',BOS:'KBOX'}[key.slice(0,3)],pil=key.slice(3),code=pil.slice(0,3),id='legacy'+i;
   if(cc&&Object.hasOwn(labels,code)){texts.set(id,text);s.rows.push({cc,pil,code,id,t:origin+minute*60000})}
  });
  render();
 }else if(!custom)populate(s);
 else render();
}
box.ontoggle=()=>{
 if(!state)return;
 if(box.open){
  state.pause();
  if(state.custom&&!state.requested){state.requested=true;populate(state);return}
 }
 render();
};
office.onchange=()=>{
 state.pin=null;
 if(state.custom){state={...state,cc:office.value,rows:[],total:0};populate(state)}
 else render();
};
kind.onchange=()=>{state.pin=null;render()};
list.onchange=()=>{state.pause();state.pin=list.value;render()};
retry.onclick=()=>state.failed?populate(state):render();
window.NwsReader={start,tick(t){
 if(!state)return;
 const now=state.legacy?t:utc(t);
 if(now!==state.now){state.now=now;window.StormImages?.tick(now);render()}
}};
})();

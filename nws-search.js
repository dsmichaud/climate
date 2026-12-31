/* Historical searches against Iowa Environmental Mesonet's NWS archives. */
const NwsSearch = (() => {
  'use strict';
  const DAY = 864e5, M = 'https://mesonet.agron.iastate.edu', J = 'https://iem.weather.im', cache = new Map(), state = new Map();
  const TYPES = { AFD:'Forecast discussions (AFD and historical SFD)', SPS:'Special Weather Statement', NPW:'Non-precipitation weather alerts', WSW:'Winter weather alerts', FLS:'Flood statements', FLW:'Flood warnings', FFA:'Flood watches', FFW:'Flash flood warnings', SVR:'Severe thunderstorm warnings', TOR:'Tornado warnings', SVS:'Severe weather updates', LSR:'Local Storm Reports', CFW:'Coastal flood alerts', HWO:'Hazardous Weather Outlook' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ymd = t => new Date(t).toISOString().slice(0,10);
  const pdate = s => {const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&ymd(t)===s?t:NaN;};
  const fdate = (t,tz,clock) => Number.isFinite(t) ? new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'short',day:'numeric',year:'numeric',...(clock?{hour:'numeric',minute:'2-digit',timeZoneName:'short'}:{})}).format(t) : 'Unknown';
  const ext = (href,label) => '<a target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+esc(label)+'</a>';
  const api = (path,items) => (/^\/json\//.test(path)?J:M)+path+'?'+new URLSearchParams(items);
  const utc = t => new Date(t).toISOString().slice(0,16)+'Z';
  const today = meta => ymd(stationDay(Date.now(),tzOf(meta)));
  const norm = s => String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
  function request(path,{json=false,signal}={}) {
    const old=cache.get(path);
    if(old&&Date.now()-old.at<15*60e3)return Promise.resolve(old.value);
    return Data.getText(path,{signal,timeout:26000,retries:1}).then(s=>{
      const value=json?JSON.parse(s):s;
      if(cache.size>=100)cache.delete(cache.keys().next().value);
      cache.set(path,{at:Date.now(),value});return value;
    });
  }
  const tzOf = meta => meta.tz||'Etc/UTC';
  function bounds(meta,from,to) {
    const lo = pdate(from), hi = pdate(to)+DAY, tz=tzOf(meta);
    const local = t => { const d=new Date(t);return Data.localMidnightUTC(tz,d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()); };
    if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo)throw Error('Enter a valid date range, with the end on or after the start.');
    if(to>today(meta))throw Error('Choose an end date no later than today.');
    return {lo,hi,a:local(lo),b:local(hi),tz};
  }
  const pointNum = v => (+v).toFixed(4);
  function stationDay(t,tz) {
    const p=Object.fromEntries(new Intl.DateTimeFormat('en',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(t).map(x=>[x.type,x.value]));
    return Date.UTC(+p.year,+p.month-1,+p.day);
  }
  function vtecSource(e) {
    const y=/[?&]year=(\d{4})(?:&|$)/.exec(e.url||'')?.[1];
    if(!y||!/^K?[A-Z0-9]{3}$/.test(e.wfo||'')||!/^[A-Z]{2}$/.test(e.phenomena||'')||!/^[A-Z]$/.test(e.significance||'')||!/^\d{1,4}$/.test(e.eventid??''))return null;
    return api('/vtec/',{year:y,wfo:'K'+e.wfo.slice(-3),phenomena:e.phenomena,significance:e.significance,eventid:String(e.eventid).padStart(4,'0')});
  }
  function filterAlerts(events,r,level,query) {
    const map=new Map(), words=norm(query).split(' ').filter(Boolean);
    for(const e of events){
      if(!e?.name||level&&e.significance!==level||words.some(w=>!norm(e.name).includes(w)))continue;
      const start=Date.parse(e.issue), end=Date.parse(e.expire), src=vtecSource(e);
      if(!Number.isFinite(start)||!Number.isFinite(end)||!src)continue;
      // A watch can be upgraded before its original effective start. Retain it if the
      // archive's scheduled start or its early ending falls inside the date range.
      const slot=end>start;
      if(slot?start>=r.b||end<=r.a:!([start,end].some(t=>t>=r.a&&t<r.b)))continue;
      const key=src, old=map.get(key);
      const zone=String(e.ugc||'').trim();
      if(!old)map.set(key,{name:e.name,start,end,src,slots:[{start,end,slot,zone}]});
      else if(!old.slots.some(s=>s.zone===zone&&s.start===start&&s.end===end)){
        old.slots.push({start,end,slot,zone});old.start=Math.min(old.start,start);old.end=Math.max(old.end,end);
      }
    }
    return [...map.values()].sort((a,b)=>b.start-a.start||a.name.localeCompare(b.name));
  }
  async function searchAlerts(meta,r,kind,name,signal) {
    if(r.hi-r.lo>366*DAY*30)throw Error('Keep each alert search to 30 years or less.');
    const q=api('/json/vtec_events_bypoint.py',{lat:pointNum(meta.lat),lon:pointNum(meta.lon),sdate:ymd(r.lo-10*DAY),edate:ymd(r.hi+DAY)});
    const data=await request(q,{json:true,signal});
    if(!Array.isArray(data.events))throw Error('The warning index did not return an event list.');
    return filterAlerts(data.events,r,kind,name);
  }

  function parseProduct(raw,pil,lo,hi) {
    const s=raw.replace(/\r/g,'');
    if(s.trim()==='ERROR: Could not Find: '+pil)return [];
    if(/^\s*<(?:!DOCTYPE|html)/i.test(s))throw Error('Unexpected archive response.');
    const re=new RegExp('^([A-Z]{4}\\d{2})[ \\t]+([A-Z0-9]{4})[ \\t]+(\\d{2})(\\d{2})(\\d{2})(?:[ \\t]+([A-Z]{3}))?[ \\t]*'+(pil.startsWith('SFD')?'$':'\\n'+pil+'[ \\t]*$'),'gm');
    const h=[...s.matchAll(re)], d=new Date(lo), out=[];
    if(!h.length&&s.replace(/[\x00-\x1f]/g,'').trim())throw Error('The returned archive text could not be read.');
    for(let i=0;i<h.length;i++){
      const row=h[i], dd=+row[3];
      for(let k=0;k<=1;k++){
        const at=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+k,dd,+row[4],+row[5]);
        if(at<lo||at>=hi||new Date(at).getUTCDate()!==dd)continue;
        const text=s.slice(row.index,h[i+1]?.index??s.length).split(/[\x01\x03]/)[0].trim();
        const id=new Date(at).toISOString().replace(/[-:T]/g,'').slice(0,12)+'-'+row[2]+'-'+row[1]+'-'+pil+(row[6]?'-'+row[6]:'');
        out.push({at,id,text,pil}); break;
      }
    }
    return out;
  }
  const MAX_TEXT_DAYS=5*366, TEXT_LIMIT=1000;
  async function searchText(meta,r,type,phrase,signal,onProgress=()=>{}) {
    if(r.hi-r.lo>MAX_TEXT_DAYS*DAY)throw Error('Keep each text search to about five years or less.');
    if(!Object.hasOwn(TYPES,type))throw Error('Choose an NWS product.');
    const val=await request('https://api.weather.gov/points/'+pointNum(meta.lat)+','+pointNum(meta.lon),{json:true,signal});
    const office=val.properties?.gridId?.toUpperCase(), pil=type+office;
    if(!/^[A-Z0-9]{3}$/.test(office||''))throw Error('Could not determine the current NWS office for this station.');
    const legacy=r.a<Date.UTC(2001,0,1)?({GYX:'PWM',BOX:'BOS'})[office]:null;
    const pils=type==='AFD'?[pil,'SFD'+office,...(legacy?['SFD'+legacy]:[])]:[pil];
    const rows=[], failed=[], chunks=[], needle=norm(phrase);
    // IEM accepts much longer intervals. Keep the text windows short so a WMO
    // day/hour header has at most one possible date and response sizes stay small.
    for(let a=r.a;a<r.b;a+=16*DAY)for(const id of pils)chunks.push([a,Math.min(r.b,a+16*DAY),id]);
    let next=0,done=0,scanned=0;
    const check=()=>{if(signal?.aborted)throw signal.reason||new DOMException('Search canceled','AbortError');};
    async function visit(a,b,pil){
      check();
      const q={pil,fmt:'text',sdate:utc(a),edate:utc(b),limit:String(TEXT_LIMIT),order:'asc'};
      let records;
      try{records=parseProduct(await request(api('/cgi-bin/afos/retrieve.py',q),{signal}),pil,a,b);}
      catch(e){check();failed.push({a,b,pil,limit:false});return;}
      check();
      if(records.length>=TEXT_LIMIT&&b-a>DAY){
        const mid=Math.floor((a+b)/120000)*60000;
        await visit(a,mid,pil);await visit(mid,b,pil);return;
      }
      if(records.length>=TEXT_LIMIT)failed.push({a,b,pil,limit:true});
      scanned+=records.length;
      for(const x of records)if(norm(x.text).includes(needle))rows.push(x);
    }
    await Promise.all(Array.from({length:Math.min(3,chunks.length)},async()=>{
      while(next<chunks.length){
        const [a,b,pil]=chunks[next++];await visit(a,b,pil);onProgress(++done,chunks.length);
      }
    }));
    return {rows:[...new Map(rows.map(x=>[x.at+'|'+norm(x.text.split('\n').slice(1).filter(l=>l.trim()!==x.pil).join(' ')),x])).values()].sort((a,b)=>b.at-a.at),failed:failed.sort((a,b)=>a.a-b.a),office,scanned};
  }

  function replayUrl(meta,t,nDays,view) {
    const d=new Date(t), y=d.getUTCFullYear(), m=d.getUTCMonth()+1, dd=d.getUTCDate();
    const endY=new Date(t+(nDays-1)*DAY).getUTCFullYear(), period=UI.state.period;
    const pass=period&&y>=period[0]&&endY<=period[1]?undefined:[y,endY];
    const route=view==='h'?'h/'+[y,m,dd].join('/'):'region/'+[y,m,dd,nDays].join('/');
    return UI.link(route,meta.id,pass)+'?replay=1';
  }
  function replayWindows(a,b,tz) {
    const from=stationDay(Math.min(a,b),tz);
    // Expiry is exclusive, so midnight does not add a spurious extra day.
    const through=stationDay(Math.max(Math.max(a,b)-1,Math.min(a,b)),tz);
    const out=[];
    for(let t=from;t<=through;t+=7*DAY)out.push({t,n:Math.min(7,(through-t)/DAY+1)});
    return out;
  }
  function productText(text,query) {
    const chunks=norm(query).split(' ').map(t=>t.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&'));
    if(!chunks.length)return esc(text);
    const re=new RegExp(chunks.join('\\s+'),'gi');
    let out='',last=0;
    for(const m of text.matchAll(re)){
      out+=esc(text.slice(last,m.index))+'<mark>'+esc(m[0])+'</mark>';last=m.index+m[0].length;
    }
    return out+esc(text.slice(last));
  }
  const options = Object.entries(TYPES).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
  function panel(meta, selected, length=1) {
    const d=stationDay(Date.now(),tzOf(meta)), y=new Date(d).getUTCFullYear(), max=today(meta);
    const focus=/^\d{4}-\d{2}-\d{2}$/.test(selected||'')&&selected>='1983-01-01'&&selected<=max?selected:null;
    const end=focus?ymd(Date.parse(focus+'T00:00:00Z')+(Math.max(1,Math.min(7,length))-1)*DAY):max;
    const dates=(from)=>'<label>From <input name="from" type="date" min="1983-01-01" max="'+max+'" value="'+(focus||from)+'" required></label><label>Through <input name="to" type="date" min="1983-01-01" max="'+max+'" value="'+(end<max?end:max)+'" required></label>';
    const formA='<form class="nws-form" data-nws-mode="alerts"><div class="ctl">'+dates((y-4)+'-01-01')+
      '<label>Product type <select name="level"><option value="">All alerts</option><option value="W">Warnings</option><option value="A">Watches</option><option value="Y">Advisories</option></select></label>'+
      '<label>Alert name <input name="name" type="search" placeholder="e.g. High Wind Warning" maxlength="65"></label><button type="submit" class="tbtn">Find events</button></div>'+
      '<p class="muted">Search archived alerts at the station point. Archive coverage varies by year. Dates match the alert’s effective window, not when the product was issued. Point results can include county or zone alerts whose actual warning polygon missed the station.</p></form>';
    const formT='<form class="nws-form" data-nws-mode="text" hidden><div class="ctl">'+dates(ymd(d-13*DAY))+
      '<label>NWS product <select name="product">'+options+'</select></label>'+
      '<label>Text contains <input name="phrase" type="search" placeholder="e.g. damaging wind" maxlength="100" minlength="2" required></label><button type="submit" class="tbtn">Search text</button></div>'+
      '<p class="muted">Find literal phrases from the station’s current NWS office, ignoring case and line breaks. Forecast discussions include AFDs and historical SFDs, with Portland and Boston predecessor identifiers where applicable. Historical coverage varies. Search up to about five years in one pass. Longer searches can take a minute or more. These office products are not necessarily specific to the station.</p></form>';
    return '<details class="nws-search" data-nws-search data-nws-focus="'+(focus||'')+'"><summary><strong>NWS archive search</strong><small>Find alert events or search original product text</small></summary>'+
      '<div class="nws-content"><div class="seg nws-tabs" role="group" aria-label="Search mode"><button type="button" class="tbtn on" data-nws-tab="alerts" aria-pressed="true">Alert events</button>'+
      '<button type="button" class="tbtn" data-nws-tab="text" aria-pressed="false">Product text</button></div>'+formA+formT+'<p class="muted" data-nws-status role="status" aria-live="polite"></p><button type="button" class="tbtn" data-nws-cancel hidden>Cancel search</button><div data-nws-results></div></div></details>';
  }
  function results(container,rows,render,prefix='') {
    const show=25;
    const rep=(n)=>{
      container.innerHTML=prefix+'<ol class="nws-result-list">'+rows.slice(0,n).map(render).join('')+'</ol>'+
        (n<rows.length?'<button type="button" class="tbtn" data-nws-more>Show 25 more ('+n+' of '+rows.length+')</button>':'');
      const b=container.querySelector('[data-nws-more]');
      if(b)b.addEventListener('click',()=>{
        rep(n+show);
        const next=container.querySelectorAll('.nws-result-list > li')[n]?.querySelector('a,summary');
        if(next)next.focus();
      });
    };
    if(rows.length)rep(show);else container.innerHTML=prefix;
  }
  function renderAlert(x,meta,tz) {
    const slots=x.slots.map(s=>'<li>'+(s.zone?'<code>'+esc(s.zone)+'</code> · ':'')+
      (s.slot?esc(fdate(s.start,tz,true))+' to '+esc(fdate(s.end,tz,true)):
        'Scheduled '+esc(fdate(s.start,tz,true))+'; ended '+esc(fdate(s.end,tz,true))+' before the scheduled start')+'</li>').join('');
    const wins=replayWindows(x.start,x.end,tz), shown=wins.slice(0,12);
    const links=shown.map(({t,n})=>'<a href="'+esc(replayUrl(meta,t,n))+'">'+(shown.length===1?'Open Event Replay':'Replay '+ymd(t)+' ('+n+'d)')+'</a>').join(' · ');
    return '<li><h4>'+esc(x.name)+'</h4><ul class="nws-slots">'+slots+'</ul><p>'+links+
      (wins.length>shown.length?' <span class="muted">First 12 replay windows shown.</span>':'')+' · '+ext(x.src,'NWS text and updates in IEM')+'</p></li>';
  }
  function renderText(x,meta,tz,phrase) {
    const day=stationDay(x.at,tz);
    return '<li><h4>'+esc(fdate(x.at,tz,true))+' · '+esc(x.pil)+'</h4><p><a href="'+esc(replayUrl(meta,day,1,'h'))+'">Open Event Replay</a> · '+
      ext(x.pil.startsWith('SFD')?api('/wx/afos/p.php',{pil:x.pil,e:x.id.slice(0,12)}):api('/p.php',{pid:x.id}),'Original NWS text')+'</p><details><summary>Read and highlight matches</summary><pre>'+productText(x.text,phrase)+'</pre></details></li>';
  }
  function mount(root,meta) {
    if(!root||!meta)return;
    for(const one of root.querySelectorAll('[data-nws-search]:not([data-nws-bound])')){
      one.dataset.nwsBound='1';
      const key=[meta.id,one.dataset.nwsFocus,one.querySelector('input[name=to]')?.value||''].join('|'), options=state.get(key)??{}, st=one.querySelector('[data-nws-status]'), out=one.querySelector('[data-nws-results]');
      const forms=[...one.querySelectorAll('form')], buttons=[...one.querySelectorAll('[data-nws-tab]')];
      const setStatus=s=>st.textContent=s, cancel=one.querySelector('[data-nws-cancel]');
      let controller=null, ticket=0;
      cancel.addEventListener('click',()=>{++ticket;controller?.abort();cancel.hidden=true;for(const f of forms)f.querySelector('button').disabled=false;setStatus('Search canceled.');});
      const switchMode=(mode)=>{
        options.mode=mode;state.set(key,options);++ticket;controller?.abort();cancel.hidden=true;
        for(const f of forms){f.hidden=f.dataset.nwsMode!==mode;f.querySelector('button').disabled=false;}
        for(const b of buttons){b.classList.toggle('on',b.dataset.nwsTab===mode);b.setAttribute('aria-pressed',String(b.dataset.nwsTab===mode));}
        out.innerHTML='';setStatus('');
        if(options.last?.[mode])show(options.last[mode],mode);
      };
      const show=(x,mode)=>{
        const more=x.failed?.length?' Partial results: '+x.failed.length+' archive interval'+(x.failed.length===1?' was':'s were')+' unavailable or incomplete.':'';
        const kind=mode==='alerts'?'alert events':'matching NWS products'+(x.office?' · '+x.office:'');
        const summary=x.rows.length?x.rows.length+' '+kind+'.':x.failed?.length?'No matches in the intervals that loaded.':'No '+(mode==='alerts'?'matching ':'')+kind+' found in the archive.';
        setStatus(summary+(mode==='text'&&Number.isFinite(x.scanned)?' '+x.scanned.toLocaleString()+' products checked.':'')+more);
        const partial=x.failed?.length?'<details class="nws-partial"><summary>See missing intervals (UTC)</summary><ul>'+
          x.failed.map(({a,b,pil,limit})=>'<li>'+esc((pil?pil+' · ':'')+utc(a)+' to '+utc(b)+' (end exclusive)'+(limit?' · result limit reached':''))+'</li>').join('')+'</ul></details>':'';
        results(out,x.rows,y=>mode==='alerts'?renderAlert(y,meta,x.tz):renderText(y,meta,x.tz,x.phrase),partial);
      };
      if((Data.Stations.get(meta.id)?.country||'US')!=='US'||meta.kind!=='metar'||!Number.isFinite(meta.lat)||!Number.isFinite(meta.lon)){
        one.querySelector('.nws-content').textContent='NWS archive searches are available for U.S. airport weather stations.';continue;
      }
      for(const b of buttons)b.addEventListener('click',()=>switchMode(b.dataset.nwsTab));
      for(const f of forms){
        const mode=f.dataset.nwsMode;
        for(const [field,value] of Object.entries(options[mode]||{})){
          if(f.elements.namedItem(field))f.elements.namedItem(field).value=value;
        }
        f.addEventListener('submit',async ev=>{
          ev.preventDefault();const data=Object.fromEntries(new FormData(f)), btn=f.querySelector('button');
          options[mode]=data;state.set(key,options);controller?.abort();controller=new AbortController();const signal=controller.signal,id=++ticket;
          const live=()=>id===ticket&&one.isConnected;
          out.innerHTML='';setStatus('Searching the Iowa Environmental Mesonet archive…');btn.disabled=true;cancel.hidden=false;
          try{
            const r=bounds(meta,data.from,data.to), phrase=String(data.phrase||'').trim();
            if(mode==='text'&&phrase.length<2)throw Error('Enter at least two characters for the phrase.');
            const found=mode==='alerts'?{rows:await searchAlerts(meta,r,data.level,data.name,signal)}:await searchText(meta,r,data.product,phrase,signal,(n,total)=>{if(live())setStatus('Searching the archive… '+n+' of '+total+' intervals checked.');});
            if(!live())return;const result={...found,tz:r.tz,phrase};
            (options.last??={})[mode]=result;show(result,mode);
          }catch(e){if(live())setStatus(e.status||e.name==='TypeError'?'The archive is unavailable right now. Try a shorter date range or retry later.':String(e.message||'The search did not finish.').slice(0,180));}
          finally{if(live()){btn.disabled=false;cancel.hidden=true;}}
        });
      }
      switchMode(options.mode||'alerts');
    }
  }
  return {panel,mount,test:{filterAlerts,parseProduct,replayWindows,productText,searchText}};
})();
if(typeof module!=='undefined')module.exports=NwsSearch;

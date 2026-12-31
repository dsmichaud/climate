(()=>{
  'use strict';
  const endpoint='https://visits.station-climate.workers.dev/counts';
  const $=s=>document.querySelector(s),onMap=location.pathname.endsWith('/visitors/')||location.pathname.endsWith('/visitors/index.html');
  const home=$('#traffic-total'),format=n=>n.toLocaleString('en-US');
  const ids='sc:visitor:v2',first='sc:visitor:v1',skip='sc:visitor:skip';
  let rows=[],key='views',seq=0;
  function optedOut(){
    try{return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||!!localStorage.getItem(skip)}catch{return true}
  }
  function token(){
    if(!endpoint||optedOut())return '';
    try{
      const known=localStorage.getItem(first);   // the first counter had this browser, so it is not a new one
      if(known)return known+' earlier';
      let id=localStorage.getItem(ids);
      if(!id){id=crypto.randomUUID();localStorage.setItem(ids,id)}
      return id;
    }catch{return ''}
  }
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  const country=c=>c==='ZZ'?'Unknown':names.of(c);
  // The two maps: U.S. states, and countries with the states added up.
  const STATES='Alabama AL,Alaska AK,Arizona AZ,Arkansas AR,California CA,Colorado CO,Connecticut CT,Delaware DE,District of Columbia DC,Florida FL,Georgia GA,Hawaii HI,Idaho ID,Illinois IL,Indiana IN,Iowa IA,Kansas KS,Kentucky KY,Louisiana LA,Maine ME,Maryland MD,Massachusetts MA,Michigan MI,Minnesota MN,Mississippi MS,Missouri MO,Montana MT,Nebraska NE,Nevada NV,New Hampshire NH,New Jersey NJ,New Mexico NM,New York NY,North Carolina NC,North Dakota ND,Ohio OH,Oklahoma OK,Oregon OR,Pennsylvania PA,Rhode Island RI,South Carolina SC,South Dakota SD,Tennessee TN,Texas TX,Utah UT,Vermont VT,Virginia VA,Washington WA,West Virginia WV,Wisconsin WI,Wyoming WY';
  const state=Object.fromEntries(STATES.split(',').map(s=>[s.slice(-2),s.slice(0,-3)]));
  const places=[
    {box:'#states',file:'./states.svg',mark:'state',name:c=>state[c]||'State unknown',none:'No visits placed in a state yet.',
      rows:data=>data.filter(r=>r.country==='US').map(r=>({...r,code:r.state}))},
    {box:'#world',file:'./world.svg',mark:'iso',name:country,none:'No visits yet.',rows:data=>{
      const by={};
      for(const r of data){const t=by[r.country]??={code:r.country,views:0,visitors:0};t.views+=r.views;t.visitors+=r.visitors}
      return Object.values(by);
    }}
  ];
  function show(data){
    const views=data.reduce((s,r)=>s+r.views,0),unique=data.reduce((s,r)=>s+r.visitors,0);
    const since=data.map(r=>r.first_day).sort()[0];
    const label=format(views)+' page views · '+format(unique)+' unique browsers'+(since?' · since '+since+' UTC':'');
    if(home)home.textContent=label;
    if(!onMap)return;
    $('#totals').textContent=label;
    for(const p of places){
      const list=p.rows(data).sort((a,b)=>b[key]-a[key]),body=$(p.box+' tbody'),top=Math.max(1,...list.filter(r=>r.code!=='ZZ').map(r=>r[key]));
      body.replaceChildren();
      if(!list.length)body.insertRow().append(Object.assign(document.createElement('td'),{colSpan:3,textContent:p.none,style:'text-align:left'}));
      for(const r of list){
        const tr=body.insertRow();
        for(const [i,v] of [p.name(r.code),format(r.views),format(r.visitors)].entries()){
          const td=document.createElement(i?'td':'th');td.textContent=v;tr.append(td);
        }
        const strength=Math.log1p(r[key])/Math.log1p(top);
        const text=p.name(r.code)+' · '+format(r.views)+' views · '+format(r.visitors)+' unique browsers';
        if(r.code)for(const el of document.querySelectorAll(p.box+' [data-'+p.mark+'="'+r.code+'"]')){
          el.style.fill=r[key]?'hsl(185 65% '+(82-57*strength)+'%)':'#e1e8ed';
          el.style.cursor='pointer';el.onclick=el.onmouseenter=()=>{$(p.box+' .detail').textContent=text};
        }
      }
    }
  }
  async function count(){
    if(!endpoint){
      if(onMap)$('#totals').textContent='Counting has not started. Earlier traffic is unavailable.';
      return;
    }
    const run=++seq,id=token();
    try{
      const res=await fetch(endpoint,{method:id?'POST':'GET',body:id||undefined,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(9000)});
      if(!res.ok)throw Error();
      const data=await res.json();
      if(run!==seq)return;
      if(!Array.isArray(data)||!data.every(r=>/^[A-Z]{2}$/.test(r.country)&&/^([A-Z]{2})?$/.test(r.state)&&Number.isInteger(r.views)&&Number.isInteger(r.visitors)))throw Error();
      rows=data;show(rows);
    }catch{if(run===seq&&(onMap||home))(onMap?$('#totals'):home).textContent='Traffic totals temporarily unavailable.'}
  }
  if(onMap){
    for(const p of places){
      const map=$(p.box+' .map');
      fetch(p.file).then(r=>r.text()).then(svg=>{
        const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
        if(doc.documentElement.localName==='svg'){map.replaceChildren(document.importNode(doc.documentElement,true));if(rows.length)show(rows)}
      }).catch(()=>{map.textContent='Map unavailable. See the totals below.'});
    }
    const buttons=[...document.querySelectorAll('[data-key]')];
    for(const b of buttons)b.onclick=()=>{key=b.dataset.key;buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(rows.length)show(rows)};
    const opt=$('#opt');
    const refresh=()=>{opt.textContent=optedOut()?(navigator.globalPrivacyControl||navigator.doNotTrack==="1"?"Disabled by browser":"Enable counting"):'Disable counting'};
    opt.onclick=()=>{try{if(optedOut())localStorage.removeItem(skip);else{localStorage.setItem(skip,'1');localStorage.removeItem(ids);localStorage.removeItem(first)}}catch{}refresh()};
    refresh();
  }
  if(endpoint){
    document.querySelectorAll('[data-traffic]').forEach(el=>el.hidden=false);
    let last=location.hash.split('?')[0]||'#/';
    addEventListener('hashchange',()=>{const next=location.hash.split('?')[0]||'#/';if(last!==next){last=next;count()}});
  }
  count();
})();

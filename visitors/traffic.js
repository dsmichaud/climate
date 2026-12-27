(()=>{
  'use strict';
  const endpoint='https://station-climate-counts.politenightingale1.chatgpt.site/counts';
  const $=s=>document.querySelector(s),map=$('#map'),onMap=location.pathname.endsWith('/visitors/')||location.pathname.endsWith('/visitors/index.html');
  const home=$('#traffic-total'),format=n=>n.toLocaleString('en-US');
  const ids='sc:visitor:v1',skip='sc:visitor:skip';
  let rows=[],key='views',seq=0;
  function optedOut(){
    try{return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||!!localStorage.getItem(skip)}catch{return true}
  }
  function token(){
    if(!endpoint||optedOut())return '';
    try{
      let id=localStorage.getItem(ids);
      if(!id){id=crypto.randomUUID();localStorage.setItem(ids,id)}
      return id;
    }catch{return ''}
  }
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  const country=c=>c==='ZZ'?'Unknown':names.of(c);
  function show(data){
    const views=data.reduce((s,r)=>s+r.views,0),unique=data.reduce((s,r)=>s+r.visitors,0);
    const first=data.map(r=>r.first_day).sort()[0];
    const label=format(views)+' page views · '+format(unique)+' unique browsers'+(first?' · since '+first+' UTC':'');
    if(home)home.textContent=label;
    if(!onMap)return;
    $('#totals').textContent=label;
    const top=Math.max(1,...data.map(r=>r[key]));
    $('tbody').replaceChildren();
    for(const r of [...data].sort((a,b)=>b[key]-a[key])){
      const tr=document.createElement('tr');
      for(const [i,v] of [country(r.country),format(r.views),format(r.visitors)].entries()){
        const td=document.createElement(i?'td':'th');td.textContent=v;tr.append(td);
      }
      $('tbody').append(tr);
      const strength=Math.log1p(r[key])/Math.log1p(top);
      const label=country(r.country)+' · '+format(r.views)+' views · '+format(r.visitors)+' unique browsers';
      for(const p of map.querySelectorAll('[data-iso="'+r.country+'"]')){
        p.style.fill=r[key]?'hsl(185 65% '+(82-57*strength)+'%)':'#e1e8ed';
        p.style.cursor='pointer';p.onclick=p.onmouseenter=()=>{$('#detail').textContent=label};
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
      if(!Array.isArray(data)||!data.every(r=>/^[A-Z]{2}$/.test(r.country)&&Number.isInteger(r.views)&&Number.isInteger(r.visitors)))throw Error();
      rows=data;show(rows);
    }catch{if(run===seq&&(onMap||home))(onMap?$('#totals'):home).textContent='Traffic totals temporarily unavailable.'}
  }
  if(onMap){
    fetch('./world.svg').then(r=>r.text()).then(svg=>{
      const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
      if(doc.documentElement.localName==='svg'){map.replaceChildren(document.importNode(doc.documentElement,true));if(rows.length)show(rows)}
    }).catch(()=>{map.textContent='Map unavailable. See country totals below.'});
    const buttons=[...document.querySelectorAll('[data-key]')];
    for(const b of buttons)b.onclick=()=>{key=b.dataset.key;buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(rows.length)show(rows)};
    const opt=$('#opt');
    const refresh=()=>{opt.textContent=optedOut()?(navigator.globalPrivacyControl||navigator.doNotTrack==="1"?"Disabled by browser":"Enable counting"):'Disable counting'};
    opt.onclick=()=>{try{if(optedOut())localStorage.removeItem(skip);else{localStorage.setItem(skip,'1');localStorage.removeItem(ids)}}catch{}refresh()};
    refresh();
  }
  if(endpoint){
    document.querySelectorAll('[data-traffic]').forEach(el=>el.hidden=false);
    let last=location.hash.split('?')[0]||'#/';
    addEventListener('hashchange',()=>{const next=location.hash.split('?')[0]||'#/';if(last!==next){last=next;count()}});
  }
  count();
})();

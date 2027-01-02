'use strict';
/* The bar and tabs shared by the event tools: the same ones the Events section has on the main site.
   <body data-tab> names the tab that is on, and a page without it gets the bar alone; data-tool marks a page that has its own airport picker. */
(()=>{
 const tabs=[['events','Overview'],['storms','Storms here'],['famous','Famous storms'],['find','Find days'],['analogs','Similar days']];
 const picker=()=>document.body.dataset.tool&&document.getElementById('station')?.value;
 const recent=()=>{try{const x=JSON.parse(localStorage.getItem('sc-recent')||'[]')[0];return typeof x==='string'?x:''}catch{return ''}};
 const station=()=>{const id=(picker()||new URLSearchParams(location.search).get('station')||recent()||'KPSM').toUpperCase();return /^[A-Z0-9]{3,4}$/.test(id)?id:'KPSM'};
 const route=page=>'../#/'+station()+'/1900-'+new Date().getFullYear()+'/'+page;
 const link=(text,page)=>{
  const a=document.createElement('a');a.textContent=text;a.href=page?route(page):'../';
  if(page)a.addEventListener('pointerdown',()=>{a.href=route(page)}),a.addEventListener('focus',()=>{a.href=route(page)});
  return a
 };
 const bar=document.createElement('div'),nav=document.createElement('nav'),brand=link('Station Climate');
 bar.className='ev-bar';brand.className='ev-brand';bar.append(brand);
 if(!document.body.dataset.tool)bar.append(link(globalThis.CityNames?.[station()]||station(),'now'));
 nav.className='ev-tabs';nav.setAttribute('aria-label','Events');
 for(const [page,name] of tabs){const a=link(name,page);if(page===document.body.dataset.tab)a.className='on';nav.append(a)}
 document.body.prepend(...document.body.dataset.tab?[bar,nav]:[bar])
})();

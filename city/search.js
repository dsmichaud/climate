// Finds city pages by name for the search box. The list is country/map.json, read when the box first opens.
(root=>{
 'use strict';
 // These two have no temperature record, so nightly.cjs writes no page for them.
 const NONE=new Set(['WASS1thr','WDSR1thr']);
 const plain=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[.'’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 let cities=[],asked=null;
 const set=list=>{cities=list.filter(c=>!NONE.has(c[0])).map(c=>({sid:c[0],name:c[1]+', '+c[2],key:plain(c[1]+' '+c[2])}))};
 /** Up to `most` cities where the words begin the name, or begin a later word of it. */
 function find(text,most=3){
  // "Portland, Maine" is looked up as "Portland, ME".
  const place=root.StationPlaceSearch?.parse(text),q=plain(place?place.city+' '+place.region:text);
  if(q.length<3)return [];
  const rank=c=>c.key.startsWith(q)?0:c.key.includes(' '+q)?1:2;
  return cities.map(c=>[rank(c),c]).filter(x=>x[0]<2).sort((a,b)=>a[0]-b[0]||(a[1].name<b[1].name?-1:1)).slice(0,most).map(([,c])=>({t:c.name,sub:'City normals and records',go:'city/?city='+c.sid}));
 }
 /** The same list with matching cities under its first line, so that Enter still opens what it did. */
 const add=(list,text)=>{const found=find(text);return found.length?[...list.slice(0,1),...found,...list.slice(1)].slice(0,12):list};
 const load=()=>asked||=fetch('country/map.json',{signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(x=>set(x.cities)).catch(()=>{asked=null});
 root.CitySearch={set,find,add,load};
})(typeof globalThis==='undefined'?window:globalThis);

import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../station-place-search.js');
const P=globalThis.StationPlaceSearch;
assert.deepEqual(P.parse(' Durham, NH '),{city:'Durham',region:'NH',admin:'New Hampshire',country:'US'});
assert.deepEqual(P.parse('Toronto, Ontario'),{city:'Toronto',region:'ON',admin:'Ontario',country:'CA'});
assert.equal(P.parse("St. John's, NF").region,'NL');
for(const raw of ['KPSM','KCON','CYYZ','July 4, 2024','Durham, USA','Albany,'])assert.equal(P.parse(raw),null);
const nh=P.parse('Durham, NH'), nc=P.parse('Durham, NC');
const point=(admin1,latitude,longitude,country_code='US',name='Durham')=>({admin1,latitude,longitude,country_code,name,feature_code:'PPL'});
const candidates=[point('North Carolina',35.99,-78.9),point('New Hampshire',43.13,-70.93)];
assert.equal(P.choose(candidates,nh).latitude,43.13);
assert.equal(P.choose(candidates,nc).latitude,35.99);
assert.equal(P.choose(candidates,P.parse('Durham, VT')),null);
const cod=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const nets=JSON.parse(cod.match(/<script[^>]*id="stn-index"[^>]*>(.*?)<\/script>/s)[1]).nets;
const catalog=Object.entries(nets).flatMap(([net,list])=>list.map(r=>({sid:r[0],id:r[0].length===3&&/^[A-Z]{2}_ASOS$/.test(net)?'K'+r[0]:r[0],name:r[1],lat:r[3],lon:r[4],y0:r[6],y1:r[7],net,country:/^CA_.._ASOS$/.test(net)?'CA':net==='MX__ASOS'?'MX':'US'})));
assert(catalog.filter(x=>x.country==='CA').length>=600);
assert(catalog.filter(x=>x.country==='US').length>=2600);
const km=(a,b,c,d)=>{const rad=Math.PI/180;return 12742*Math.asin(Math.sqrt(Math.sin((c-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2));};
function checkNearest(p,known){
 const near=P.nearest(catalog,p,km);
 assert.equal(near.length,8);
 assert.equal(new Set(near.map(s=>s.id)).size,8);
 assert(near.every((st,i)=>i===0||near[i-1].km<=st.km));
 assert(near.some(st=>st.id===known));
 return near.map(s=>s.id).join(', ');
}
console.log('Durham, NH:',checkNearest(candidates[1],'KPSM'));
console.log('Toronto, ON:',checkNearest({latitude:43.70643,longitude:-79.39864},'CYYZ'));
let hits=0;
async function provider(url,options){
 const q=new URL(url).searchParams; assert.equal(q.get('countryCode'),'US'); assert.equal(q.get('name'),'Durham'); assert.equal(options.timeout,7000);
 hits++; return JSON.stringify({results:candidates});
}
assert.equal((await P.lookup(nh,provider)).latitude,43.13);
assert.equal((await P.lookup(nh,provider)).latitude,43.13);
assert.equal(hits,1);
console.log('PASS: City/state parsing, Canada, ID passthrough, geocoder result guard, nearest-eight ordering, dedupe, and shared request cache.');

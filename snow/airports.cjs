// The list of U.S. and Canadian airports for build.cjs: every station on the site's own list, with NOAA's IDs for its daily record.
//     node snow/airports.cjs AIRPORTS.json
'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const FAR=5;             // miles: a record farther away belongs to another place with the same code
const miles=(a,b)=>Math.hypot((a.lon-b[0])*Math.cos(a.lat*Math.PI/180),a.lat-b[1])*69.1;
function listed(page){
  const nets=JSON.parse(page.match(/id="stn-index">([^<]*)</)[1]).nets,out=new Map();
  for(const [net,list] of Object.entries(nets)){
    if(!/^[A-Z]{2}_ASOS$/.test(net)||['PR','GU','VI','AS'].includes(net.slice(0,2)))continue;      // it never snows there
    for(const [id,name,state,lat,lon,elev,y0] of list)out.set(id.length===3?'K'+id:id,{id:id.length===3?'K'+id:id,name,state,lat,lon,elev:Math.round(elev*3.28084),y0,own:[]});
  }
  return out;
}
/** Adds NOAA's IDs from ACIS replies: a list of {sids,ll}. */
function match(air,metas){
  for(const m of metas)for(const s of m.sids){
    const [code,type]=s.split(' '),a=type==='5'?air.get(code):type==='3'?air.get('K'+code):null;
    if(a&&m.ll&&miles(a,m.ll)<=FAR)for(const t of m.sids)if(t.endsWith(' 6')&&!a.own.includes(t.split(' ')[0]))a.own.push(t.split(' ')[0]);
  }
}
/** Canadian airports, with the daily records canada/stations.py found for each. */
function canadian(stations){
  return Object.entries(stations).map(([id,a])=>({id,name:a.name,state:a.prov,lat:a.lat,lon:a.lon,elev:Math.round(a.elev*3.28084),y0:a.y0,own:a.own.map(o=>'CAN0'+o[0])}));
}
async function main(out){
  const air=listed(fs.readFileSync(path.join(root,'index.html'),'utf8')),ids=[...air.keys()],metas=[];
  const groups=[];for(let i=0;i<ids.length;i+=100)groups.push(ids.slice(i,i+100));
  await Promise.all([1,2,3].map(async()=>{while(groups.length){
    const g=groups.shift(),sids=g.flatMap(id=>id[0]==='K'?[id,id.slice(1)]:[id]);
    for(let k=0;;k++)try{
      const r=await fetch('https://data.rcc-acis.org/StnMeta',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sids,meta:['sids','ll']}),signal:AbortSignal.timeout(60000)});
      if(!r.ok)throw Error('ACIS '+r.status);
      const x=await r.json();if(!x.meta)throw Error(x.error||'No reply');
      metas.push(...x.meta);break;
    }catch(e){if(k>=3)throw e;await new Promise(r=>setTimeout(r,3000*2**k))}
  }}));
  match(air,metas);
  for(const [id,s] of Object.entries(JSON.parse(fs.readFileSync(path.join(root,'airports','index.json'))).stations)){const a=air.get(id),n=s.meta.ghcn;if(a&&n&&!a.own.includes(n))a.own.push(n)}
  const list=[...air.values()],own=list.filter(a=>a.own.length).length;
  if(own<1000)throw Error('Only '+own+' airports matched a NOAA record');
  const north=canadian(JSON.parse(fs.readFileSync(path.join(root,'canada','stations.json'))));
  fs.writeFileSync(out,JSON.stringify(list.concat(north)));console.log(list.length,'U.S. airports,',own,'with a NOAA record of their own;',north.length,'Canadian');
}
if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e);process.exit(1)});
module.exports={listed,match,canadian};

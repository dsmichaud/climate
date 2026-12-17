import assert from 'node:assert/strict';
import '../station-model.js';
import '../live-stations.js';
const pos=globalThis.StationModel.placements([
  {id:'A',x:120,y:100,home:true,available:true,visible:true},
  {id:'B',x:123,y:103,available:true,visible:true},
  {id:'C',x:127,y:102,available:false,visible:true}
],4,{width:350,height:240});
assert.deepEqual(pos.get('A'),{ox:0,oy:0});assert.ok(pos.get('B').ox||pos.get('B').oy);assert.ok(!pos.has('C'));
const at=Date.parse('2026-12-15T17:00:00Z');
const stations=Array.from({length:51},(_,i)=>({id:'KXX'+i,sid:'XX'+i,net:'NH_ASOS'}));
let active=0,peak=0,split=0,progress=0;
const reply=async url=>{
  const ids=new URL(url).searchParams.getAll('station');
  active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,5));active--;
  if(ids.length>8){split++;throw new Error('Simulated overloaded request');}
  if(ids.includes('XX0'))throw new Error('Simulated permanently unavailable batch');
  return 'station,valid,tmpf\n'+ids.map(id=>id+',2026-12-15 16:53,33').join('\n');
};
const r=await globalThis.StationLive.history(stations,reply,{start:at-4*36e5,end:at,now:at,onProgress({rows}){if(rows.size)progress++;}});
assert.ok(split>0&&progress>0&&peak<=4);
assert.ok(r.failed.has('KXX0'));assert.equal(r.rows.size+r.failed.size,51);
assert.equal(globalThis.StationLive.atFrame(r.rows.get('KXX8'),at).temp,33);
assert.equal(globalThis.StationLive.atFrame(r.rows.get('KXX8'),at-10*60000),null);
console.log('PASS: collision-offset plots, split recovery, bounded concurrency, progressive history and no future observation.');
assert.ok(Math.hypot(pos.get('B').ox,pos.get('B').oy)<=34);
const compact=globalThis.StationModel.placements([
  {id:'A',x:120,y:100,home:true,available:true,visible:true},
  {id:'B',x:154,y:100,available:true,visible:true},
],4,{width:350,height:240});
assert.deepEqual(compact.get('B'),{ox:0,oy:0});

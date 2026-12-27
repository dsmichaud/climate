'use strict';
importScripts('engine.js?v=4','analog-core.js?v=2');
(()=>{
 const blocks=new Map();
 async function read(path,size){
  if(blocks.has(path))return blocks.get(path);
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000);
  try{
   const r=await fetch(path,{signal:ctrl.signal});
   if(!r.ok)throw Error();
   const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const a=unpack(raw,size);
   if(blocks.size>=72)blocks.delete(blocks.keys().next().value);
   blocks.set(path,a);return a
  }catch{throw Error('Could not read '+path.split('/').at(-1)+'. Retry the search.')}
  finally{clearTimeout(timer)}
 }
 self.onmessage=async({data:q})=>{
  try{
   const data={},jobs=[],n=(Date.parse(q.to)-epoch)/dayMs*24+24;
   const keys=new Set(q.keys);
   if(keys.has('D'))keys.add('W');
   for(const key of keys){
    const col=data[key]=new Float32Array(n).fill(NaN);
    for(const [name,start,size] of parts({...q,from:'1991-01-01',rules:[]},key)){
     jobs.push(async()=>{
      const arr=await read('../data/'+q.station+'/events-v2/'+name+'.gzdata',size);
      for(let i=0;i<arr.length&&start+i<n;i++)if(arr[i]!==missing)col[start+i]=arr[i]/100
     })
    }
   }
   let done=0;const total=jobs.length;
   await Promise.all(Array.from({length:5},async()=>{
    while(jobs.length){await jobs.shift()();postMessage({done:++done,total})}
   }));
   if(data.D)for(let i=0;i<n;i++)if(!(data.W[i]>0)||data.D[i]<0||data.D[i]>360)data.D[i]=NaN;
   postMessage({result:AnalogCore.rank(data,{...q,n})})
  }catch(e){postMessage({error:e.message})}
 };
})();

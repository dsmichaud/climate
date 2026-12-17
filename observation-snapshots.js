/* Small, last-known-good leaderboard results. Raw feeds and failed loads never persist. */
(function(root){
  'use strict';
  function create(namespace,{storage,clock=Date.now,max=12,maxAge=48*3600000}={}){
    const key='sc:observation-snapshot:v1:'+namespace, good=new Map(), pending=new Map();
    if(!storage)try{storage=root.localStorage;}catch{}
    const valid=v=>v&&Number.isFinite(v.asOf)&&v.asOf<=clock()+60000&&clock()-v.asOf<=maxAge&&Number.isInteger(v.reporting)&&v.reporting>0
      &&Number.isInteger(v.count)&&v.count>=v.reporting&&Array.isArray(v.leaders)&&Array.isArray(v.wx);
    try{for(const [k,v] of (JSON.parse(storage?.getItem(key)||'[]')).slice(-max))if(typeof k==='string'&&valid(v))good.set(k,v);}catch{}
    function get(k){const v=good.get(k);return valid(v)?v:null;}
    function put(k,v){
      const old=get(k);
      if(!valid(v)||old?.asOf>v.asOf)return false;
      good.delete(k);good.set(k,v);
      while(good.size>max)good.delete(good.keys().next().value);
      try{storage?.setItem(key,JSON.stringify([...good].filter(([,v])=>valid(v))));}catch{}
      return true;
    }
    function load(k,fetcher,{ttl=300000,force=false}={}){
      const old=get(k);
      if(pending.has(k))return pending.get(k);
      if(!force&&old&&clock()-old.asOf<ttl)return Promise.resolve(old);
      const task=Promise.resolve().then(fetcher).then(v=>{
        if(!valid(v))throw new Error('No usable airport reports');
        put(k,v);
        return get(k)||v;
      }).finally(()=>pending.delete(k));
      pending.set(k,task);
      return task;
    }
    return {get,put,load,inFlight:k=>pending.has(k)};
  }
  const api={create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ObservationSnapshots=api;
})(globalThis);

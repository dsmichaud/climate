// Writes data/snow/ID.json for every station in snow.js. See README.md in this folder.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{STATIONS,build}=require('./snow.js');
module.exports=async({records,out})=>{
  await records.update(Object.values(STATIONS).flatMap(s=>[...s.near,...s.sources.map(x=>x.sid)]));
  for(const id of Object.keys(STATIONS)){
    const data=build(id,sid=>records.read(sid));
    fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify({...data,built:new Date().toISOString()}));
    console.log(id,'snowfall:',data.winters.length,'winters, through',data.through);
  }
};

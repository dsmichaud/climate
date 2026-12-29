// Writes the weekly feed again once the U.S. cities are ready. record-index.cjs writes it first with the archived
// stations alone, so a night without city figures still has a feed.
//     node digest/feed.cjs site/data
'use strict';
const fs=require('node:fs'),path=require('node:path'),D=require('../digest.js');
function write(data){
  const read=f=>JSON.parse(fs.readFileSync(path.join(data,f)));
  const digest=read('digest.json'),cities=read('country/weeks.json');
  if(cities.version!==2)throw Error('weeks.json is from an older build');
  fs.writeFileSync(path.join(data,'digest.xml'),D.feed(digest,'https://dsmichaud.github.io/climate/',cities));
  return digest.weeks.filter(w=>cities.weeks.some(c=>c.start===w.start)).length;
}
if(require.main===module){
  try{console.log('Feed with U.S. cities in',write(process.argv[2]),'weeks')}
  catch(e){console.log('::warning::The weekly feed has no U.S. cities tonight: '+e.message)}
}
module.exports=write;

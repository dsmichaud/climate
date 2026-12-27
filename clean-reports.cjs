// Blank IEM's filled zeros in stored hourly files, in place: node clean-reports.cjs FILE...
// Prints the changes as JSON: {FILE: [[valid, field, published]]}. The rule is in filled-reports.js.
const fs=require('fs'),zlib=require('zlib'),{cleanCsv}=require('./filled-reports.js');
const out={};
for(const file of process.argv.slice(2)){
  const gz=file.endsWith('.gz'),raw=fs.readFileSync(file);
  const {text,changed}=cleanCsv((gz?zlib.gunzipSync(raw):raw).toString('utf8'));
  if(!changed.length)continue;
  fs.writeFileSync(file+'.tmp',gz?zlib.gzipSync(text):text);fs.renameSync(file+'.tmp',file);
  out[file]=changed;
}
process.stdout.write(JSON.stringify(out));

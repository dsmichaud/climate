'use strict';
// The offline copy must hold the script versions the page asks for, or it is downloaded and never used.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const asked=new Map([...page.matchAll(/(?:src|href)="(?:\.\/)?([\w.-]+\.(?:js|css))(\?v=\d+)?"/g)].map(m=>[m[1],m[2]||'']));
let n=0;
for(const [,file,v=''] of sw.matchAll(/'\.\/([\w.-]+\.(?:js|css))(\?v=\d+)?'/g)){
  assert(fs.existsSync(path.join(root,file)),file+' is missing');
  if(asked.has(file)){assert.equal(v,asked.get(file),file);n++;}
}
assert(n>20);
console.log('PASS: '+n+' offline files match the page.');

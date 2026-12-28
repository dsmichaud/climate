'use strict';
// Every page takes its colors and type from site.css, after its own styles, at one version.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const pages=['index.html','events/index.html','events/library.html','events/analogs.html',...fs.readdirSync(root,{withFileTypes:true})
  .filter(d=>d.isDirectory()&&!d.name.startsWith('.')&&!['events','storm1993'].includes(d.name)&&fs.existsSync(path.join(root,d.name,'index.html'))).map(d=>d.name+'/index.html')];
const versions=new Set();
for(const page of pages){
  const html=read(page),at=html.search(/site\.css\?v=\d+/);
  assert(at>0,page+' loads site.css');
  assert(at>html.indexOf('</style>')&&at>html.indexOf('shell.css'),page+' loads site.css after its own styles');
  assert(!/family=B612|Georgia/.test(html.replace(/<style>[^]*?<\/style>/g,'')),page+' uses the shared typeface');
  versions.add(html.match(/site\.css\?v=(\d+)/)[1]);
}
for(const f of ['refresh.py','sw.js'])for(const m of read(f).matchAll(/site\.css\?v=(\d+)/g))versions.add(m[1]);
assert.equal(versions.size,1,'one version of site.css');
for(const f of ['site.css','events/tools.css'])assert(read('refresh.py').includes(`'${f}'`),f+' is published');
assert(pages.length>15);
console.log('PASS: '+pages.length+' pages share one stylesheet.');

// Blanks IEM decodes as 0°C. Run: node tests/test-filled-reports.cjs
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');
const F=require('../filled-reports.js');
const HEAD='station,valid,tmpf,dwpf,drct,sknt,vsby';
const row=(day,h,T,Td,V='25.00')=>`PSM,${day} ${String(h).padStart(2,'0')}:00,${T},${Td},295.00,17.04,${V}`;
const clean=rows=>F.cleanCsv([HEAD,...rows].join('\n')+'\n');
// Portsmouth, June 1952: no temperatures at all, and one 0.0°C dew point that IEM turned into 32/32.
const outage=['1952-06-19','1952-06-20','1952-06-21'].flatMap(d=>[9,10,12,14,16].map(h=>d==='1952-06-20'&&h===14?row(d,h,'32.00','32.00'):row(d,h,'M','M')));
let r=clean(outage);
assert.deepEqual(r.changed,[['1952-06-20 14:00','tmpf','32.00']]);
assert.ok(r.text.includes('PSM,1952-06-20 14:00,M,32.00,'),'the dew point is real and stays');
assert.equal(clean(r.text.trim().split('\n').slice(1)).changed.length,0,'a second pass changes nothing');
// A real 32/32: temperatures nearby are close, or fog keeps visibility down.
const winter=[34,33,32,31,33].map((t,h)=>row('1952-01-05',h,t.toFixed(2),t===32?'32.00':'30.00'));
assert.equal(clean(winter).changed.length,0);
const spike=v=>[50,51,32,52,50].map((t,h)=>row('2005-06-30',h,t.toFixed(2),t===32?'32.00':'48.00',v));
assert.equal(clean(spike('10.00')).changed[0][1],'tmpf');
assert.equal(clean(spike('0.25')).changed.length,0);
assert.equal(clean([row('1952-01-05',9,'32.00','32.00')]).changed.length,0,'one lone report proves nothing');
// Dew point: contradicted on both sides, close to its neighbors, and held for hours while the temperature moves.
const dew=(a,z)=>[a,32,32,z].map((d,h)=>row('1948-06-05',h,'73.00',d.toFixed(2)));
assert.deepEqual(clean(dew(55,58)).changed.map(c=>c[1]),['dwpf','dwpf']);
assert.equal(clean(dew(38,58)).changed.length,0);
assert.equal(clean(dew(10,58)).changed.length,0,'a passing front crosses 32');
const held=(n,step)=>Array.from({length:n},(_,h)=>row('1992-08-20',h,(50+h*step).toFixed(2),'32.00'));
assert.equal(clean(held(20,1)).changed.length,20);
assert.equal(clean(held(20,.2)).changed.length,0);
assert.equal(clean(held(10,2)).changed.length,0);
// The page's grid gives the same answer, and a daily 32 with nothing behind it is unsupported.
const g={T:new Float32Array(72).fill(NaN),Td:new Float32Array(72).fill(NaN),V:new Float32Array(72).fill(25),dist:new Uint8Array(72).fill(255)};
for(let d=0;d<3;d++)for(const h of [9,10,12,14,16])g.dist[d*24+h]=0;
g.T[38]=g.Td[38]=32;
assert.deepEqual([...F.flagGrid(g)],[[38,'T']]);
assert.equal(F.unsupported(g,1,32,-1),false);
g.T[38]=NaN;
assert.ok(F.unsupported(g,1,32,-1)&&F.unsupported(g,1,32,1));
assert.equal(F.unsupported(g,1,45,-1),false);
g.T[34]=31;
assert.equal(F.unsupported(g,1,32,-1),false);assert.equal(F.unsupported(g,1,32,1),true);
// Nightly command, plain and gzip.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'filled-')),zlib=require('zlib'),text=[HEAD,...outage].join('\n')+'\n';
const a=path.join(dir,'1952.csv'),b=path.join(dir,'1951.csv.gz');
fs.writeFileSync(a,text);fs.writeFileSync(b,zlib.gzipSync(text));
const out=JSON.parse(execFileSync('node',[path.join(__dirname,'../clean-reports.cjs'),a,b]));
assert.deepEqual(Object.values(out).map(x=>x.length),[1,1]);
assert.equal(fs.readFileSync(a,'utf8'),zlib.gunzipSync(fs.readFileSync(b)).toString());
assert.equal(execFileSync('node',[path.join(__dirname,'../clean-reports.cjs'),a,b]).toString(),'{}');
console.log('PASS: filled zeros are blanked, real 32° readings and passing fronts stay.');

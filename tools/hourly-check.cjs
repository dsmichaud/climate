/* Hourly check, first trial. Compares each hour with nearby stations. Lasting faults (cl.cjs rules) are separate from lone events,
   which are only marked: storms, fronts and sea breezes do that. Reads ID.bin.gz compact files beside it. Not used by any build yet. */
const Q=require('../quality.js'),P=require('../fast/pack.js'),z=require('zlib'),fs=require('fs');
const LL={KORH:[42.27,-71.87],KBOS:[42.36,-71.01],KCON:[43.2,-71.5],KPSM:[43.08,-70.82],KDAW:[43.28,-70.93],KSFM:[43.39,-70.71],KMHT:[42.93,-71.44],K1P1:[43.78,-71.75],KBVY:[42.58,-70.92],KPWM:[43.65,-70.31],KLEB:[43.63,-72.3],KBTV:[44.47,-73.15],KALB:[42.75,-73.8],KLCI:[43.57,-71.42]};
const mi=(a,b)=>Math.hypot((a[0]-b[0])*69,(a[1]-b[1])*50.5);
const Y0=1973,Y1=2025,t0=Date.now(),G={};
for(const k in LL){const p=P.unpack(new Uint8Array(z.gunzipSync(fs.readFileSync(__dirname+'/'+k+'.bin.gz'))));const g=Q.createGrid(Y0,Y1,0,'X'+k);for(let y=Y0;y<=Y1;y++)Q.ingestPacked(g,p,y+'.csv');Q.finalize(g);const q=Q.qcGrid;/* known false readings left in: made-up id */q(g);G[k]=g}
console.log('loaded',Date.now()-t0);
const med=v=>{v.sort((a,b)=>a-b);return v[v.length>>1]};
const N=G.KBOS.nH,stamp=(g,h)=>{const d=h/24|0;return `${g.dayY[d]}-${String(g.dayM[d]+1).padStart(2,0)}-${String(g.dayD[d]).padStart(2,0)} ${String(h%24).padStart(2,0)}`};
function group(hs,gap){const o=[];for(const h of hs){const l=o.at(-1);if(l&&h-l[1]<=gap){l[1]=h;l[2]++}else o.push([h,h,1])}return o}
const out={};
for(const k of (process.argv[2]?process.argv[2].split(','):Object.keys(LL))){
 const g=G[k],nb=Object.keys(LL).filter(j=>j!==k).map(j=>[mi(LL[k],LL[j]),j]).sort((a,b)=>a[0]-b[0]).slice(0,6).map(x=>G[x[1]]);
 const res={};
 for(const [f,least,times] of [['T',14,6],['Td',18,6],['SLP',5,8]]){
  const e=new Float32Array(N).fill(NaN),lo=new Float32Array(N),hi=new Float32Array(N),B=Array.from({length:288},()=>[]);
  for(let h=0;h<N;h++){const x=g[f][h];if(x!==x)continue;const v=[];for(const n of nb){const y=n[f][h];if(y===y)v.push(y)}if(v.length<3)continue;lo[h]=Math.min(...v);hi[h]=Math.max(...v);e[h]=x-med(v);B[g.dayM[h/24|0]*24+h%24].push(e[h])}
  const S=B.map(b=>{if(b.length<100)return null;const m=med(b);return [m,Math.max(1e-3,1.48*med(b.map(x=>Math.abs(x-m))))]});
  const bad=[];for(let h=0;h<N;h++){const s=S[g.dayM[h/24|0]*24+h%24];if(e[h]!==e[h]||!s)continue;const a=e[h]-s[0];if(Math.abs(a)<Math.max(least,times*s[1]))continue;
   if(f!=='SLP'&&g[f][h]+s[0]*-1>=lo[h]-least/2&&g[f][h]-s[0]<=hi[h]+least/2)continue;
   if(f==='T'&&a<0&&!(g.W[h]>=5)&&(h%24<10||h%24>17))continue; // a hollow on a calm night
   bad.push(h)}
  res[f]=group(bad,6).filter(r=>r[2]>=(f==='SLP'?2:3));
 }
 // jumps nobody else had
 const J=[];for(let h=1;h<N;h++){const d=g.T[h]-g.T[h-1];if(!(Math.abs(d)>=10))continue;const v=nb.map(n=>n.T[h]-n.T[h-1]).filter(x=>x===x);if(v.length>=3&&!v.some(x=>Math.sign(x)===Math.sign(d)&&Math.abs(x)>=5))J.push(h)}
 res.erratic=group(J,12).filter(r=>r[2]>=4);
 // stuck
 for(const [f,len,range] of [['T',14,12],['Td',24,15],['SLP',18,8],['D',72,0]]){const o=[];let a=0;for(let h=1;h<=N;h++){if(h<N&&g[f][h]===g[f][h-1])continue;if(h-a>=len&&g[f][a]===g[f][a]){
   if(f==='D'){if(g.D[a]>0)o.push([a,h-1,h-a])}else{const m=nb.map(n=>{const v=[];for(let i=a;i<h;i++)if(n[f][i]===n[f][i])v.push(n[f][i]);return v.length>len/2?Math.max(...v)-Math.min(...v):null}).filter(x=>x!==null);if(m.length>=3&&Math.min(...m)>=range)o.push([a,h-1,h-a])}}a=h}res['stuck '+f]=o}
 {const o=[];let a=-1;for(let h=0;h<=N;h++){if(h<N&&g.W[h]===0){if(a<0)a=h;continue}if(a>=0&&h-a>=48){const m=nb.map(n=>{let s=0,c=0;for(let i=a;i<h;i++)if(n.W[i]===n.W[i]){s+=n.W[i];c++}return c>24?s/c:null}).filter(x=>x!==null);if(m.length>=3&&Math.min(...m)>=5)o.push([a,h-1,h-a])}a=-1}res['stuck wind']=o}
 // one-off, marked only
 const wind=[],rain=[];for(let h=3;h<N-3;h++){const w=Math.max(g.W[h]||0,g.G[h]||0,g.PK[h]||0);let ts=false;for(let i=h-1;i<=h+1;i++)ts||=/TS|SQ/.test(g.wxs[i]||'');
  if(w>=50&&!ts){let m=0,c=0;for(const n of nb){let any=false;for(let i=h-3;i<=h+3;i++){m=Math.max(m,n.W[i]||0,n.G[i]||0,n.PK[i]||0);any||=n.W[i]===n.W[i]}c+=any}if(c>=3&&m<w*.5)wind.push(h)}
  if(g.P[h]>=1){let m=0,c=0;for(const n of nb){let any=false;for(let i=h-3;i<=h+3;i++){m=Math.max(m,n.P[i]||0);any||=n.P[i]===n.P[i]}c+=any}if(c>=3&&m<.02&&!ts)rain.push(h)}}
 res.wind=group(wind,6);res.rain=group(rain,24);
 out[k]=res;
 console.log(k,Object.entries(res).map(([a,b])=>a+' '+b.length).join(', '));
 if(0)for(const [a,b] of Object.entries(res))for(const r of b.slice(0,40))console.log('  ',a,stamp(g,r[0]),'→',stamp(g,r[1]),r[2],a in g?g[a][r[0]].toFixed(1):a==='wind'?[g.W[r[0]],g.G[r[0]],g.PK[r[0]]].map(x=>Math.round(x)).join('/'):a==='rain'?g.P[r[0]]:'');
}
fs.writeFileSync(__dirname+'/out.json',JSON.stringify(Object.fromEntries(Object.entries(out).map(([k,r])=>[k,Object.fromEntries(Object.entries(r).map(([a,b])=>[a,b.map(x=>[stamp(G[k],x[0]),stamp(G[k],x[1]),x[2]])]))]))));
console.log(Date.now()-t0);

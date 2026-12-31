const o=JSON.parse(require('fs').readFileSync(__dirname+'/out.json'));const D=s=>Date.parse(s.replace(' ','T')+':00Z')/36e5;let clear=0,mark=0;
for(const [k,r] of Object.entries(o)){for(const [f,l] of Object.entries(r)){const c=[];for(const e of l){const a=c.at(-1);if(a&&D(e[0])-D(a[1])<=24*10){a[1]=e[1];a[2]+=e[2];a[3]++}else c.push([e[0],e[1],e[2],1])}
 for(const x of c){const ok=f==='erratic'||f.startsWith('stuck')||(f==='rain'?x[3]>=3:f!=='wind'&&(x[3]>=3&&x[2]>=12||x[2]>=24));ok?clear++:mark++;if(ok)console.log(k,f,...x)}}}
console.log({clear,mark})

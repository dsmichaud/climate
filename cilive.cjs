const {chromium,devices}=require('playwright');const B='https://dsmichaud.github.io/climate/';
(async()=>{const b=await chromium.launch();let bad=0;await Promise.all(['KBGR','KPHL','KW29','KABE'].map(async id=>{const c=await b.newContext({...devices['iPhone 13']}),p=await c.newPage(),w=[],iem=[],e=[];
p.on('pageerror',x=>e.push(x.message));p.on('response',r=>{if(/workers\.dev/.test(r.url()))w.push(r.status()+' '+r.url().split('/').pop().split('?')[0])});p.on('request',q=>{const m=/asos\.py.*year1=(\d+)/.exec(q.url());if(m)iem.push(m[1])});
const t=Date.now();try{await p.goto(B+`#/${id}/1900-2026/quality`);await p.waitForSelector('#q-flags',{timeout:90000,state:'attached'});const s=(Date.now()-t)/1e3;await p.waitForTimeout(3000);
const q=p.locator('#q-check');console.log('LIVE',id,s+'s',w.join(', '),'| iem',iem.join(','),'| errors',e.length,e[0]||'','|',await q.count()?(await q.innerText()).slice(0,110).replace(/\n/g,' '):'no findings');if(e.length||!w.some(x=>x==='200 history.bin.gz'))bad=1}catch(x){bad=1;console.log('LIVE',id,'FAILED',x.message.slice(0,150),w,e)}}));
await b.close();process.exit(bad)})()

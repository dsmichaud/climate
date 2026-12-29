'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),root=path.join(__dirname,'..');
const step=require('../country/nightly.cjs'),D=require('../digest.js'),H=require('../history-ranks.js'),{date,parts}=H,DAY=864e5;
const map=JSON.parse(fs.readFileSync(path.join(root,'country/map.json')));
{ // the shipped list of cities
  assert.ok(map.cities.length>400);assert.equal(new Set(map.cities.map(c=>c[0])).size,map.cities.length);
  assert.equal(new Set(map.cities.map(c=>c[1]+c[2])).size,map.cities.length,'no two cities share a name');
  for(const [sid,name,state,region,x,y] of map.cities){assert.match(sid,/^[A-Z0-9]{3,5}thr$/);assert.ok(name&&!/ Area$/.test(name)&&/^[A-Z]{2}$/.test(state)&&region);assert.ok(x>0&&x<map.width&&y>0&&y<map.height,sid)}
  assert.equal(new Set(map.cities.map(c=>c[2])).size,51,'every state and Washington, D.C.');
  assert.ok(!/NaN|undefined/.test(map.outline));
}
{ // text to numbers
  const f=step.fields([['2000-01-01','M','M','M','M'],['2000-01-02','50','30','T','T'],['2000-01-03','20','30','0.10A','S'],['2000-01-04','999','30','31','1.5']],date(2000,0,4));
  assert.equal(f.hi.base,date(2000,0,2),'starts at the first reading');assert.deepEqual(f.hi.data,[50,null,null]);assert.deepEqual(f.lo.data,[30,null,null],'an impossible high takes the low with it, as in pack()');
  assert.deepEqual(f.p.data,[0,null,null],'trace is 0, part of a longer total is missing');assert.deepEqual(f.snow.data,[0,null,1.5]);
  assert.equal(step.fields([['2000-01-01','50','30','0','0'],['2000-01-02','50','30','0','0']],date(2000,0,1)).hi.data.length,1);
  // 08:23 UTC on the 28th: the 27th is over in California and not in Alaska or Hawaii
  const now=Date.parse('2026-12-28T08:23:00Z');assert.deepEqual(['CA','NH','AK','HI'].map(s=>D.iso(step.finished(s,now))),['2026-12-27','2026-12-27','2026-12-26','2026-12-26']);
}
(async()=>{
  const now=Date.parse('2026-12-28T14:00:00Z'),through=date(2026,11,27);
  const rows=(first,{warm=0,last=through,gap=false}={})=>{const out=[];for(let t=date(first,0,1);t<=last;t++){const [y]=parts(t),o=y===2026?.5:((y*7)%13)/10,add=t>through-30?warm:0;
    out.push([D.iso(t),...(gap&&t>through-10?['M','M']:[(50+o+add).toFixed(1),(30+o+add).toFixed(1)]),t%4?'0.00':(.1+((y*5)%11)/100).toFixed(2),'0.0','M'])}return out};
  const made={CONthr:rows(1950,{warm:12}),BOSthr:rows(1950,{warm:-12}),PWMthr:rows(1950,{last:through-1}),NEWthr:rows(1995),OLDthr:rows(1950,{last:through-20}),GAPthr:rows(1950,{gap:true})};
  const few={cities:[...Object.keys(made),'NILthr'].map(s=>[s,s,'NH','Northeast',1,1])};
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'country-')),records={update:async ids=>({fresh:ids,stale:[],missing:['NILthr']}),read:s=>made[s]?{rows:made[s]}:null},log=console.log;console.log=()=>{};
  const run=()=>step({records,out,stations:{KCON:{},KBOS:{},KPSM:{}},now,map:few});
  few.cities.splice(6);await run();
  const d=JSON.parse(fs.readFileSync(path.join(out,'ranks.json')));
  assert.equal(d.through,through);assert.deepEqual(d.pages,{CONthr:'KCON',BOSthr:'KBOS'});
  assert.deepEqual(Object.keys(d.rows).sort(),['BOSthr','CONthr','PWMthr'],'short, stopped and broken records are not ranked');
  const c=d.rows.CONthr.d30;assert.deepEqual(c.t.rank,[1,1,77,0]);assert.ok(Math.abs(c.t.dep-12)<1.2);assert.equal(c.t.first,1950);
  assert.ok(c.t.best[1]<2026&&c.t.best[0]<c.t.v,'the record it passed');assert.equal(c.snow.rank[3],76);
  assert.deepEqual(d.rows.BOSthr.d30.t.rank.slice(0,2),[1,-1]);assert.ok(d.rows.BOSthr.d30.t.best[0]>d.rows.BOSthr.d30.t.v);
  assert.equal(d.rows.PWMthr.d30.end,through-1,'a city a day behind is ranked to its own last day');assert.ok(!('end' in c));
  // the same figures as the archive page gives for the same record
  const f=step.fields(made.CONthr,through),same=D.build([{id:'KCON',until:'2026-12-28',fields:f}],()=>({name:'x'}),{weeks:0});
  for(const w of ['d7','d30','year'])for(const k of ['t','p','snow'])assert.deepEqual(d.rows.CONthr[w][k].rank,same.windows[w].rows.KCON[k].rank,w+k);
  // the same cities week by week
  const k=JSON.parse(fs.readFileSync(path.join(out,'weeks.json'))),wk=k.weeks[0];
  assert.equal(k.weeks.length,8);assert.deepEqual([wk.start,wk.end].map(D.iso),['2026-12-20','2026-12-26']);
  assert.equal(k.version,2);assert.equal(wk.ranked,3);assert.deepEqual(wk.top,[1,1]);assert.equal(wk.leads.runUp.id,'CONthr');assert.equal(D.iso(wk.leads.runUp.t),'2026-11-28');assert.equal(wk.leads.runUp.v,29);assert.equal(wk.leads.warm.id,'CONthr');assert.equal(wk.leads.cool.id,'BOSthr');
  assert.equal(k.names.CONthr,'CONthr, NH');assert.deepEqual(k.regions,{NH:'Northeast'});assert.deepEqual(k.pages,d.pages);
  assert.ok(wk.records.length&&wk.records.every(r=>r.years>=50));assert.ok([...Object.values(wk.leads),...wk.records].every(r=>k.names[r.id]));
  // most of the source missing: keep last night's map
  for(const s of ['CONthr','BOSthr'])delete made[s];
  await assert.rejects(run,/Only 1 cities/);
  console.log=log;fs.rmSync(out,{recursive:true});
  const html=fs.readFileSync(path.join(root,'country/index.html'),'utf8'),app=fs.readFileSync(path.join(root,'country/app.js'),'utf8');
  for(const [,id] of app.matchAll(/\$\('([a-z]+)'\)/gi))assert.ok(id==='hot'||html.includes(`id="${id}"`),id);
  for(const [,src] of html.matchAll(/<script src="\.\.\/([^?"]+)/g))assert.ok(fs.existsSync(path.join(root,src)),src);
  assert.match(fs.readFileSync(path.join(root,'digest/index.html'),'utf8'),/href="\.\.\/country\/"/);
  assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/<a href="country\/">/);
  console.log('PASS: U.S. cities, their records, ranks and page files.');
})();

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const H=require('../history-ranks.js'),D=require('../digest.js'),{badRain,screen,blankRain}=require('../rain-screen.cjs'),{number}=require('../climate-check.js');
const {date,parts}=H,read=f=>fs.readFileSync(path.join(root,f),'utf8');
const US={t:v=>Math.round(v)+'°',diff:v=>v.toFixed(1)+'°',p:v=>v.toFixed(2)+' in',snow:v=>v+' in'};
// Years differ a little so ranks are not all ties. `until` is the first day without data, as published.
const book=(id,until,edit=()=>{})=>{const base=date(1961,0,1),n=Date.parse(until)/864e5-base,hi=[],lo=[],p=[],snow=[];
  for(let i=0;i<n;i++){const [y]=parts(base+i),o=y===2026?.6+(i%2?.3:-.3):((y*7)%13)/10;hi.push(50+o);lo.push(30+o);p.push(i%4?0:.1+((y*5)%11)/100);snow.push(0)}
  const f=data=>({base,data,years:66,name:'TEST'}),b={id,version:1,until,fields:{hi:f(hi),lo:f(lo),p:f(p),snow:f(snow)}};
  edit((t,k,v)=>{b.fields[k].data[t-base]=v},(t,k)=>b.fields[k].data[t-base]);return b};
const info=id=>({name:id+' & Co, NH'});
{ // ranks, departures and the station that is behind
  const warm=(set,get)=>{for(let t=date(2026,10,27);t<=date(2026,11,26);t++){set(t,'hi',get(t,'hi')+9);set(t,'lo',get(t,'lo')+9)}set(date(2026,11,22),'lo',55);set(date(2026,11,23),'p',3.2)};
  const gap=set=>{for(let t=date(2026,11,1);t<=date(2026,11,20);t++)set(t,'hi',null)};
  const old=book('KOLD','2026-12-10'),d=D.build([book('KAAA','2026-12-27',warm),book('KBBB','2026-12-27'),book('KGAP','2026-12-27',gap),old,{id:'KNIL'}],info);
  assert.equal(D.iso(d.through),'2026-12-26');
  const a=d.windows.d30.rows.KAAA.t;assert.deepEqual(a.rank.slice(0,3),[1,1,66]);assert.ok(Math.abs(a.dep-9)<1.2,a.dep);
  assert.deepEqual(d.windows.d30.left.sort(),['KGAP','KNIL','KOLD'],'gaps, old and empty stations are named, not ranked');
  assert.equal(d.windows.d30.end-d.windows.d30.start,29);assert.equal(d.windows.d7.end-d.windows.d7.start,6);
  assert.ok(Math.abs(d.windows.d30.rows.KBBB.p.v-d.windows.d30.rows.KBBB.p.usual)<1);
  // Sunday December 27: the week that ended yesterday is not written up until Monday
  assert.equal(D.iso(d.weeks[0].start),'2026-12-13');
  const later=D.build([book('KAAA','2026-12-28',warm),book('KBBB','2026-12-28')],info),w=later.weeks[0];
  assert.equal(D.iso(w.start),'2026-12-20');assert.equal(D.iso(w.end),'2026-12-26');assert.equal(later.weeks.length,8);
  const f=D.whole(later,0),words=D.facts(f,US),find=k=>words.find(x=>x.k===k);
  assert.match(D.summary(f),/^1 of 2 stations ran warmer than normal, and one had a top-three warm week\.$/);
  assert.equal(find('runUp').text,'30 days');assert.equal(find('runUp').note,'since Nov 27');assert.equal(find('runUp').id,'KAAA');
  assert.deepEqual([find('rain').text,find('rain').note,find('rain').path],['3.20 in','Dec 23','h/2026/12/23']);
  assert.ok(parseFloat(find('wet').text)>=3.2,'the whole week is at least its wettest day');assert.equal(find('wet').id,'KAAA');
  assert.equal(find('warm').id,'KAAA');assert.equal(find('cool').id,'KBBB');assert.match(find('up').text,/^\+/);assert.match(find('down').text,/^−/);
  assert.ok(!find('white'));
  const low=f.records.find(r=>D.iso(r.t)==='2026-12-22');assert.equal(low.scope,'ever');assert.equal(low.head,'Warmest low on record');
  assert.equal(f.records[0].scope,'ever','biggest records first');
  assert.ok(f.records.some(r=>r.k==='p'&&r.v===3.2));
  assert.deepEqual(D.whole(later,0,null,['KBBB']).records,[]);const none=D.whole(later,0,null,['KZZZ']);assert.equal(none.ranked,0);assert.deepEqual(D.facts(none,US),[]);assert.equal(D.summary(none),'');
  const xml=D.feed(later,'https://example.org/');
  assert.equal(xml.split('<item>').length,9);assert.match(xml,/<title>Week of December 20, 2026: \d+ records?<\/title>/);assert.match(xml,/\?week=2026-12-20</);
  assert.ok(!/&(?!(amp|lt|gt|quot);)/.test(xml),'escaped');assert.ok(!/NaN|undefined|Invalid/.test(xml));assert.match(xml,/KAAA &amp;amp; Co/);
  assert.equal(xml,D.feed(later,'https://example.org/'));
}
{ // the same week across U.S. cities, on the page and in the feed
  const start=date(2026,11,20),end=start+6,row=(dep,rank,more={})=>({t:{v:50,dep,rank,first:1950},...more}),rec=(k,v,head,scope,years)=>({t:start+2,k,v,head,scope,years});
  const rows={AAA:row(5,[1,1,77,0],{run:{days:33,sign:1,start:end-32},up:{t:end,v:20},records:[rec('hi',70,'Warmest December 22 on record','date',77),rec('p',3,'Wettest December day on record','month',90)]}),
    BBB:row(-2,[20,-1,60,0],{run:{days:12,sign:-1,start:end-11},low:{t:start,v:-3},records:[rec('lo',-3,'Lowest temperature on record','ever',60),rec('hi',10,'Coldest high for December 22 on record','date',49)]}),
    CCC:row(-9,[2,-1,49,0],{run:{days:80,sign:-1,start:end-79}}),DDD:{end}};
  const w=D.gather(rows,start,end,50),l=w.leads;
  assert.equal(D.summary(w),'1 of 2 stations ran warmer than normal, and one had a top-three warm week.','49 years is too few');
  assert.deepEqual([l.warm.id,l.cool.id,l.runUp.id,l.runDown.id,l.up.id,l.low.id],['AAA','BBB','AAA','BBB','AAA','BBB']);assert.ok(!l.down);
  assert.deepEqual(w.records.map(r=>r.scope),['ever','month','date']);assert.deepEqual(w.records.map(D.kind),['cold','precip','warm']);
  assert.deepEqual(D.gather({},start,end,50).leads,{});
  // one list: KAAA is the same place as city AAA and must not appear twice, KBBB is only a station
  const both=D.build([book('KAAA','2026-12-28',set=>set(start+1,'lo',45)),book('KBBB','2026-12-28',set=>{set(start+3,'lo',-20);set(start+4,'hi',75)})],info);
  const cities={version:2,names:{AAA:'Aa & Bb, NH',BBB:'Bb, VT'},regions:{NH:'Northeast'},pages:{AAA:'KAAA'},weeks:[w]};
  assert.ok(D.whole(both,0).records.some(r=>r.id==='KAAA'));
  const one=D.whole(both,0,cities);assert.equal(one.ranked,3);assert.ok(!one.records.some(r=>r.id==='KAAA'),'no place twice');assert.ok(one.records.some(r=>r.id==='AAA')&&one.records.some(r=>r.id==='KBBB'));
  assert.deepEqual([one.leads.low.id,one.leads.low.v,one.leads.runDown.id===undefined],['KBBB',-20,false]);
  const order={ever:0,month:1,date:2};assert.ok(one.records.every((r,i,a)=>!i||order[a[i-1].scope]<=order[r.scope]),'most extreme first across both');
  assert.ok(D.whole(both,0,cities,['KAAA']).records.every(r=>r.id==='KAAA'),'saved stations use their own record');
  assert.equal(D.whole(both,0,{...cities,version:1}).ranked,2,'last build\'s file is passed over');assert.equal(D.whole(both,1,cities).ranked,2,'a week without cities');
  { // a week with a rain day missing still counts what fell, without a rank
    const w=D.whole(D.build([book('KAAA','2026-12-28',set=>{set(start+1,'p',null);set(start+2,'p',4);set(start+3,'snow',6);set(start+4,'snow',2)})],info),0);
    assert.ok(w.leads.wet.v>=4&&w.leads.wet.v<5);assert.equal(w.leads.wet.rank,undefined);assert.equal(w.leads.rain.v,4);
    assert.deepEqual([w.leads.snowy.v,w.leads.white.v],[8,6]);assert.deepEqual(D.facts(w,US).slice(-2).map(f=>[f.label,f.text]),[['Snowiest week','8 in'],['Snowiest day','6 in']])}
  // the short rank: top five at its own end, and not shared by many years
  assert.deepEqual([[2,1,125,0],[5,1,88,4],[6,1,88,0],[1,-1,88,0],[1,1,88,52],null].map(r=>D.place5(r,1)),['2/125','5/88','','','','']);
  const base=both,xml=D.feed(base,'https://example.org/',cities);
  assert.match(xml,/Aa &amp;amp; Bb/);assert.match(xml,/#\/KAAA\/1900-2026/);assert.match(xml,/city\/\?city=BBB/);assert.ok(!/NaN|undefined|Invalid/.test(xml));
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'feed-')),write=require('../digest/feed.cjs');
  fs.writeFileSync(path.join(dir,'digest.json'),JSON.stringify(base));fs.writeFileSync(path.join(dir,'digest.xml'),'first');
  assert.throws(()=>write(dir));assert.equal(fs.readFileSync(path.join(dir,'digest.xml'),'utf8'),'first','a night without city figures keeps the feed');
  fs.mkdirSync(path.join(dir,'country'));fs.writeFileSync(path.join(dir,'country/weeks.json'),JSON.stringify(cities));
  assert.equal(write(dir),1);assert.match(fs.readFileSync(path.join(dir,'digest.xml'),'utf8'),/Aa &amp;amp; Bb/);fs.rmSync(dir,{recursive:true});
  const html=read('digest/index.html');for(const [,id] of read('digest/app.js').matchAll(/\$\('([a-z]+)'\)/gi))assert.ok(html.includes(`id="${id}"`),id);
  { // jump links at the top point at sections that exist
    const app=read('digest/app.js'),links=app.match(/items=\[(.*)\];/)[1];
    for(const id of ['week','records'])assert.ok(html.includes(`id="${id}"`)&&links.includes(`['${id}',`),id);
    assert.match(app,/cities:'week',runs:'week','city-records':'records'/,'older addresses still work');
  }
  assert.match(read('refresh.py'),/'digest', 'feed\.cjs'/);
}
{ // early January still ranks the year that just ended
  let d=D.build([book('KAAA','2027-01-04')],info);assert.deepEqual([d.windows.year.start,d.windows.year.end].map(D.iso),['2026-01-01','2026-12-31']);
  d=D.build([book('KAAA','2027-02-04')],info);assert.deepEqual([d.windows.year.start,d.windows.year.end].map(D.iso),['2027-01-01','2027-02-03']);
  assert.equal(D.build([{id:'KNIL'}],info),null);
}
{ // words
  assert.equal(D.rankText('t',[2,1,70,0]),'2nd-warmest of 70');assert.equal(D.rankText('p',[1,-1,82,0]),'Driest of 82');
  assert.equal(D.rankText('snow',[3,-1,80,1]),'Tied 3rd-least-snowy of 80');assert.equal(D.rankText('snow',[1,-1,90,52]),'Same as 52 other years');assert.equal(D.rankText('t',null),'–');
}
{ // rain no official station nearby comes close to
  const month=(k,v,n=30)=>Array.from({length:n},(_,i)=>[k+'-'+String(i+1).padStart(2,'0'),v]);
  const near=[1,2,3].map(j=>new Map([...month('2002-06',.1*j/2),...month('1996-10',.1),['1996-10-21',6+j],...month('2017-04',.1),...month('2010-07',.1)]));
  const rain=new Map([...month('2002-06',2),...month('1996-10',.1),['1996-10-21',5.75],...month('2017-04',.05),['2017-04-01',25.45],...month('2010-07',.1),['2010-07-04',3.4]]);
  const bad=badRain(rain,near);
  assert.equal([...bad].filter(d=>d.startsWith('2002-06')).length,30,'a broken gauge loses the month');
  assert.ok(!bad.has('1996-10-21'),'a storm its neighbors had stays');assert.ok(!bad.has('2010-07-04'),'a local downpour stays');
  assert.ok(bad.has('2017-04-01'));
  assert.equal(badRain(rain,near.slice(0,2)).size,0,'too few neighbors to judge');
  const meta=(lat,lon)=>({lat,lon}),rows=m=>[...m].map(([d,v])=>[d,'50','30',String(v),'0']);
  const loaded=[{id:'KSFM',meta:meta(43.4,-70.7),rain:'iem',rows:{iem:[...rows(rain),['2008-08-13','80','60','33.02','0']]}},...near.map((m,i)=>({id:'K'+i,meta:meta(43+i/10,-71),rain:'area',rows:{area:rows(new Map([...m,['2008-08-13',.7]]))}})),
    {id:'KFAR',meta:meta(28,-80),rain:'iem',rows:{iem:[['2026-11-02','80','70','11.51','0']]}}];
  const out=screen(loaded,number,()=>{});assert.deepEqual([...out.keys()],['KSFM']);
  assert.equal(loaded[0].rows.iem.at(-1)[3],'None','33 inches is over the usual limit and still blanked');assert.equal(loaded.at(-1).rows.iem[0][3],'11.51');
  const csv='station,day,max_temp_f,min_temp_f,precip_in,snow_in\nSFM,2017-04-01,40,30,25.45,1.0\nSFM,2010-07-03,81,61,0.2,None\n';
  assert.equal(blankRain(csv,out.get('KSFM')),csv.replace('25.45','None'));assert.equal(blankRain('nothing here',new Set(['x'])),'nothing here');
}
{ // shipped, linked and asking for the same script versions as the main page
  const refresh=read('refresh.py'),page=read('digest/index.html'),main=read('index.html');
  for(const f of ['digest/index.html','digest/app.js','digest.js'])assert.ok(refresh.includes(`'${f}'`),f);
  for(const f of ['history-ranks.js','unusual.js','city-names.js'])assert.equal(page.match(new RegExp(f+'\\?v=\\d+'))[0],main.match(new RegExp(f+'\\?v=\\d+'))[0],f);
  assert.equal(main.split('href=\\"digest/\\"').length+main.split('href="digest/"').length,3,'one link on the home page');
}
console.log('PASS: archive ranks, finished weeks, records, words, feed, rain screen and shipped files.');

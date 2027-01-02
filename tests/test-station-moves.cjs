const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const M=require('../station-moves.js'),root=path.join(__dirname,'..');
// Sentences about moves
assert.equal(M.history('KMHT'),'The weather station was moved about 2,838 feet southeast on August 4, 2022.');
assert.match(M.history('KGSP',true),/about 2\.4 km north-northeast on December 2, 2019, because of construction\.$/);
assert.match(M.history('KORH',true),/12 meters northwest in July 2008\.$/);
assert.match(M.history('KBOS'),/0\.3 miles south on May 13, 1987\. NOAA’s notes from 2022 say .* since it began in April 1996\.$/);
assert.match(M.history('KELM'),/It was moved about 87 feet .* had not moved since August 26, 2017\.$/);
assert.match(M.history('KSAV'),/was moved between March 2008 and September 2009\.$/);
// What is not known is said, and why
assert.match(M.history('KDEN'),/do not describe a move/);assert.match(M.history('KSFM'),/keeps no notes/);assert.match(M.history('CYOW'),/only U\.S\. stations/);
// Changes nearby
assert.equal(M.near('KBWI').length,3);assert.deepEqual(M.near('KDEN'),[]);
// A line on yearly charts, only for dated moves inside the chart
{
  const chart=(a,b)=>({xAxis:{data:Array.from({length:b-a+1},(_,i)=>String(a+i))},grid:{top:12},series:[{}]}),lines=o=>o.series[0].markLine.data;
  const o=chart(2000,2026);assert.equal(M.mark(o,'KMHT'),true);assert.deepEqual(lines(o).map(d=>d.xAxis),['2022']);assert.equal(o.grid.top,26);assert.equal(lines(o)[0].label.align,'right');
  for(const [id,a,b] of [['KMHT',2000,2021],['KSAV',2000,2026],['KPKB',2000,2026],['KDEN',2000,2026]]){const n=chart(a,b);assert.equal(M.mark(n,id),false,id);assert.equal(n.series[0].markLine,undefined)}
  const c=chart(1955,1970);M.mark(c,'KCAD');assert.deepEqual(lines(c).map(d=>[d.xAxis,d.label.show]),[['1961',true],['1962',false],['1963',false]]);
}
// Every entry is well formed, and no station is said both to have moved and to have stayed
const WAY=/^(|(north|south|east|west|northeast|northwest|southeast|southwest)|(north|south|east|west)-(north|south)(east|west))$/;
for(const id of M.ids()){
  assert.match(id,/^[A-Z0-9]{4}$/);assert.doesNotMatch(M.history(id),/undefined|NaN| {2}|\.\./,id);
  let last='';for(const m of M.moves(id)){
    assert.match(m.on,/^(\d{4}(-\d\d(-\d\d)?)?)?$/,id);assert.match(m.way,WAY,id);assert.ok(m.on>=last,id);last=m.on;
    const since=M.history(id).match(/not moved since (?:it began in )?.*?(\d{4})\.$/);if(since&&m.on)assert.ok(m.on.slice(0,4)<=since[1],id);
  }
  for(const row of M.near(id))assert.ok(row.length===2&&row[1].endsWith('.'),id);
}
// Every page that loads the cautions loads the moves first
for(const [page,to] of [['index.html','./'],['checkup/index.html','../'],['digest/index.html','../']]){
  const t=fs.readFileSync(path.join(root,page),'utf8'),a=t.indexOf(`src="${to}station-moves.js?v=2"`);assert.ok(a>0&&a<t.search(/src="[^"]*notes\.js/),page);
}
console.log('PASS: station moves.');

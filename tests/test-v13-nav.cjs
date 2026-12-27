const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(new URL('../index.html',require('node:url').pathToFileURL(__filename)),'utf8'), context=vm.createContext({ URLSearchParams,location:{hash:'#/KPSM/1980-2026/region/1991/8/19/2?replay=1&other=ignore'}, state:{meta:{id:'KPSM',tz:'America/New_York'},route:null,contextDate:'1991-08-19'},FULL_FROM:1900,periodOf:()=>[1980,2026],C:{UNIT_SYSTEMS:{},esc:s=>s.replaceAll('&','&amp;'),MONTHS:['January','February','March','April','May','June','July','August']},OfficialCalendar:{today:()=> '2026-12-15'} });
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
vm.runInContext(take('  function hashQuery()', '  function getState(')+take('  function link(route','  const compareLink')+take('  function validDay(', '  function updateContext(')+take('  function contextLink(', '  function changeContextDate(')+take('  const isHistory =','  function navTree(')+take('  function parseHash()', '  /** Load (or reuse)'),context);
const run=z=>vm.runInContext(z,context);
assert.equal(run("state.route=parseHash();stationSwitchLink('KCON')"),'#/KCON/1980-2026/region/1991/8/19/2?replay=1');
assert.equal(run("location.hash='#/KPSM/1980-2026/h/2006/12/1';state.route=parseHash();stationSwitchLink('KCON')"),'#/KCON/1980-2026/h/2006/12/1');
assert.equal(run("location.hash='#/KPSM/1980-2026/m/8';state.route=parseHash();stationSwitchLink('KCON')"),'#/KCON/1980-2026/m/8');
assert.equal(run("historyLink('h/1975',1975)"),'#/KPSM/1975-2026/h/1975');
assert.match(run("location.hash='#/KPSM/1980-2026/h/1991/8/19';state.route=parseHash();dateTrail()"), /href="#\/KPSM\/1980-2026\/h\/1991\/8">August/);
assert.match(run("contextBar('storms')"), /href="#\/KPSM\/1980-2026\/events" aria-current="page"/);
assert.match(run("contextBar('records')"), /href="#\/KPSM\/1980-2026\/records" aria-current="page"/);
assert.match(run("contextBar('h/1991')"), /href="#\/KPSM\/1980-2026\/h\/1991\/8\/19" aria-current="page"/);
{
  // one line names the station once for each layout; the other names the years it covers
  run("state.meta={id:'KPSM',tz:'America/New_York',name:'Portsmouth',state:'NH',full:'Pease Air Force Base / Portsmouth'}");
  const bar=run("contextBar('now')");
  assert.equal(bar.match(/<b>Portsmouth, NH<\/b>/g).length,2);
  assert.match(bar,/data-context-more aria-expanded="false" aria-controls="stationPanel"/);
  run("state.meta={id:'KXYZ',tz:'UTC',name:'KXYZ'}");
  assert.match(run("contextBar('now')"),/<b>KXYZ<\/b><small>Change station/);
}
// page headings leave the station's name to that line
for(const line of src.split('\n'))if(line.includes('pageHead('))assert.doesNotMatch(line,/pageHead\([^,]*(?:meta\.id|M_\(\)\.id|UI\.place\(\))/,line.slice(0,140));
console.log('PASS: station switch, legacy route parsing, history periods, and active main sections.');

const assert=require('node:assert/strict');
const {test}=require('node:test');
const {parseText,weatherText}=require('../event-replay.js').test;
const {parseProduct,searchText}=require('../nws-search.js').test;
const lo=Date.UTC(1993,2,13),hi=Date.UTC(1993,2,15), meta={lat:43.08,lon:-70.82};
const body='AREA FORECAST DISCUSSION\nNATIONAL WEATHER SERVICE PORTLAND ME\n220 PM EST SUN MAR 14 1993\nWILL DROP SNW ADVSY NRN ME.';
const old='\x01\n000 \nTTAA00 KPWM 141920\n\n'+body+'\x03\n';
const expected=Date.UTC(1993,2,14,19,20);
test('IEM legacy SFD without a PIL line retains the original text and time',()=>{
  for(const parse of [parseText,parseProduct]){
    const [x]=parse(old,'SFDPWM',lo,hi);
    assert.equal(x.at,expected);
    assert.equal(x.pil,'SFDPWM');
    assert.match(x.text,/WILL DROP SNW ADVSY/);
    assert.deepEqual(parse('ERROR: Could not Find: SFDGYX','SFDGYX',lo,hi),[]);
  }
});
test('historical replay and phrase search include archived predecessors and deduplicate identical texts',async()=>{
  const seen=[];
  globalThis.Data={getText:async raw=>{
    const u=new URL(raw),p=u.searchParams.get('pil');seen.push(p);
    if(u.host==='api.weather.gov')return JSON.stringify({properties:{gridId:'GYX'}});
    if(p==='SFDPWM')return old;
    if(p==='AFDGYX')return 'FXUS61 KGYX 141920\nAFDGYX\n'+body;
    return 'ERROR: Could not Find: '+p;
  }};
  const replay=await weatherText(meta,lo,hi);
  assert.equal(replay.rows.length,1);
  assert.deepEqual(replay.missing,[]);
  assert.ok(seen.includes('SFDGYX')&&seen.includes('SFDPWM'));
  const search=await searchText(meta,{a:lo,b:hi,lo,hi},'AFD','drop snw');
  assert.equal(search.rows.length,1);
  assert.deepEqual(search.failed,[]);
  assert.equal(search.rows[0].at,expected);
});

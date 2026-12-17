const assert=require('node:assert/strict');
const {test}=require('node:test');
require('../live-stations.js');
const {searchText}=require('../nws-search.js').test;
const S=globalThis.StationLive, at=Date.UTC(2026,11,13,2,55);
test('archive parses real observation fields and chooses reports at/before radar clock',async()=>{
  globalThis.StationWeather={pressureTendency:metar=>metar.includes('52016')?'tendency':null};
  const good={id:'KPSM',sid:'PSM',net:'NH_ASOS'},bad={id:'KSFO',sid:'SFO',net:'CA_ASOS'};
  const {rows,failed}=await S.history([good,bad],async raw=>{
    const q=new URL(raw).searchParams;
    if(q.get('network')===bad.net)throw Error('Server unavailable');
    assert.ok(q.getAll('data').includes('mslp'));
    assert.ok(q.getAll('data').includes('metar'));
    return 'station,valid,tmpf,dwpf,drct,sknt,gust,mslp,skyc1,skyc2,wxcodes,metar\nPSM,2026-12-13 02:55,32,24,270,10,17,1013.2,FEW,BKN,-SN,KPSM 130255Z 27010G17KT 5SM -SN FEW010 BKN020 00/M04 RMK 52016';
  },{start:at-3600000,end:at+3600000,now:at});
  const reports=rows.get(good.id);
  assert.ok(failed.has(bad.id));
  assert.equal(S.atFrame(reports,at-1),null);
  assert.equal(S.atFrame(reports,at+90*60000+1),null);
  const report=S.atFrame(reports,at+5*60000);
  assert.equal(report.skyCode,6);
  assert.equal(report.slp,1013.2);
  assert.equal(report.tendency,'tendency');
  assert.ok(Math.abs(report.gust-19.56)<.01);
  assert.match(S.radarUrl(at+4*60000),/N0Q-202612130255/);
  assert.match(S.radarUrl(Date.UTC(2002,0,1,4,15)),/N0R-200201010415/);
});
test('long product search splits windows and retains matches when one chunk fails',async()=>{
  const DAY=86400000, a=Date.UTC(2022,0,18,5), b=a+130*DAY,seen=[],progress=[];
  globalThis.Data={getText:async raw=>{
    const url=new URL(raw);
    if(url.host==='api.weather.gov')return JSON.stringify({properties:{gridId:'GYX'}});
    const t=Date.parse(url.searchParams.get('sdate')),hi=Date.parse(url.searchParams.get('edate'));
    assert.ok(hi-t<=16*DAY);
    if(url.searchParams.get('pil')==='SFDGYX')return 'ERROR: Could not Find: SFDGYX';
    seen.push(t);
    if(t===a+16*DAY)throw Error('Unavailable');
    const iso=new Date(t+3600000).toISOString();
    return 'FXUS61 KGYX '+iso.slice(8,10)+iso.slice(11,16).replace(':','')+'\nAFDGYX\nDamaging\n wind possible.';
  }};
  const result=await searchText({lat:43.08,lon:-70.8},{a,b,lo:a,hi:b},'AFD','damaging wind',undefined,(n,max)=>progress.push([n,max]));
  assert.equal(seen.length,9);
  assert.equal(result.failed.length,1);
  assert.equal(result.rows.length,8);
  assert.ok(result.rows[0].at>result.rows[7].at);
  assert.deepEqual(progress.at(-1),[18,18]);
});

import assert from 'node:assert/strict';
import '../live-stations.js';
import '../station-symbols.js';
import '../station-model.js';

const raw=`station,valid_gmt,tmpf,dwpf,sknt,drct,vsby,metar
PSM,2026-12-09 13:55,40,26,7,240,10,KPSM 091355Z 24007KT 10SM OVC065 04/M03 A2996 RMK AO2A SLP149 T00441031
DAW,2026-12-09 13:51,38,27,0,0,10,KDAW 091351Z AUTO 00000KT 10SM BKN065 03/M03 A2997 RMK AO2 SLP149 T00331028 TSNO
MWN,2026-12-09 13:52,18,18,44,280,0,KMWN 091352Z 28044G52KT 0SM -SHSN FZFG BLSN VV000 M08/M08 RMK VRY LGT ICG
TST,2026-12-09 13:52,0,0,0,0,0,KTST 091352Z VRB03G07MPS 1/2SM -FZRA BR SCT009 OVC013 00// A2960 RMK AO2 SLP982 T0000
NIL,2026-12-09 13:52,0,0,0,0,0,KNIL 091352Z NIL`;
const [psm,daw,mwn,tst,nil]=StationLive.decodeCurrent(raw);
assert.equal(psm.slp,1014.9);
assert.equal(psm.skyCode,8);
assert.equal(psm.windKt,7);
assert.equal(psm.direction,240);
assert.equal(psm.weather,'');
assert.equal(daw.windKt,0);
assert.equal(daw.skyCode,6);
assert.equal(mwn.skyCode,9);
assert.equal(mwn.weather,'-SHSN FZFG BLSN');
assert.equal(mwn.visibility,0);
assert.equal(tst.slp,998.2);
assert(tst.variable&&Number.isNaN(tst.direction)&&tst.windKt>5.8);
assert.equal(tst.skyCode,8);
assert.equal(tst.weather,'-FZRA BR');
assert(Number.isNaN(tst.dew)&&Number.isNaN(mwn.slp));
assert(Number.isNaN(nil.wind)&&Number.isNaN(nil.temp)&&Number.isNaN(nil.visibility));
assert.equal(StationModel.pressure(1000),'000');
assert.equal(StationModel.pressure(1000.8),'008');
assert.equal(StationModel.pressure(998.2),'982');
for(const code of ['-DZ','RA','+RA','-SN','FZRA','BR','TSRA','-RASN','PL'])assert(StationModel.wxChoice(code),code);
assert.notEqual(StationModel.wxChoice('RA').value,StationModel.wxChoice('-DZ').value);
assert.match(StationModel.model(psm,'KPSM'),/rotate\(240\)/);
assert.match(StationModel.model(daw,'KDAW'),/sm-calm/);
assert.match(StationModel.model(tst,'KTST'),/y="-25">VRB</,'above the temperature, not over it');
assert.doesNotMatch(StationModel.model(mwn,'KMWN'),/sm-pressure/);
assert.match(StationModel.model(mwn,'KMWN'),/sm-wx/);
assert.match(StationModel.model({windKt:55,direction:315},'TEST'),/sm-flag/);
assert.deepEqual([...StationModel.layout([{id:'A',home:true,available:true,x:10,y:20},{id:'B',visible:true,available:true,x:20,y:25},{id:'C',visible:true,available:true,x:130,y:25},{id:'D',visible:true,available:false,x:300,y:25}])],['A','C']);
console.log('PASS: METAR weather, cloud coverage, visibility, pressure, calm/variable winds, WMO glyphs, and map declutter.');

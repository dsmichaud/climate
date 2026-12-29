// Wind on the Now page and today's page: one merged list, gaps filled from the report text, and records of a day still under way.
const assert=require('node:assert/strict');
require('../station-weather.js');require('../live-stations.js');
const {rawWind,fromIem}=globalThis.StationWeather,{merge,daily}=globalThis.StationLive,U=require('../unusual.js'),{date}=require('../history-ranks.js');
const KT=1.150779448,near=(a,b)=>assert.ok(Math.abs(a-b)<.01,a+' is not '+b);
const at=t=>Date.parse('2026-12-28T'+t+':00Z'),raw='KPSM 282255Z 02028G36KT 1 1/4SM +RA BR OVC012 06/04 A2962 RMK AO2A PK WND 03040/23 SLP034';
const w=rawWind(raw,at('22:55'));
assert.equal(w.dir,20);near(w.wind,28*KT);near(w.gust,36*KT);near(w.peak,40*KT);assert.equal(w.peakTime,at('22:23'));
assert.equal(rawWind('KPSM 282305Z 02028KT RMK PK WND 03040/2250',at('23:05')).peakTime,at('22:50'));
assert.equal(rawWind('KPSM 282305Z 02028KT RMK PK WND 03040/50',at('23:05')).peakTime,at('22:50'));
const vrb=rawWind('KPSM 282255Z VRB03KT 10SM');assert.ok(vrb.variable&&Number.isNaN(vrb.dir));near(vrb.wind,3*KT);
near(rawWind('EGLL 281200Z 24010MPS').wind,10*1.94384449*KT);
assert.ok(Number.isNaN(rawWind('').wind)&&Number.isNaN(rawWind(undefined).peak));
// NWS decoded no sustained wind; the report text has it
const nws=[{at:at('22:55'),value:42,td:40,wind:NaN,gust:36*KT,raw}];
near(merge(nws,[])[0].wind,28*KT);near(daily(merge(nws,[]),at('05:00'),at('23:00')).gust,40*KT);
// no text either: IEM's row for the same minute fills it, and the peak in the remarks counts toward the day
const iem=[{...fromIem({tmpf:'42',dwpf:'40',drct:'20',sknt:'28',gust:'36',peak_wind_gust:'40',peak_wind_time:'2026-12-28 22:23',vsby:'1.25',p01i:'0.50',mslp:'M',metar:raw}),at:at('22:55'),raw}];
const both=merge([{...nws[0],raw:''}],iem);
assert.equal(both.length,1);near(both[0].wind,28*KT);assert.equal(both[0].value,42);assert.equal(both[0].precip,.5);
near(daily(both,at('05:00'),at('23:00')).gust,40*KT);
near(daily(both,at('22:30'),at('23:00')).gust,36*KT); // a peak before midnight belongs to the day before
// a day still under way: a cool high so far or a mild low so far proves nothing
const base=date(1950,0,1),n=date(2026,11,28)-base,series=f=>({base,data:Array.from({length:n},(_,i)=>f(i)),years:76,name:'Test'});
const fields={hi:series(i=>38+i%9),lo:series(i=>20+i%9),p:series(i=>i%7/10)},t=base+n;
const soFar=(x,partial)=>U.day(fields,t,{hi:40,lo:25,p:0,...x},t-1,partial);
assert.equal(soFar({hi:20,lo:40},true).headline,'Nothing unusual so far today');
assert.equal(soFar({hi:20,lo:40},false).level,'rare');
assert.ok(U.broken(soFar({p:3},true)));
assert.ok(!U.broken(soFar({p:.6},true)),'a tie is not a broken record');
console.log('PASS: raw winds, peak-wind remarks, merged reports and records on a day still under way.');

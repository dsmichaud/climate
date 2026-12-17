import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {render,test:{analysis,curve,crossing,dateRange,graph,rowsByDate,season,sliceDates,MODES}}=require('../thresholds.js');
const rows=[];
for(const [y,hot,freeze] of [[2021,'06-10','11-10'],[2022,'07-07','11-01'],[2023,'07-20','10-25'],[2024,'08-05','11-15']]){
 for(const date of dateRange(y+'-01-01',y+'-12-31')){
   const d=date.slice(5);
   rows.push({date,hi:y===2024?88:d>=hot&&d<='08-27'?95:78,lo:d===freeze?27:d==='04-30'?30:45});
 }
}
for(const date of dateRange('2026-07-01','2026-12-10')){
 rows.push({date,hi:85,lo:date==='2026-11-20'?28:39}); // stayed at 28 since Nov 20
}
const fx=rowsByDate([{date:'2026-12-11',hi:45,lo:34},{date:'2026-12-12',hi:45,lo:26},{date:'2026-12-14',hi:49,lo:35}]);
const obs=rowsByDate(rows), mode=MODES.coldFall;
const cold=analysis(obs,fx,mode,2026,'2026-12-10',27);
assert.equal(cold.observed.get('2026-12-10'),28);
assert.equal(cold.forecast.get('2026-12-11'),28);
assert.equal(cold.forecast.get('2026-12-12'),26);
assert.equal(cold.forecast.get('2026-12-13'),null);
assert.equal(cold.forecast.get('2026-12-14'),26);
assert.equal(cold.joinForecast,'2026-12-10');
assert.equal(cold.obsCross,null);
assert.equal(cold.fxCross,'2026-12-12');
const warm=analysis(obs,fx,MODES.warmFirst,2022,'2026-12-10',90);
assert.equal(warm.obsCross,'2022-07-07');
assert.equal(warm.paths.map(p=>p.year).join(), '2021,2023,2024'); // exclude highlight and incomplete year
assert.equal(warm.crossings.map(x=>x.cross).join(), '2021-06-10,2023-07-20'); // 2024 never crossed
const band=warm.historical.find(x=>x.date==='2022-06-15');
assert.deepEqual([band.min,band.max],[78,95]); // one season has crossed while the others have not
assert.equal(crossing(obs,season(2022,MODES.warmLast),MODES.warmLast,90),'2022-08-27');
assert.equal(crossing(obs,season(2022,MODES.coldSpring),MODES.coldSpring,32),'2022-04-30');
const zoom=sliceDates(2026,mode,'2025-12-01','2025-12-31','m12');
assert.equal(zoom[0],'2026-12-01');
assert.equal(cold.observed.get(zoom[0]),28); // zoom does not recompute season
const short=sliceDates(2024,MODES.warmFirst,'2024-02-01','2024-12-31','30');
assert.equal(short.length,30); assert.equal(short[29],'2024-03-01'); // leap day preserved
assert.equal(rowsByDate([{date:'2025-02-29',hi:80},{date:'2024-02-29',hi:0,lo:null}]).size,1);
assert.equal(rowsByDate([{date:'2024-02-29',hi:0,lo:null}]).get('2024-02-29').hi,0);
const svg=graph(cold,zoom,mode,27,v=>v+'°F',390);
assert.match(svg,/<svg/);assert.match(svg,/stroke-dasharray="6 4"/);assert.match(svg,/Forecast Dec 10: 28°F/);assert.match(svg,/viewBox="0 0 390 300"/);
assert.match(svg,/stroke="#8899a5"/);assert.doesNotMatch(svg,/NaN/);
class Mock {
 clientWidth=375;
 isConnected=true;
 get innerHTML(){return this.html}
 set innerHTML(value){this.html=value;this.parts={}}
 querySelector(k){return this.parts[k]??={};}
}
let resolve;
const el=new Mock();render(el,{rows,year:2026,today:'2026-12-10',forecast:new Promise(r=>{resolve=r})});
assert.match(el.innerHTML,/Forecast loading/);
el.querySelector('[data-th-mode]').onchange({target:{value:'coldFall'}});
el.querySelector('[data-th-temp]').onchange({target:{value:'27'}});
resolve([{date:'2026-12-11',lo:34},{date:'2026-12-12',lo:26}]);await Promise.resolve();
assert.match(el.innerHTML,/Forecast crossing:<\/strong> Dec 12/);
el.querySelector('[data-th-period]').onchange({target:{value:'30'}});
assert.match(el.innerHTML,/Start date/);
el.querySelector('[data-th-year]').onchange({target:{value:'2021'}});
assert.match(el.innerHTML,/2021 observed/);assert.doesNotMatch(el.innerHTML,/Forecast crossing/);
console.log('PASS: early/late crossings, other-year historical band, 28°F→26°F forecast step, missing observations, date zoom, and forecast-backed rendering.');

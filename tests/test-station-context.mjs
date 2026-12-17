import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const helpers = source.slice(source.indexOf('  function validDay('),source.indexOf('  function contextBar('));
const state = { meta:{ id:'KPSM',tz:'America/New_York' },period:[2024,2026] };
let params = '';
const OfficialCalendar = {
  today:()=> '2026-12-08',
  date:(y,m,d)=>[y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-')
};
const ctx = vm.createContext({ state, OfficialCalendar, FULL_FROM:1900,
  hashQuery:()=>new URLSearchParams(params),
  periodOf:()=>state.period,
  isHistory:p=>['h','hw','hs','graphs'].includes(p),
  link:(path,id,period)=>'#/'+(id||state.meta.id)+'/'+period.join('-')+'/'+path });
const { validDay, updateContext, contextView, contextLink } = vm.runInContext(helpers+'\n({validDay,updateContext,contextView,contextLink})',ctx);
assert.equal(validDay('2024-02-29'),true);
assert.equal(validDay('2026-02-29'),false);
assert.equal(validDay('2026-10-00'),false);
assert.equal(contextLink('history'),'#/KPSM/2024-2026/graphs');
assert.equal(contextLink('region'),'#/KPSM/2024-2026/region');
updateContext({page:'region',args:[2026,10,29,3]});
assert.equal(contextLink('timeline'),'#/KPSM/2024-2026/region/2026/10/29/3?replay=1');
updateContext({page:'h',args:[2026,10,29]});
assert.equal(contextLink('region'),'#/KPSM/2024-2026/region/2026/10/29/3');
assert.equal(contextLink('history',undefined,{id:'KCON'}),'#/KCON/2024-2026/h/2026/10/29');
assert.equal(contextLink('history','1950-01-01'),'#/KPSM/1950-2026/h/1950/1/1');
params='archive=1';
assert.equal(contextView({page:'region'}),'archive');
assert.equal(contextLink('archive'),'#/KPSM/2024-2026/region/2026/10/29/3?archive=1');
params='';
updateContext({page:'h',args:[2026,12,9]});
assert.equal(state.contextDate,'2026-10-29');
updateContext({page:'h',args:[2026,10,28]});
assert.equal(state.contextLength,1);
console.log('PASS: validated dates, view links, multi-day context, station switches and period expansion.');

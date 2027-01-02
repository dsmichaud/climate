const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const {parts,join,series,sources,reference,matchesIdentity,index,coverage,selectedRows,result}=require('../climate-check.js');
const airports=read('stations.txt').split(/\r?\n/).filter(s=>/^K/.test(s)).map(line=>line.split(/\s/)[0]);
for(const id of airports)assert.ok(reference(id).ghcn,id);
assert.equal(reference('KPSM').start,null);
assert.equal(reference('KCON').start,1868);
assert.equal(reference('KMDW').area,'MDW3SW');
assert.equal(reference('KCON').area,'CONthr');
assert.equal(matchesIdentity({sids:['KCON 5','USW00014745 6']},'KCON'),true);
assert.equal(matchesIdentity({sids:['KCON 5','USW00004743 6']},'KCON'),false);
assert.equal(matchesIdentity({sids:['PWMthr 9']},'CONthr'),false);
const rows=[['1874-04-01','84','52','1.5','19'],['1901-04-01','80','42','T','9'],
 ['1941-04-01','76','38','0','T'],['2026-04-01','76','44','M','M']];
const area=index(selectedRows(rows,'PWMthr'));
const day=k=>result(area,'2026-04-01',k);
assert.equal(day('hi').comparison,'Tied');
assert.equal(day('hi').count,1);
assert.equal(day('hiLo').comparison,'Broken');
assert.equal(day('lo').full,38);
assert.equal(day('loHi').full,76);
assert.equal(day('p').full,1.5);
assert.equal(day('snow').full,9);
assert.equal(day('snow').comparison,'No reading');
assert.equal(result(index(rows),'2026-04-01','hi').full,84);
assert.equal(result(index([['2024-02-29','32','15','T','0']]),'2024-02-29','p').record,false);
{ // Midway: the airport, then 3SW from September 1980 through 2011, then the airport, with gaps filled from the other
  const airport=[['1980-08-31','85','63','1.55','0.0'],['1980-09-01','81','66','1.02','M'],['1997-06-01','70','50','M','M'],['2012-01-01','44','30','0.02','M']];
  const observer=[['1980-09-01','80','M','1.00','0.0'],['1983-12-23','-3','-17','T','T'],['1997-06-01','71','51','0.10','0.0'],['2012-01-01','43','29','0.05','T']];
  assert.deepEqual(join('MDW3SW',[airport,observer]),[['1980-08-31','85','63','1.55','0.0'],['1980-09-01','80','66','1.00','0.0'],
    ['1983-12-23','-3','-17','T','T'],['1997-06-01','71','51','0.10','0.0'],['2012-01-01','44','30','0.02','T']]);
  assert.deepEqual(parts('MDW3SW'),['KMDW','MDWI2']);assert.deepEqual(parts('CONthr'),['CONthr']);
}
(async()=>{ // the browser fetches both parts, and the joined series has a name to show
  const real=globalThis.fetch;globalThis.fetch=async url=>({ok:true,json:async()=>({meta:{name:'x',sids:[]},data:[['1983-12-23',String(url).includes('MDWI2')?'-5':'M','M','M','M']]})});
  const x=await series('MDW3SW');globalThis.fetch=real;assert.equal(x.meta.name,'Midway airport and 3SW');assert.equal(x.data[0][1],'-5');
})().catch(e=>{console.error(e);process.exit(1)});
const gap=coverage([['1970-11-23','50','34','T','M'],['2025-11-23','51','M','M','M'],['2026-11-23','68','35','0','M']]);
assert.equal(gap[0][4],'1971–2024');
assert.equal(gap[1][4],'1971–2025');
assert.equal(gap[2][3],2);
assert.equal(gap[3][3],0);
assert.equal(result(index(rows),'1941-04-01','lo').count,2);
console.log('PASS: station identities, NWS element-specific starts, archive gaps, traces and ties.');
// A link from the day view must satisfy the analog finder's coverage rule.
const html=read('index.html');
const analogWindow=vm.runInNewContext(html.slice(html.indexOf('  function analogWindow('),html.indexOf('  function historyDay(y, m, dd)'))+';analogWindow');
const grid={nDays:3};
for(const k of ['T','Td','W','V','SLP'])grid[k]=Array(72).fill(NaN);
const choose=()=>analogWindow(grid,1,'2026-11-04','2026-11-30');
assert.equal(choose(),null);
for(const k of ['T','Td','W','V','SLP'])for(const h of [13,15,16,17])grid[k][24+h]=1;
grid.T[39]=77;
assert.equal(choose().radius,2);
assert.equal(choose().hour,15);
assert.equal(choose().keys.length,5);
assert.ok(/RADII_H = \[2, 6, 12, 24/.test(html),'every length the link can ask for is offered');
for(const k of ['T','Td','W','V','SLP'])grid[k].fill(1);
grid.T[39]=77;
assert.equal(choose().radius,24);
assert.equal(analogWindow(grid,1,'2026-11-04','2026-11-04').radius,6);

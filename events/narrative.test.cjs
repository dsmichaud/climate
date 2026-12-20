const assert=require('node:assert/strict');
const {summarize,extract,peers,weather}=require('./narrative.js');
const text='station,valid,tmpf,mslp,sknt,gust,drct,vsby,wxcodes\n'+
 'PSM,2017-03-14 14:58,32.5,999,25,36,50,0.12,SN BLSN\n'+
 'PSM,2017-03-14 15:58,32.7,994.2,28,42,40,0.12,SN BLSN\n'+
 'PSM,2017-03-14 16:58,33,990.1,27,45,50,0.62,-SNPL BLSN\n';
const reports=extract(text,'2017-03-14','2017-03-14'),H=3600000;
const q={series:{KPSM:reports},id:'KPSM',start:Date.UTC(2017,2,14,14,30),end:Date.UTC(2017,2,14,16,30)};
const found=summarize(q),summary=found.lines.join(' ');
assert.match(summary,/42 kt from the NE/);
assert.match(summary,/fell 4.8 hPa/);
assert.match(summary,/0.12 mi/);
assert.doesNotMatch(summary,/45 kt|ice pellets/);
assert.equal(found.marks.find(m=>m.title==='Peak gust').ts,reports[1].ts);
assert.match(summarize({...q,context:true}).lines.join(' '),/Outside the match.*45 kt/);
assert.match(summarize({...q,end:q.end+H}).lines.join(' '),/ice pellets and snow/);
assert.match(summarize({...q,end:q.end+4*H}).lines.join(' '),/Coverage has gaps/);
assert.match(summarize({...q,id:'KDAW'}).lines[0],/No routine reports/);
assert.equal(weather('FZRA BR'),'freezing rain');
assert.equal(weather('BLSN VCSH'),'');
const meta={tz:'America/New_York',lat:43,lon:-71};
assert.deepEqual(peers({a:meta,b:{...meta,lat:44},c:{...meta,lat:35},d:{...meta,tz:'America/Chicago'}},'a'),['b']);
const none=extract('station,valid,tmpf,mslp,gust\nPSM,2017-03-14 14:58,M,M,110','2017-03-14','2017-03-14');
assert.doesNotMatch(summarize({...q,series:{KPSM:none}}).lines.join(' '),/null|NaN|110|°F| hPa/);
console.log('Narrative tests passed');

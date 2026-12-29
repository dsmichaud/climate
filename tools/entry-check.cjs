// Entry check: looks over a station's whole history before it joins the site, and writes checkup/entries/ID.md.
//     node tools/entry-check.cjs WORK ID [ID ...]
// WORK is a scratch folder outside the repository. The station's files are built there by refresh.py, just as the nightly
// build would, unless WORK/data/ID already has them. Nothing on the site changes. What to do with the result: checkup/README.md.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),{execFileSync}=require('node:child_process');
const {Records,reading}=require('../nightly/records.cjs'),{fromRows,ownDaily}=require('../checkup/nightly.cjs'),{near,MILES,FEET}=require('./checkup-neighbors.cjs');
const {entry,LIMIT}=require('../checkup/entry.cjs'),{RULE}=require('../checkup/check.js'),Q=require('../quality.js');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'checkup','entries');
const FETCH=`import sys
sys.path.insert(0,sys.argv[1])
import json,os,refresh
work,ids=sys.argv[2],sys.argv[3:]
os.makedirs(work+'/data',exist_ok=True);os.makedirs(work+'/cache',exist_ok=True)
p=work+'/data/index.json'
idx=json.load(open(p)) if os.path.exists(p) else {'stations':{}}
known=refresh.station_list(sys.argv[1])
for i in ids:
    refresh.do_station(i,work,work+'/cache',idx,known,gz=True);refresh.write_index(work,idx)`;

/** The station's daily values in the order the station pages use: the report's own high and low, then NOAA, then the
    airport's summary. Rain is NOAA's, then the summary. NOAA values taken from hourly readings (flag H) come last. */
function shown({daily,noaa,reports}){
  const own={hi:new Map(),lo:new Map(),rain:new Map()},set=(k,d,v,a,b)=>{if(v>=a&&v<=b)own[k].set(d,v)};
  const rows=text=>{const [head,...lines]=(text||'').trim().split(/\r?\n/),h=head.split(',');return lines.map(l=>{const f=l.split(',');return Object.fromEntries(h.map((n,i)=>[n,f[i]]))})};
  const official=rows(noaa),by=(r,late)=>{for(const [k,n] of [['hi','tmax'],['lo','tmin']])if((r[n+'_origin']==='H')===late)set(k,r.date,parseFloat(r[n]),-90,140)};
  for(const r of official)by(r,true);
  for(const r of rows(daily)){set('hi',r.day,parseFloat(r.max_temp_f),-90,140);set('lo',r.day,parseFloat(r.min_temp_f),-90,140);set('rain',r.day,parseFloat(r.precip_in),0,30)}
  for(const r of official){by(r,false);set('rain',r.date,parseFloat(r.prcp),0,30)}
  for(const [d,[hi,lo]] of Object.entries(reports||{})){if(hi!=null)set('hi',d,hi,-90,140);if(lo!=null)set('lo',d,lo,-90,140)}
  for(const [d,v] of own.hi){const w=own.lo.get(d);if(w!==undefined&&(v<w||v-w>70)){own.hi.delete(d);own.lo.delete(d)}}
  return own;
}
/** NOAA's own highs and lows, without those it took from hourly readings. */
function official(text){const x={hi:new Map(),lo:new Map()};if(!text)return null;const [head,...lines]=text.trim().split(/\r?\n/),h=head.split(',');
  for(const l of lines){const f=l.split(',');for(const [k,n] of [['hi','tmax'],['lo','tmin']]){const v=parseFloat(f[h.indexOf(n)]);if(v>=-90&&v<=140&&f[h.indexOf(n+'_origin')]!=='H')x[k].set(f[h.indexOf('date')],v)}}return x}
const book=rows=>({...fromRows(rows,'0'),rain:new Map(rows.map(r=>[r[0],reading(r[3])]).filter(r=>r[1]!==null))});

/** Reports a day and values set aside by quality.js, by year. */
function hourly(dir,id,years){
  const out={};if(!years.length)return out;
  const y0=Math.min(...years),y1=Math.max(...years),g=Q.createGrid(y0,y1,0,id);
  for(const y of years){const p=path.join(dir,y+'.csv');Q.ingestIEM(g,(fs.existsSync(p)?fs.readFileSync(p):z.gunzipSync(fs.readFileSync(p+'.gz'))).toString())}
  Q.finalize(g);
  const end=Date.now()/36e5-g.t0*24;
  for(const y of years){const a=Q.dayIndex(g,y,0,1)*24,b=Math.min(Q.dayIndex(g,y+1,0,1)*24,end);let n=0;for(let h=a;h<b;h++)n+=!Number.isNaN(g.T[h]);out[y]={day:Math.round(n/(b-a)*240)/10,set:0,why:{}}}
  for(const f of Q.qcGrid(g)){const o=out[g.dayY[f.kind==='day'?f.i:Math.floor(f.i/24)]];if(o){o.set++;o.why[f.v]=(o.why[f.v]||0)+1}}
  return out;
}

const MONTHS='January February March April May June July August September October November December'.split(' ');
const month=s=>`${MONTHS[+s.slice(5,7)-1]} ${s.slice(0,4)}`,signed=v=>(v>0?'+':'−')+Math.abs(v).toFixed(1),WORD={hi:'Highs',lo:'Lows'};
/** Years as ranges: 1995 to 1998, 2004. */
function ranges(years){const out=[];for(const y of [...years].map(Number).sort((a,b)=>a-b)){const r=out.at(-1);if(r&&y===r[1]+1)r[1]=y;else out.push([y,y])}return out.map(([a,b])=>a===b?a:`${a} to ${b}`).join(', ')}

const BIG=2.5; // °F. Smaller drifts are only flagged, as on the rest of the site
const some=a=>a.length>8?[...a.slice(0,8),`${a.length-8} more`]:a;
/** What the numbers mean: `settle` needs a decision before the station joins, `know` is worth knowing. */
function verdict(x){
  const settle=[],know=[],blind=[],sure=f=>f.rare>=LIMIT.rare||!x.below&&Math.abs(f.size)>=LIMIT.plain;
  for(const k of ['hi','lo']){
    const s=x[k],w=WORD[k],months=s.drift.judged;
    if(!months)blind.push(`${w} could not be compared with nearby airports`);
    for(const f of s.drift.list)(Math.abs(f.size)>=BIG?settle:know).push(`${w} moved ${signed(f.size)}°F against nearby airports around ${month(f.since)} (${f.agree} of ${f.of} agree)${f.now?'. The nightly check would flag it now':''}.`);
    for(const f of s.faults)if(sure(f))settle.push(`${w} ran about ${signed(f.size)}°F off from ${f.from} to ${f.to}, ${f.rare} times the usual scatter.`);
    const mild=s.faults.filter(f=>!sure(f));
    if(mild.length)know.push(`${w} were 5°F or more off for two weeks or longer in ${ranges(new Set(mild.map(f=>f.from.slice(0,4))))}. This station wanders that much in those seasons, so it was probably weather.`);
    if(s.noaa?.years.length)settle.push(`${w} are often 5°F or more from NOAA's own daily record: ${s.noaa.years.map(y=>`${y.year} (${y.far} of ${y.of} days)`).join(', ')}.`);
    const thin=Object.entries(s.years).filter(([y,v])=>v<LIMIT.year&&y!==s.first.slice(0,4)).map(([y])=>y);
    if(thin.length)know.push(`${w} are missing on more than a tenth of days in ${ranges(thin)}.`);
  }
  const off=r=>r.rare>=LIMIT.rain.rare&&!x.below;
  for(const r of x.rain.stretches)if(off(r))settle.push(`The gauge caught far too ${r.kind==='low'?'little':'much'} from ${month(r.from)} to ${month(r.to)}: ${r.got} in, where nearby airports suggest about ${r.usual}.`);
  const odd=x.rain.stretches.filter(r=>!off(r));
  if(odd.length)know.push(`Rain was far from the nearby airports' for three months or longer in ${ranges(new Set(odd.map(r=>r.from.slice(0,4))))}. Rain is patchy enough here that it was probably weather.`);
  const odds=x.rain.days.map(d=>({...d,bad:d.got>=LIMIT.day.sure&&d.most<=LIMIT.day.none*d.got})),say=a=>some(a.map(d=>`${d.day} (${d.got} in)`)).join(', ');
  if(odds.some(d=>d.bad))settle.push(`Very wet days when no airport nearby had more than a trace of it: ${say(odds.filter(d=>d.bad))}.`);
  if(odds.some(d=>!d.bad))know.push(`Wet days that no airport nearby saw, usually local storms: ${say(odds.filter(d=>!d.bad))}.`);
  if(x.below)know.push('No airport is near its height, so it was compared with airports far below. Only a large fault would show.');
  if(!x.rain.judged)blind.push('Rain could not be compared with nearby airports');
  const hours=Object.entries(x.hourly),few=hours.filter(([y,h])=>h.day<LIMIT.hourly).map(([y])=>y);
  if(few.length)know.push(`Fewer than ${LIMIT.hourly} hourly temperatures a day in ${ranges(few)}, so hourly pages will have holes.`);
  const bad=hours.filter(([,h])=>h.set>=100);
  if(bad.length)know.push(`The quality rules set aside 100 or more hourly values in ${bad.map(([y,h])=>`${y} (${h.set}, mostly ${Object.entries(h.why).sort((a,b)=>b[1]-a[1])[0][0]})`).join(', ')}.`);
  return {result:settle.length?'Settle first':blind.length?'Partly checked':'Ready',settle,know,blind};
}
const HAND='## Checked by hand',EMPTY='Nothing written yet.';
/** The part below the numbers is written by a person or a session, and running the check again keeps it. */
const kept=old=>old?.includes(HAND)?old.slice(old.indexOf(HAND)+HAND.length).trim():EMPTY;
function report(id,meta,x,near,old){
  const v=verdict(x),list=a=>a.length?a.map(t=>'- '+t).join('\n'):'- Nothing found.';
  const say={'Settle first':`${v.settle.length} thing${v.settle.length===1?'':'s'} to settle before it joins.`,'Partly checked':'Nothing wrong was found, but not everything could be checked.',Ready:'Nothing stands in the way.'}[v.result];
  const used=[...new Set(x.plan.flatMap(p=>p.airports))].map(j=>near[j]);
  return `# ${id} ${meta.name||''}: entry check

**${v.result}.** ${say} Checked ${x.today} by \`tools/entry-check.cjs\`.

## To settle

${list([...v.settle,...v.blind.map(b=>b+'.')])}

## Good to know

${list(v.know)}

## What was checked

| | First day | Full years* | Months judged | From |
| --- | --- | --- | --- | --- |
${[['Highs',x.hi],['Lows',x.lo]].map(([n,s])=>`| ${n} | ${s.first} | ${Object.values(s.years).filter(y=>y>=LIMIT.year).length} | ${s.drift.judged} | ${s.drift.first||''} |`).join('\n')}
| Rain | ${x.rain.first} | ${Object.values(x.rain.years).filter(y=>y>=LIMIT.year).length} | ${x.rain.judged} | |

*At least ${LIMIT.year*100}% of days. A drift needs about three and a half years of earlier readings before it can be seen.

Longest gaps in the highs: ${x.hi.holes.map(h=>({...h,n:Math.round((Date.parse(h.to)-Date.parse(h.from))/864e5)+1})).sort((a,b)=>b.n-a.n).slice(0,5).map(h=>`${h.from} to ${h.to} (${h.n} days)`).join(', ')||'none over 30 days'}.

Compared with ${x.below?'airports far below it: ':''}${used.length?used.map(n=>`${n.id} (${n.miles} mi)`).join(', '):`no airport: none within ${MILES} miles and ${FEET.toLocaleString('en-US')} feet of its height follows it closely enough`}.

${HAND}

${kept(old)}
`;
}

async function check(work,id,records){
  const data=path.join(work,'data'),st=JSON.parse(fs.readFileSync(path.join(data,'index.json'))).stations[id];
  if(!st)throw Error(id+' was not built');
  const dir=path.join(data,id),file=n=>[n,n+'.gz'].map(f=>path.join(dir,f)).find(f=>fs.existsSync(f)),load=n=>{const f=file(n);return f?(f.endsWith('.gz')?z.gunzipSync(fs.readFileSync(f)):fs.readFileSync(f)).toString():null};
  const own=shown({daily:ownDaily(data,id),noaa:load('ghcnd.csv'),reports:JSON.parse(load('extrema24.json')||'{}')}),first=[...own.hi.keys(),...own.lo.keys()].sort()[0];
  // The last day that has ended, and that NOAA has had time to publish.
  const today=new Date(Date.now()-2*864e5).toISOString().slice(0,10);
  const compare=async(feet,scatter)=>{
    const around=(await near(st.meta,first,feet)).filter(n=>n.id!==id).sort((a,b)=>a.miles-b.miles);
    await records.update(around.map(n=>n.id));
    const have=around.map(n=>({...n,s:records.read(n.id)})).filter(n=>n.s).map(({s,...n})=>({...n,book:book(s.rows)}));
    return {have,x:entry({own,others:have.map(n=>n.book),noaa:official(load('ghcnd.csv')),today,scatter})};
  };
  let {have,x}=await compare(FEET,LIMIT.scatter);
  // A summit has no airport near its height. Those far below still show a large fault.
  if(!x.hi.drift.judged&&!x.lo.drift.judged){({have,x}=await compare(Infinity,LIMIT.far));x.below=true}
  x.hourly=hourly(dir,id,st.years.filter(y=>fs.existsSync(path.join(dir,y+'.csv'))||fs.existsSync(path.join(dir,y+'.csv.gz'))));
  return {x,meta:st.meta,near:have};
}
async function main([work,...ids]){
  if(!work||!ids.length)throw Error('Use: node tools/entry-check.cjs WORK ID [ID ...]');
  work=path.resolve(work);
  if(!path.relative(ROOT,work).startsWith('..'))throw Error('Keep WORK outside the repository');
  const need=ids.filter(id=>!['','.gz'].some(e=>fs.existsSync(path.join(work,'data',id,'daily.csv'+e))));
  if(need.length)execFileSync('python3',['-c',FETCH,ROOT,work,...need],{stdio:'inherit'});
  const records=new Records(path.join(work,'cache','daily-records'));fs.mkdirSync(OUT,{recursive:true});
  for(const id of ids){
    let found;try{found=await check(work,id,records)}catch(e){console.error(`${id}: not checked. ${e.message}`);process.exitCode=1;continue}
    const {x,meta,near}=found,v=verdict(x);
    fs.writeFileSync(path.join(work,id+'.json'),JSON.stringify(x));
    const page=path.join(OUT,id+'.md');
    fs.writeFileSync(page,report(id,meta,x,near,fs.existsSync(page)?fs.readFileSync(page,'utf8'):''));
    console.log(`${id}: ${v.result}\n${[...v.settle,...v.blind].map(s=>'  '+s).join('\n')}`);
  }
}
module.exports={HAND,EMPTY,verdict,report,ranges,shown};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exit(1)});

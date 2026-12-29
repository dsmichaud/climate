// Days when a station's thermometer was wrong (FALSE in quality.js). NOAA's daily high and low and the ones in the
// reports came from the same thermometer, so they are blanked too, never replaced. refresh.py runs this on the station
// files before anything is built from them. A day's rain added up from a faulty gauge goes too, unless NOAA has the same amount: node false-days.cjs path/to/data
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {falseTemperature,falseRain}=require('./quality.js');
/** Rows of [date, high, low, ...] with the highs and lows of false days set to M, as in NOAA's official series. */
const blankRows=(id,rows)=>rows.map(r=>falseTemperature(id,r[0])?[r[0],'M','M',...r.slice(3)]:r);
/** The same in a CSV with a date column. Everything else is untouched. */
function blankCsv(id,text,date,columns,empty,wrong=falseTemperature){
  const lines=text.split('\n'),n=lines.findIndex(l=>l.split(',').includes(date));if(n<0)return text;
  const head=lines[n].trim().split(','),d=head.indexOf(date),at=columns.map(c=>head.indexOf(c)).filter(i=>i>=0);
  return lines.map((l,i)=>{if(i<=n)return l;const f=l.split(',');if(!wrong(id,f[d],f,at))return l;for(const k of at)if(k<f.length)f[k]=empty;return f.join(',')}).join('\n');
}
/** NOAA's own amounts of rain, by day. */
function rainDays(text){const [head,...rows]=text.trim().split(/\r?\n/),h=head.split(','),d=h.indexOf('date'),p=h.indexOf('prcp');return new Map(rows.map(l=>l.split(',')).filter(f=>f[p]!==undefined&&f[p]!=='').map(f=>[f[d],+f[p]]))}
const blankReports=(id,days)=>Object.fromEntries(Object.entries(days).filter(([d])=>!falseTemperature(id,d)));
/** Writes only files that change, so their age still tells refresh.py when to download them again. */
function run(data,log=console.log){
  for(const id of fs.readdirSync(data)){
    const dir=path.join(data,id);if(!/^[A-Z0-9]{3,4}$/.test(id)||!fs.statSync(dir).isDirectory())continue;
    const edit=(name,change)=>{
      const file=[name,name+'.gz'].map(f=>path.join(dir,f)).find(f=>fs.existsSync(f));if(!file)return;
      const gz=file.endsWith('.gz'),raw=fs.readFileSync(file),old=(gz?z.gunzipSync(raw):raw).toString(),next=change(old);
      if(next!==old){fs.writeFileSync(file,gz?z.gzipSync(next):next);log(id,name,'false days blanked')}
    };
    const noaa=['ghcnd.csv','ghcnd.csv.gz'].map(f=>path.join(dir,f)).find(f=>fs.existsSync(f)),own=noaa?rainDays((noaa.endsWith('.gz')?z.gunzipSync(fs.readFileSync(noaa)):fs.readFileSync(noaa)).toString()):new Map();
    edit('daily.csv',t=>blankCsv(id,t,'day',['precip_in'],'None',(i,d,f,at)=>falseRain(i,d)&&!(Math.abs(own.get(d)-f[at[0]])<=.05)));
    edit('daily.csv',t=>blankCsv(id,t,'day',['max_temp_f','min_temp_f'],'None'));
    edit('ghcnd.csv',t=>blankCsv(id,t,'date',['tmax','tmin'],''));
    edit('extrema24.json',t=>{const a=JSON.parse(t),b=blankReports(id,a);return Object.keys(a).length===Object.keys(b).length?t:JSON.stringify(b)});
  }
}
module.exports={rainDays,blankRows,blankCsv,blankReports,run};
if(require.main===module)run(process.argv[2]);

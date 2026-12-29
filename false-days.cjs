// Days when a station's thermometer was wrong (FALSE in quality.js). NOAA's daily high and low and the ones in the
// reports came from the same thermometer, so they are blanked too, never replaced. refresh.py runs this on the station
// files before anything is built from them: node false-days.cjs path/to/data
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {falseTemperature}=require('./quality.js');
/** Rows of [date, high, low, ...] with the highs and lows of false days set to M, as in NOAA's official series. */
const blankRows=(id,rows)=>rows.map(r=>falseTemperature(id,r[0])?[r[0],'M','M',...r.slice(3)]:r);
/** The same in a CSV with a date column. Everything else is untouched. */
function blankCsv(id,text,date,columns,empty){
  const lines=text.split('\n'),n=lines.findIndex(l=>l.split(',').includes(date));if(n<0)return text;
  const head=lines[n].trim().split(','),d=head.indexOf(date),at=columns.map(c=>head.indexOf(c)).filter(i=>i>=0);
  return lines.map((l,i)=>{if(i<=n)return l;const f=l.split(',');if(!falseTemperature(id,f[d]))return l;for(const k of at)if(k<f.length)f[k]=empty;return f.join(',')}).join('\n');
}
const blankReports=(id,days)=>Object.fromEntries(Object.entries(days).filter(([d])=>!falseTemperature(id,d)));
/** Writes only files that change, so their age still tells refresh.py when to download them again. */
function run(data,log=console.log){
  for(const id of fs.readdirSync(data)){
    const dir=path.join(data,id);if(!/^[A-Z0-9]{3,4}$/.test(id)||!fs.statSync(dir).isDirectory())continue;
    const edit=(name,change)=>{
      const file=[name,name+'.gz'].map(f=>path.join(dir,f)).find(f=>fs.existsSync(f));if(!file)return;
      const gz=file.endsWith('.gz'),raw=fs.readFileSync(file),old=(gz?z.gunzipSync(raw):raw).toString(),next=change(old);
      if(next!==old){fs.writeFileSync(file,gz?z.gzipSync(next):next);log(id,name,'false temperatures blanked')}
    };
    edit('daily.csv',t=>blankCsv(id,t,'day',['max_temp_f','min_temp_f'],'None'));
    edit('ghcnd.csv',t=>blankCsv(id,t,'date',['tmax','tmin'],''));
    edit('extrema24.json',t=>{const a=JSON.parse(t),b=blankReports(id,a);return Object.keys(a).length===Object.keys(b).length?t:JSON.stringify(b)});
  }
}
module.exports={blankRows,blankCsv,blankReports,run};
if(require.main===module)run(process.argv[2]);

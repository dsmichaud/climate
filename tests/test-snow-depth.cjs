'use strict';
const assert=require('node:assert/strict'),S=require('../snow-depth.js'),W=require('../wmo-history.js');
const day=s=>Date.parse(s)/864e5,N=NaN;
{ // single wrong reports go; real storms stay
  let a=[2,2,27.6,3,3];assert.equal(S.clean(a).length,1);assert.ok(Number.isNaN(a[2]));
  a=[0,14,2];assert.equal(S.clean(a,[0,15,0]).length,0,'snowfall supports it');
  a=[24,0,24];assert.equal(S.clean(a).length,1);
  a=[24,10,2,0];assert.equal(S.clean(a).length,0,'a thaw is not a fault');
  a=[0,20,18,15];assert.equal(S.clean(a).length,0,'a storm that stays on the ground');
}
{ // blanks are bare ground only where zeros are not sent and the snow beside them is thin
  const t0=day('2020-07-01'),n=day('2021-07-01')-t0,put=(a,from,to,v)=>{for(let d=day(from)-t0;d<=day(to)-t0;d++)a[d]=v;return a};
  const at=(a,s)=>a[day(s)-t0];
  const a=new Float64Array(n).fill(N);put(a,'2020-11-10','2020-11-20',2);put(a,'2020-12-01','2021-02-01',10);put(a,'2021-02-20','2021-04-01',12);put(a,'2021-04-02','2021-04-02',1);
  const f=S.bare(a,t0);
  assert.equal(at(a,'2020-09-01'),0);assert.equal(at(a,'2021-05-01'),0);assert.equal(f[0],1);
  assert.ok(Number.isNaN(at(a,'2020-11-25')),'10 in follows');assert.ok(Number.isNaN(at(a,'2021-02-10')),'a gap in deep snow stays a gap');
  const z=new Float64Array(n).fill(N);put(z,'2020-11-01','2020-12-31',0);put(z,'2021-01-01','2021-02-01',5);
  assert.equal(S.bare(z,t0).some(Boolean),false,'this station reports zeros');
  const w=S.winters(a,t0);assert.deepEqual([w.length,w[0].end,w[0].max,w[0].whole],[1,2021,12,false]);
  assert.equal(S.winters(new Float64Array(n),t0)[0].whole,true);
  assert.deepEqual(S.byDate([3,5],day('2020-01-14'))['01-15'],{max:5,years:[2020],n:1});
}
{ // depth in NOAA's hourly files and the live feed
  const isd=['"STATION","DATE","REPORT_TYPE","TMP","AJ1"','"1","2023-01-21T00:00:00","FM-12","-0010,1","0062,3,1,006200,9,9"','"1","2023-01-21T06:00:00","FM-12","-0010,1","9999,9,9"','"1","2023-01-21T09:00:00","FM-12","-0010,1","0030,3,3"'].join('\n');
  const r=W.decodeIsd(isd,10);assert.ok(Math.abs(r[0].depth-24.41)<.01);assert.ok(Number.isNaN(r[1].depth)&&Number.isNaN(r[2].depth));
  const row=(h,v,src='220')=>({DATE:`2023-01-21T${h}:00:00`,snow_depth:v,snow_depth_Quality_Code:'1',snow_depth_Source_Code:src});
  assert.deepEqual(W.depths(W.decodeGhcnh([row('00',10),row('03',670),row('06',0),row('09',640),row('12',640)],10),'x',()=>0),{'2023-01-21':25.2});
  assert.deepEqual(W.depths(W.decodeGhcnh([row('00',0,'395')],10),'x',()=>0),{},'false zeros');
  assert.deepEqual(W.depths(W.decodeFeed([[day('2027-01-01')*86400,1,1,1,1,50],[day('2027-01-02')*86400,1,1,1,1]]),'x',()=>0),{'2027-01-01':19.7});
}
{ // a station that began sending zeros later keeps its earlier blanks as bare ground
  const t0=day('2010-07-01'),n=day('2021-07-01')-t0,a=new Float64Array(n).fill(N);
  for(let y=2011;y<=2014;y++)for(let d=day(`${y}-01-05`)-t0;d<day(`${y}-01-25`)-t0;d++)a[d]=2;
  for(let d=day('2018-07-01')-t0;d<n;d++)a[d]=0;
  const f=S.bare(a,t0);assert.equal(f[day('2012-03-01')-t0],1);assert.equal(f[day('2017-03-01')-t0],0);
}
{ // the observers of each winter
  const text='"STATION","DATE","SNWD","SNWD_ATTRIBUTES"\n"A","2015-02-15","  635",",,7,0700"\n"A","2015-02-16","  900",",X,7"\n"A","2015-02-17","    0","T,,7"';
  const days=S.parse(text);assert.deepEqual(days,{'2015-02-15':25,'2015-02-17':0},'a value that failed a check is left out');
  const fill={south:false,refused:[[2012,2014]],sources:[{name:'A',miles:5,spans:[[2015,9999]],days},{name:'B',miles:1,spans:[[2001,2001]],days:{}}]},f=S.filler(fill);
  assert.equal(f('2015-02-15'),25);assert.ok(Number.isNaN(f('2015-02-16')),'nobody else fills a gap in a winter');
  assert.ok(Number.isNaN(f('2012-07-01')),'a refused winter');assert.equal(f('2010-01-01'),undefined,'the station keeps its own');
  assert.deepEqual(S.places(fill,['2015-02-15','2001-01-01']).map(s=>s.name),['A'],'within 2 miles is the station itself');
  assert.equal(S.winterOf('2015-07-01',false),2016);assert.equal(S.winterOf('2015-07-01',true),2015);
}
{ // every plan file reads, and no winter has two observers
  const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'..','depth');let n=0;
  for(const f of fs.readdirSync(dir).filter(f=>f.startsWith('plan-'))){
    const k=f.match(/^plan-([A-Z0-9]{2})\.json$/)?.[1];assert.ok(k,f);
    for(const [id,p] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir,f))))){
      n++;assert.equal(id.slice(0,2),k);const used=new Set();
      for(const [sid,name,miles,spans] of p.s||[]){
        assert.match(sid,/^[A-Z]{2}[A-Za-z0-9_-]{9}$/);assert.ok(name&&miles<=25&&spans.length,id);
        for(const [a,b] of spans){assert.ok(a>=1931&&b>=a);for(let y=a;y<=Math.min(b,2100);y++){assert.ok(!used.has(y),`${id} ${y}`);used.add(y)}}
      }
    }
  }
  assert.ok(n>4000,`${n} stations`);
}
console.log('PASS: snow depth checks, bare ground, winters and hourly sources.');

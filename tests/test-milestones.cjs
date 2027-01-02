// First and last dates of each year on the Records page (milestones.js).
const assert=require('node:assert/strict'),M=require('../milestones.js');
const day=(y,m,d)=>Date.UTC(y,m-1,d)/864e5,t0=day(1990,1,1),N=day(2001,1,1)-t0;
const series=(fn)=>Float64Array.from({length:N},(_,i)=>{const d=new Date((t0+i)*864e5);return fn(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate())});
const md=(m,d)=>m*100+d;
// Freezes until April 10 + (year − 1990) and from October 20; first 60 on March 1, first 90 on July 4 except in 1995.
const low=series((y,m,d)=>md(m,d)<=410+y-1990||md(m,d)>=1020?30:50);
const high=series((y,m,d)=>md(m,d)>=704&&md(m,d)<=801&&y!==1995?92:md(m,d)>=301&&m<12?65:45);
const snow=series((y,m,d)=>md(m,d)===1215||md(m,d)===320?2:0);
const go=(f={},o={})=>M.build({t0,y0:1990,y1:2000,fields:{low,high,snow,...f},...o});
const date=i=>new Date((t0+i)*864e5).toISOString().slice(0,10);
{
  const m=go(),s=M.stats(m,'lastFrz',2000);
  assert.equal(date(s.row.d),'2000-04-20');assert.equal(s.n,11);assert.equal(s.diff,5);assert.equal(s.place,'latest of 11');
  assert.equal(date(M.stats(m,'t60',1996).row.d),'1996-03-01');
  assert.equal(M.stats(m,'t60',1996).diff,0,'February 29 does not move a date');
  assert.equal(M.stats(m,'t90',1995).row.state,'none');assert.equal(M.stats(m,'t90',1994).none,1);
  assert.equal(M.stats(m,'span',1990).row.pos,day(1990,10,20)-day(1990,4,10)-1);
  // The last snow of a year is from the winter that ends in it; the first is from the one that begins in it.
  assert.equal(date(M.stats(m,'lastSnow',1997).row.d),'1997-03-20');assert.equal(date(M.stats(m,'firstSnow',1997).row.d),'1997-12-15');
  assert.ok(!M.shown(m).includes('t100')&&M.shown(m).includes('t90'));
  assert.equal(M.stats(m,'lastFrz',2000,[1990,1993]).mid,NaN,'fewer than five years give no usual date');
}
{ // missing days count only where the date could have fallen
  const gap=(y,m,d)=>{const x=low.slice();x[day(y,m,d)-t0]=NaN;return go({low:x})};
  assert.equal(M.stats(gap(1993,2,2),'lastFrz',1993).row.state,'ok');
  assert.equal(M.stats(gap(1993,4,16),'lastFrz',1993).row.state,'gap');
  assert.equal(M.stats(gap(1993,6,16),'lastFrz',1993).row.state,'ok');
  assert.equal(M.stats(gap(1993,4,16),'span',1993).row.state,'gap');
}
{ // a record that stops: nothing is settled early, and nothing ahead is called missing
  const cut=day(2000,9,1)-t0,end=x=>x.slice(0,cut),m=go({low:end(low),high:end(high),snow:end(snow)});
  assert.equal(M.stats(m,'firstFrz',2000).row.state,'pending');assert.equal(M.stats(m,'last90',2000).row.state,'open');
  assert.equal(M.stats(m,'span',2000).row.state,'pending');assert.equal(M.stats(m,'firstSnow',2000).row.state,'pending');
  assert.equal(M.opening(m),2000);
  // a series that ended years before the others is missing
  const old=snow.slice();old.fill(NaN,day(1996,1,1)-t0);
  assert.equal(M.stats(go({snow:old}),'firstSnow',1998).row.state,'missing');
}
{ // southern hemisphere: the year runs from July
  const s=series((y,m,d)=>md(m,d)>=520&&md(m,d)<=910?30:50),m=go({low:s},{south:true});
  assert.equal(date(M.stats(m,'lastFrz',1995).row.d),'1995-09-10');assert.equal(date(M.stats(m,'firstFrz',1995).row.d),'1996-05-20');
  assert.equal(M.stats(m,'span',1995).row.pos,day(1996,5,20)-day(1995,9,10)-1);
}
console.log('milestones ok');

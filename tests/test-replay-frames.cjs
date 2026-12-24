const assert=require('node:assert/strict');
const events={
 bob:['1991-08-18T03',25],storm93:['1993-03-07T00',72],blizzard96:['1996-01-06T03',33],
 ice98:['1998-01-05T03',49],march01:['2001-03-04T03',33],ice08:['2008-12-11T03',25],feb13:['2013-02-08T03',25]
};
for(const [name,[start,count]] of Object.entries(events)){
 const frames=require('../stories/ir-'+name+'.json');
 assert.equal(Object.keys(frames).length,count,name);
 for(let i=0;i<count;i++){
  const time=new Date(Date.parse(start+':00Z')+i*10800000).toISOString().slice(0,13).replace(/[-T]/g,'.');
  assert.ok(frames[time],name+' missing '+time);
  const buf=Buffer.from(frames[time],'base64');
  assert.equal(buf.toString('ascii',0,4),'RIFF');
  assert.equal(buf.toString('ascii',8,12),'WEBP');
  assert.equal(buf.readUInt32LE(4)+8,buf.length);
 }
}
console.log('PASS: all seven infrared archives have complete, three-hour WebP sequences.');

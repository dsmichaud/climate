'use strict';
// The compact station file gives back exactly the text it was made from.
const assert = require('node:assert/strict'), { pack, unpack, csv } = require('../fast/pack.js');
const head = 'station,valid,tmpf,p01i,wxcodes,gust\n';
const files = [
  { name: '1999.csv', text: head + 'ORH,1999-10-31 01:54,38.00,0.0001,-RA BR,M\nORH,1999-10-31 01:54,-0.90,M,M,M\nORH,1999-10-31 01:20,-40.00,0.00,+TSRA,M\n' },
  { name: '2000.csv', text: head },
  { name: '2001.csv', text: head + 'ORH,2001-01-01 00:00,100.40,1.25,,M\n' }
];
const u8 = pack(files), back = unpack(u8);
for (const f of files) assert.equal(csv(back, f.name), f.text, f.name);
assert.equal(csv(back, '2002.csv'), null);
assert.equal(back.rows, 4);
const days = [{ name: 'daily.csv', text: 'date,tmax\n1899-12-31,-5.0\n1969-12-31,None\n2026-12-30,41.0\n' }];
assert.equal(csv(unpack(pack(days)), 'daily.csv'), days[0].text);
assert.throws(() => unpack(u8.slice(0, -1)), /cut short/);
assert.throws(() => pack([{ name: 'x', text: 'a,b\n1\n' }]), /values/);
assert.throws(() => pack([{ name: 'x', text: 'a\n1' }]), /line end/);
// Station pages read a compact file without its text. Both ways give the same grid, bit for bit.
const Q = require('../quality.js'), names = 'station,valid,tmpf,dwpf,drct,sknt,gust,skyc1,skyc2,skyc3,skyc4,skyl1,skyl2,skyl3,skyl4,p01i,wxcodes,alti,mslp,vsby,peak_wind_gust,ice_accretion_1hr';
const year = { name: '2004.csv', text: names + `
BOS,2004-01-01 00:54,38.00,33.00,30.00,9.00,M,OVC,M,M,M,3000.00,M,M,M,0.00,M,29.60,1003.00,10.00,M,M
BOS,2004-01-01 01:20,99.00,33.00,30.00,9.00,M,CLR,M,M,M,M,M,M,M,0.00,M,29.60,M,10.00,M,M
BOS,2004-01-01 01:54,-0.90,M,M,0.00,25.00,FEW,SCT,VV ,M,500.00,1100.00,200.00,M,0.0001,+RA BR,M,M,0.25,41.00,0.0001
BOS,2004-02-29 23:54,30.00,29.00,360.00,8.00,M,M,M,M,M,M,M,M,M,T,-SN BLSN,30.01,1016.10,2.50,M,T
BOS,2004-03-01 00:30,30.20,29.00,360.00,8.00,M,BKN,M,M,M,M,M,M,M,M,FZRA PL,30.01,1016.10,2.50,M,0.02
BOS,2004-12-31 23:54,None,,null,8.00,M,XXX,M,M,M,M,M,M,M,0.10,UP,30.01,1016.10,2.50,M,M
` };
const grids = [(g) => Q.ingestIEM(g, year.text), (g) => Q.ingestPacked(g, unpack(pack([year])), '2004.csv')].map((read) => { const g = Q.createGrid(2004, 2004, 1); assert.equal(read(g), 5); return g; });
assert.deepEqual(grids[1], grids[0]);
assert(grids[0].T.some((v) => v === 30.2 || Math.abs(v - 30.2) < 1e-4));
assert.equal(Q.ingestPacked(Q.createGrid(1999, 1999, 1), back, '1999.csv'), null, 'a file without the usual columns is left to the text reader');
console.log('PASS: compact station files are lossless.');

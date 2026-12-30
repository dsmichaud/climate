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
console.log('PASS: compact station files are lossless.');

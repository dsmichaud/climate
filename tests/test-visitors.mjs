/* The visitor counter: places, one count per browser, and the first counter's totals. */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import counter, { Visits, place } from '../analytics/counter.mjs';
const db = new DatabaseSync(':memory:');
const sql = { exec: (q, ...a) => { const s = db.prepare(q), rows = s.columns().length ? s.all(...a) : (s.run(...a), []); return { toArray: () => rows.map((r) => ({ ...r })) }; } };
const store = new Visits({ storage: { sql } });
const VISITS = { idFromName: (n) => n, get: () => ({ fetch: (u, o) => store.fetch(new Request(u, o)) }) };
const SITE = 'https://dsmichaud.github.io', US = (regionCode) => ({ country: 'US', regionCode });
function go(path, { cf, ...o } = {}) { const r = new Request('https://counter.test' + path, o); r.cf = cf; return counter.fetch(r, { VISITS }); }
const add = (body, cf = US('NH'), Origin = SITE) => go('/counts', { cf, method: 'POST', body, headers: { Origin } });
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0), at = (rows, c, s = '') => rows.find((r) => r.country === c && r.state === s);

assert.deepEqual(place(US('NH')), { country: 'US', state: 'NH' });
assert.deepEqual(place({ country: 'CA', regionCode: 'ON' }), { country: 'CA', state: '' });   // states are for the U.S. only
assert.deepEqual(place({ country: 'US' }), { country: 'US', state: '' });
for (const cf of [undefined, {}, { country: 'XX' }, { country: 'T1' }]) assert.deepEqual(place(cf), { country: 'ZZ', state: '' });

const start = await (await go('/counts')).json();
assert.equal(start.length, 1); assert.equal(start[0].country, 'ZZ');
const { views, visitors } = start[0], a = crypto.randomUUID(), b = crypto.randomUUID();
assert.equal((await add('invalid')).status, 400);
assert.equal((await add(a + ' other')).status, 400);
assert.equal((await add(a, US('NH'), 'https://example.org')).status, 403);
assert.equal((await go('/counts', { method: 'PUT', body: 'x' })).status, 405);
assert.equal((await go('/')).status, 404);
assert.deepEqual(await (await go('/here', { cf: US('ME') })).json(), { country: 'US', state: 'ME' });

await add(a); await add(a); await add(a, { country: 'CA' });          // one browser, counted where it was first seen
let rows = await (await add(b + ' earlier', US('ME'))).json();        // known to the first counter
assert.equal(sum(rows, 'views'), views + 4); assert.equal(sum(rows, 'visitors'), visitors + 1);
assert.equal(at(rows, 'US', 'NH').views, 2); assert.equal(at(rows, 'US', 'NH').visitors, 1);
assert.equal(at(rows, 'CA').views, 1); assert.equal(at(rows, 'CA').visitors, 0);
assert.equal(at(rows, 'ZZ').visitors, visitors - 1);
rows = await (await add(b + ' earlier', {})).json();           // an unplaced visit joins the earlier ones
assert.equal(rows.filter((r) => r.country === 'ZZ').length, 1); assert.equal(at(rows, 'ZZ').views, views + 1); assert.equal(at(rows, 'ZZ').first_day, '2026-12-27');
assert.ok(!JSON.stringify([rows, db.prepare('SELECT * FROM browsers').all()]).includes(a));
console.log('PASS: visitor counter.');

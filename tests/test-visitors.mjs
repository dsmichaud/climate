import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import counter from '../analytics/counter.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8'));
const DB={batch:commands=>commands.forEach(cmd=>cmd()),prepare:sql=>({bind:(...args)=>()=>db.prepare(sql).run(...args),all:()=>({results:db.prepare(sql).all()})})};
async function add(token,country='US',origin='https://dsmichaud.github.io'){
 const req=new Request('https://counter.test/counts',{method:'POST',body:token,headers:{origin}});
 req.cf={country};
 return counter.fetch(req,{DB});
}
const t=crypto.randomUUID();
assert.equal((await add('invalid')).status,400);
assert.equal((await add(t,'CA','https://example.org')).status,403);
await add(t);await add(t);await add(t,'CA');
const rows=await (await add(crypto.randomUUID(),'CA')).json();
assert.equal(rows.reduce((a,b)=>a+b.views,0),4);
assert.equal(rows.reduce((a,b)=>a+b.visitors,0),2);
assert.ok(rows.every(x=>x.visitors===1));
assert.ok(!JSON.stringify(rows).includes(t));

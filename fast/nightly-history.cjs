/* node fast/nightly-history.cjs DATA [YEARS]
   Writes DATA/ID/history.bin.gz, every finished year of a station in one compact file, and notes it in index.json as
   compact: {from, to, v}. A file whose source years have not changed is kept. A new one is unpacked and compared with
   its source first. A station that fails loses its note, so its pages read the yearly files.
   A station needs YEARS finished years, eight unless given. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { pack, unpack, csv } = require('./pack.js');
const data = process.argv[2], file = path.join(data, 'index.json'), index = JSON.parse(fs.readFileSync(file, 'utf8'));
const thisYear = +process.env.THIS_YEAR || new Date().getUTCFullYear(), FORMAT = 1;   // years before it are finished
let failed = 0, made = 0;
for (const [id, st] of Object.entries(index.stations)) {
  const dir = path.join(data, id), dest = path.join(dir, 'history.bin.gz'), note = path.join(dir, 'history.json');
  delete st.compact;
  try {
    const years = (st.years || []).filter((y) => y < thisYear).sort((a, b) => a - b);
    if (years.length < (+process.argv[3] || 8)) continue;
    const files = years.map((y) => {
      const p = path.join(dir, `${y}.csv`);
      return { name: `${y}.csv`, text: fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : zlib.gunzipSync(fs.readFileSync(p + '.gz')).toString('utf8') };
    });
    const h = crypto.createHash('sha256').update(`format ${FORMAT}`);
    for (const f of files) h.update(f.name).update(f.text);
    const v = h.digest('hex').slice(0, 12);
    let old = null; try { old = JSON.parse(fs.readFileSync(note, 'utf8')); } catch { /* first time */ }
    const sum = (b) => crypto.createHash('sha256').update(b).digest('hex');
    if (old?.v !== v || !fs.existsSync(dest) || sum(fs.readFileSync(dest)) !== old.sha256) {
      const z = zlib.gzipSync(pack(files), { level: 9 }), back = unpack(new Uint8Array(zlib.gunzipSync(z)));
      for (const f of files) if (csv(back, f.name) !== f.text) throw Error(`${f.name} does not come back the same`);
      fs.writeFileSync(dest + '.tmp', z); fs.renameSync(dest + '.tmp', dest);
      fs.writeFileSync(note, JSON.stringify({ v, sha256: sum(z) }));
      made++;
    }
    st.compact = { from: years[0], to: years.at(-1), v };
  } catch (e) { failed++; console.log(`  compact history ${id}: ${e.message}`); }
}
fs.writeFileSync(file + '.tmp', JSON.stringify(index, null, 1)); fs.renameSync(file + '.tmp', file);
console.log(`Compact history: ${made} made, ${failed} failed`);
process.exit(failed ? 1 : 0);

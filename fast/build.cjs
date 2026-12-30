/* node fast/build.cjs DATA OUT [ID ...]
   Packs each station's published CSV files into three: summary (daily highs, lows, rain and snow), history (finished
   years) and year (the newest year). Every file is unpacked again and compared with its source before it is kept. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { pack, unpack, csv } = require('./pack.js');
const [data, out, ...only] = process.argv.slice(2);
if (!out) { console.error('node fast/build.cjs DATA OUT [ID ...]'); process.exit(2); }
const read = (p) => zlib.gunzipSync(fs.readFileSync(p)).toString('utf8');

function write(dest, files) {
  const packed = pack(files), z = zlib.gzipSync(packed, { level: 9 });
  const back = unpack(new Uint8Array(zlib.gunzipSync(z)));
  for (const f of files) if (csv(back, f.name) !== f.text) throw Error(`${dest}: ${f.name} does not come back the same`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, z);
  return { bytes: z.length, rows: back.rows };
}
const stations = {};
for (const id of fs.readdirSync(data).sort()) {
  if (!/^[A-Z0-9]{3,4}$/.test(id) || (only.length && !only.includes(id))) continue;
  const dir = path.join(data, id), years = fs.readdirSync(dir).filter((f) => /^\d{4}\.csv\.gz$/.test(f)).sort();
  if (!years.length) continue;
  const file = (f) => ({ name: f.replace(/\.gz$/, ''), text: read(path.join(dir, f)) });
  const s = { years: years.map((y) => +y.slice(0, 4)), before: years.reduce((t, y) => t + fs.statSync(path.join(dir, y)).size, 0) };
  for (const name of ['daily', 'ghcnd']) {
    if (fs.existsSync(path.join(dir, `${name}.csv.gz`))) s[name] = write(path.join(out, id, `${name}.bin.gz`), [file(`${name}.csv.gz`)]);
  }
  if (years.length > 1) s.history = write(path.join(out, id, 'history.bin.gz'), years.slice(0, -1).map(file));
  s.year = write(path.join(out, id, 'year.bin.gz'), years.slice(-1).map(file));
  stations[id] = s;
  console.log(id, years.length, 'years', s.before, '->', s.history?.bytes, '+', s.year.bytes, 'daily', s.daily?.bytes, s.ghcnd?.bytes);
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ v: 1, built: new Date().toISOString(), stations }));

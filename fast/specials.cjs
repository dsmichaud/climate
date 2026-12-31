/* node fast/specials.cjs DIR   Packs DIR/specials/YYYY.csv into DIR/specials.bin.gz and compares it with its source. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { pack, unpack, csv } = require('./pack.js');
const dir = process.argv[2], from = path.join(dir, 'specials');
const files = fs.readdirSync(from).sort().map((name) => ({ name, text: fs.readFileSync(path.join(from, name), 'utf8') }));
if (files.length) {
  const z = zlib.gzipSync(pack(files), { level: 9 }), back = unpack(new Uint8Array(zlib.gunzipSync(z)));
  for (const f of files) if (csv(back, f.name) !== f.text) throw Error(`${f.name} does not come back the same`);
  fs.writeFileSync(path.join(dir, 'specials.bin.gz'), z);
}

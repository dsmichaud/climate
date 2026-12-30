/* One compact file for many years of a station's CSV reports, arranged by column. Used by the station pages, the speed test
   and build.cjs.
   Lossless: csv(unpack(pack(files)), name) gives back the same text, and build.cjs refuses to write a file that does not.
   Layout, before gzip: header length (uint32), header (JSON), then for each column the first bytes of every row,
   the second bytes, and so on. Neighboring rows are stored as differences, which gzip packs well. */
(function (root) {
  'use strict';
  const MIN = 60000, DAY = 86400000;
  const asTime = (s) => /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(s) ? Date.parse(s.replace(' ', 'T') + 'Z') / MIN : NaN;
  const asDay = (s) => /^\d{4}-\d\d-\d\d$/.test(s) ? Date.parse(s + 'T00:00Z') / DAY : NaN;
  const dayText = (v) => new Date(v * DAY).toISOString().slice(0, 10), two = (n) => (n < 10 ? '0' : '') + n;
  let lastDay, lastText;
  const timeText = (v) => { // reports come in time order, so the date is worked out once a day
    const d = Math.floor(v / 1440), m = v - d * 1440;
    if (d !== lastDay) { lastDay = d; lastText = dayText(d); }
    return `${lastText} ${two(Math.floor(m / 60))}:${two(m % 60)}`;
  };

  /* files: [{name, text}], all with the same columns */
  function pack(files) {
    const parts = [], rows = [];
    let head = null;
    for (const f of files) {
      const lines = f.text.split('\n');
      if (lines.pop() !== '') throw Error(`${f.name}: no line end at the end`);
      const h = lines.shift();
      if (head !== null && h !== head) throw Error(`${f.name}: different columns`);
      head = h;
      parts.push([f.name, lines.length]);
      for (const l of lines) rows.push(l.split(','));
    }
    const names = head.split(','), n = rows.length, cols = [], bytes = [];
    rows.forEach((r, i) => { if (r.length !== names.length) throw Error(`row ${i}: ${r.length} values`); });
    names.forEach((name, c) => {
      let kind = 'v', width = 2, list, values;
      if (n && rows.every((r) => !Number.isNaN(asTime(r[c])))) { kind = 't'; values = rows.map((r) => asTime(r[c])); }
      else if (n && rows.every((r) => !Number.isNaN(asDay(r[c])))) { kind = 'd'; values = rows.map((r) => asDay(r[c])); }
      else {
        list = [...new Set(rows.map((r) => r[c]))].sort((a, b) => (Number(a) - Number(b)) || (a < b ? -1 : a > b ? 1 : 0));
        const nums = list.filter((v) => v !== '' && !Number.isNaN(Number(v))).sort((a, b) => a - b);
        list = [...list.filter((v) => v === '' || Number.isNaN(Number(v))).sort(), ...nums];
        const at = new Map(list.map((v, i) => [v, i]));
        values = rows.map((r) => at.get(r[c]));
        if (list.length === 1) width = 0;
      }
      if (kind !== 'v' || (list && list.length > 32767)) width = 4;
      cols.push({ name, kind, width, ...(list ? { list } : {}) });
      const out = new Uint8Array(n * width);
      let prev = 0;
      for (let i = 0; i < n && width; i++) {
        const d = values[i] - prev, z = d < 0 ? -2 * d - 1 : 2 * d;
        prev = values[i];
        for (let b = 0; b < width; b++) out[b * n + i] = (z >>> (8 * b)) & 255;
      }
      bytes.push(out);
    });
    const header = new TextEncoder().encode(JSON.stringify({ v: 1, rows: n, parts, cols }));
    const all = new Uint8Array(4 + header.length + bytes.reduce((s, b) => s + b.length, 0));
    new DataView(all.buffer).setUint32(0, header.length, true);
    all.set(header, 4);
    let at = 4 + header.length;
    for (const b of bytes) { all.set(b, at); at += b.length; }
    return all;
  }

  /* columns come back as whole numbers: minutes or days since 1970, or places in the column's list of values */
  function unpack(u8) {
    const len = new DataView(u8.buffer, u8.byteOffset, 4).getUint32(0, true);
    const h = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + len)));
    if (h.v !== 1) throw Error('unknown version');
    let at = 4 + len;
    const n = h.rows;
    if (at + h.cols.reduce((s, c) => s + c.width * n, 0) !== u8.length) throw Error('file cut short');
    for (const c of h.cols) {
      const out = c.width === 4 ? new Int32Array(n) : new Uint16Array(n); // the list of values never passes 32,767 in two bytes
      let prev = 0;
      for (let i = 0; i < n && c.width; i++) {
        let z = u8[at + i] | (u8[at + n + i] << 8);
        if (c.width === 4) z = (z | (u8[at + 2 * n + i] << 16) | (u8[at + 3 * n + i] << 24)) >>> 0;
        prev += z & 1 ? -((z + 1) / 2) : z / 2;
        out[i] = prev;
      }
      c.values = out;
      at += n * c.width;
    }
    return h;
  }

  function csv(h, name) {
    let from = 0, count = -1;
    for (const [p, k] of h.parts) { if (p === name) { count = k; break; } from += k; }
    if (count < 0) return null;
    const lines = [h.cols.map((c) => c.name).join(',')];
    for (let i = from; i < from + count; i++) {
      lines.push(h.cols.map((c) => c.kind === 't' ? timeText(c.values[i]) : c.kind === 'd' ? dayText(c.values[i]) : c.list[c.values[i]]).join(','));
    }
    return lines.join('\n') + '\n';
  }
  const api = { pack, unpack, csv };
  if (typeof module !== 'undefined') module.exports = api; else root.Pack = api;
})(typeof self !== 'undefined' ? self : this);

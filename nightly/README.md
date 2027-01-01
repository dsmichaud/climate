# Nightly steps and the store of daily records

How a feature gets its own nightly step, page and official daily records without editing the shared build files.

## Add a feature

Make a folder beside `index.html`, named in lowercase letters, digits and hyphens, and put a `nightly.cjs` in it. That file is the only switch. Nothing needs adding to `refresh.py` or `record-index.cjs`.

```
snow/
  nightly.cjs     the step
  index.html      page files, published at /climate/snow/ (optional)
  app.js
```

Everything in the folder is published except `.cjs`, `.py` and `.md` files, names starting with a dot, and a `tests` folder. Put regression tests in the main `tests/` folder.

`nightly.cjs` exports one function:

```js
const fs = require('node:fs'), path = require('node:path');
const { reading } = require('../nightly/records.cjs');

module.exports = async ({ records, out, data, previous, stations }) => {
  const { stale, missing } = await records.update(['KPSM', 'USC00276980']);
  const s = records.read('KPSM');
  if (!s) throw Error('No Pease record');
  fs.writeFileSync(path.join(out, 'KPSM.json'), JSON.stringify({ through: s.through, stale, missing }));
};
```

- `out` is an empty folder. When the step succeeds, its files replace `data/<folder name>/` on the site, so a page reads `../data/snow/KPSM.json`. Write every file each night. Nothing carries over by itself.
- `previous` is the folder of last good files, or null.
- `data` is the site's data folder. Read station files from it (`data/KPSM/daily.csv.gz` and so on) and leave it unchanged. At this point annual files may be `.csv` or `.csv.gz`.
- `stations` is the station list from `data/index.json`.

## What happens when a step fails

Each step runs in its own process, in alphabetical order, after the station files and ranks are built. If it throws, runs past 20 minutes, writes nothing or writes more than 25 MB, its last good files stay, the other steps still run, and the build shows a warning. `data/nightly.json` lists each step with `ok`, `updated` (the date of its last good files), `seconds`, `bytes` and `error`. Pages can use `updated` to say how old their figures are.

A push runs only the steps whose code changed: the step itself and every local file it requires or names by a path in quotes (`build_plan.py`). Write such paths out in full, so that they are found.

Deleting a feature's folder removes its published data on the next build.

## The store of daily records

`records.cjs` keeps official daily records from NOAA's regional climate centers (ACIS, `data.rcc-acis.org`). It covers any U.S. station, not only the archived ones.

- `await records.update(ids)` downloads a station's whole history the first time. After that it asks for the last 60 days, 100 stations to a request. The whole history is read again every four to six weeks for older corrections. It returns the IDs in three lists: `fresh`, `stale` (source failed, older copy kept) and `missing` (nothing stored). It does not throw when the source is down. A station updated in the last 12 hours is not asked for again, so features can share stations freely.
- `records.read(id)` returns `{sid, name, state, ll, elev, sids, start, through, updated, rows}` or null. `ll` is longitude then latitude, and `elev` is in feet.
- Each row is `[date, high, low, precipitation, snowfall, snow depth]` in °F and inches, one row for every day from `start` to `through`. Values are the text NOAA gives.
- `reading(text)` turns a value into a number: trace is 0, and `M` (missing), `S` and `A` (part of a total over several days) are null. A season's snow total may need the amount in an `A` value, so read those from the text.

**IDs.** Use the airport ID (`KCON`), the NOAA ID (`USC00276980`, `USW00014745`) or an area series (`CONthr`). One station under two IDs is stored twice, so keep to one form. To find stations, ask `https://data.rcc-acis.org/StnMeta` by state or bounding box.

**Before comparing stations.** Volunteer observers often read their gauges in the morning, so a high can sit on the next date. The store does not hold observation times. ACIS can give them (`"add":"t"`); to include them, change `ELEMENTS`, the parsing and `FORMAT`, which makes every history download again. A missing snowfall is not zero.

## Size and time

Measured on 2026-12-28 with 110 stations: 74 KB a station, 70 seconds for the first download and 7 seconds for a nightly update. For 500 stations that suggests about 37 MB, 5 to 6 minutes the first night and well under a minute after. The store is in the build cache (`cache/daily-records`) and is not published, so it does not count toward the 800 MB warning or 950 MB stop. Only what a step writes to `out` does.

## Try a step locally

Copy `index.json` and the station files you need from `https://dsmichaud.github.io/climate/data/` into a folder, then:

```
node nightly/run.cjs path/to/data path/to/cache
```

Tests: `node tests/test-daily-records.cjs`, `node tests/test-nightly-steps.cjs`, `python3 tests/test_feature_files.py`.

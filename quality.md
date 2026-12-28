# Hourly quality rules: development notes

"One set of quality rules" in the roadmap's first pipeline, Trust the numbers. Built 2026-12-28.

## What it is

`quality.js` turns airport reports into the hourly grid and decides which values are set aside. It is the only copy. The station pages (`index.html`) load it with a script tag, and the nightly build (`hourly.cjs`) requires it. It needs `filled-reports.js`, which the page loads first.

- `createGrid(first, last, extraDays, icao)`: pass the station ID, because some rules depend on the station.
- `ingestIEM(grid, csv)`, then `finalize(grid)` for physical limits and the meaning of a blank rain amount.
- `qcGrid(grid)` blanks suspect values and returns the list shown on Data quality. Readings checked by hand and found false are in `FALSE` at its top.

## What differed before

The page and `hourly.cjs` each had a copy, and only the first part of it was compared by a test. The page's rules were kept, because each was added with evidence and a test, and the nightly copy had missed them:

| Rule | Page | Nightly build | Effect of sharing |
| --- | --- | --- | --- |
| Lone wind spike: 35 mph or more, calm hours either side, no gust or thunder | yes | no | 81 more hourly winds blank at 12 stations |
| Gauge that reads zero all year while rain is reported | yes | no | Pease's 1999 hourly rain is blank instead of 0 |
| Temperature or dew point filled in as 0°C | yes | in the files already | none |
| Colder limits for the South Pole | yes | no | none, no polar station is archived |

The winds by station: Manchester 17, Lebanon 19, Melbourne 19, Beverly 10, Midway 5, Pease 3, Denver 2, Sanford 2, and one each at Miami, Phoenix, Greenville-Spartanburg and Portland. They include 86 mph at Pease on 2010-05-04 and 92 mph at Denver on 2021-07-23. The files behind Events, Hourly climate, Comfort and Coast change. Station pages do not.

## Evidence

- All 19 stations, 1991 to 2026, from the published hourly files: the old page code and `quality.js` give the same 16 hourly fields bit for bit, and the same list of flags. Against the old nightly code, the only differences are the two rows above, and every one is a value turned blank.
- The nightly step run for Pease with old and new code: the same 156 files, 14 of them different, all wind, wind chill or 1996–2000 rain.
- The Data quality page for Pease and the South Pole beside the live site: the same counts.

## Changing a rule

1. Edit `quality.js`, and raise its `?v=` in `index.html` and `sw.js` together. `tests/test-offline-files.cjs` checks that they match.
2. Add a case to `tests/test-quality.cjs` or `tests/test-false-readings.cjs`.
3. The next build rewrites every nightly file, so nothing else needs raising.

## Outside this file

- `screen_daily` and `believable` in `refresh.py`, `temperature-screen.cjs` and `rain-screen.cjs` check daily values, in the build only. The page's check that a day's readings rule out its high or low (`DailyEvidence.temperatures`) is related to `screen_daily` but is separate code.
- The leaderboards compare live reports with nearby stations (`national-extremes.js`, `regional-extremes.js`).
- Heat index, wind chill and humidity formulas are still in both `index.html` and `hourly.cjs`. They are not quality rules.
- The page checks only the years it has loaded, and the nightly build checks 1991 on. A reading near the "usual value for this month and hour" limit can therefore still differ between them.
- The climate-data repository had its own older copy, which nothing ran. It is removed there.

## Next

Reading fixes: Sanford's hourly rain, the Alaska pressures at Central, Minchumina and Grayling, and the Midway and Concord snowfall questions. They belong in `quality.js` where they concern hourly values.

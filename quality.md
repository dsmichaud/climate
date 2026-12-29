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

## Readings found false

`FALSE` in `quality.js` lists them by station and date. Checked 2026-12-28; nothing is replaced, only blanked.

**Sanford's hourly rain** (raw reports beside Portland, Pease, Rochester, Concord and Boston):

| Days | What the gauge did |
| --- | --- |
| 2000-06-17 to 2001-09-26 | Sent no amounts. `finalize` had read the blanks as zero, so it looked dry for 15 months |
| 2001-09-27 to 2002-09-04 | Added about an inch to each hour with rain: `P0001`, `P0002`, then `P0100`. 2002 summed to 443 in |
| 2004-10-30 to 2004-12-11 | Jumped by whole inches, up to `P1199` in an hour |
| 2003-03-27, 2005-10-05, 2005-11-06, 2006-10-25 | One false amount each |
| 2017-03-27 to 2017-04-09 | 17 in on April 1, and 7.5 in on April 8 under a mostly clear sky |
| 2018-11-09 to 2019-09-22, 2019-11-05 to 2020-02-24, 2024-03-23 to 2024-09-28 | Zero or nearly so through rain and snow (81 days with three or more hours of rain in the first) |

`rain-screen.cjs` blanks the daily totals on the same days. The same blanks read as zero were found at Portland (1995-03-14 to 10-26) and Manchester (1997-01-01 to 11-14); their daily totals are official and do not change.

**Alaska's sea-level pressure.** The altimeter setting agreed with nearby stations each time and the sea-level pressure did not: Central 15 to 17 mb low, Grayling 15 to 25 high, Minchumina false until 2019-09-30 and 15 low since 2025-10-30. The same check found Anvik (5 to 20 high since May 2019), Nulato (9 low) and Ekwok (9 high). Except in Minchumina's first stretch, a value is blanked only when it is several mb from the altimeter setting in the same report, so a repaired sensor shows again by itself. The two really do differ by 8 to 10 mb at high stations in deep cold (Northway, Eureka) and by more at Denver, so this is not a rule for every station.

The leaderboards have no altimeter setting, so `falsePressure(id)` hides sea-level pressure from these stations and from Tok and Coldfoot while suspect readings are hidden. After a repair, end the station's date range.

**Dover and Lebanon's thermometers** (2026-12-29, found by the entry check, approved by the user). The temperature jumped 10 to 25 degrees from one hour to the next, by day and night, while the dew point stayed steady and matched the airports nearby, which it could not do in real warm air.

| Station | Days | Daily highs shown | Nearby highs |
| --- | --- | --- | --- |
| Dover | 2012-01-19 to 01-22 | 47, 43, 30, 50 | Concord 27, 25, 18, 24 and Portland 30, 32, 16, 23 |
| Lebanon | 2011-01-26 to 01-28 | 43, 47, 60 | 27 to 34 |
| Lebanon | 2011-02-04, 02-06, 02-07 | 59, 47, 53 | 26 to 39 |
| Lebanon | 2026-02-11 to 02-13 | 60, 44, 52 | 23 to 36 |

NOAA's daily values came from the same thermometers and have the same numbers, so the day's high and low are blanked from every source: `qcGrid` does it on the page, and `false-days.cjs` in the published files before the nightly build uses them. Dover's evening of January 18 already ran several degrees warm; its high that day (43, before dawn) is real and the day is kept. Dover's 47 on January 23 is real: fog and 45 to 46 at Pease and Portland.

**Sanford's thermometer, 1999-08-02 to 1999-09-13** (approved by the user 2026-12-29, after a second look because Sanford is a real cold spot on clear, calm nights). It read 75 at 7:15 PM on August 2, 48 an hour later and 25 at 12:15 AM; on August 3 it went from 25 at 6:15 AM to 61 at 7:15. Lows ran 7 to 32 below the colder of Concord and Portland, against at most 11 on 2,769 nights in the same season of other years. It also read 41 to 46 under mostly overcast skies on September 5, 6 and 10, and some afternoons stopped in the 50s, 15 to 20 under the neighbors. The days before and after look real, such as 36 on September 19, and are kept. The list works by whole days, so the good hours of August 2 before evening and of September 13 after morning go too.

**Not settled, left alone:** Sanford's rain reads low in many other months (2009, 2013 to 2016, 2025), without a clear start or end. Its 2.78 in on 1997-07-15 may be a local storm.

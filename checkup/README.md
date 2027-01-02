# Station check-up: development notes

Roadmap item 2, the first step of "Trust the numbers". The user asked for it on 2026-12-28 and chose to flag drift and leave readings alone, because adjusting them would mean guessing the cause.

## What it does

- **Nightly step** `nightly.cjs` compares each archived station's own `daily.csv`, which is what the site shows, with up to eight airports from the shared store. It writes `data/checkup/stations.json` (the page) and `data/checkup/notes.json` (cautions for other pages).
- **Page** `checkup/?station=KPSM`: the finding, a chart of 12-month averages, the change against each airport, and every station.
- **Cautions** `notes.js`: one or two sentences any page can show beside a number, only for dates the drift covers. Station day, month and year pages and Unusual right now use it. The usage is at the top of that file.
- **`neighbors.json`** lists the airports. `node tools/checkup-neighbors.cjs DATA CACHE ID` picks them for a new station: within 130 miles and 3,500 feet, with the steadiest monthly difference since 2014. Airports only, because volunteers' days often end in the morning. Tidy the names by hand. A station without a list gets a build warning.

## How a drift is found (`check.js`)

1. Monthly mean difference from each airport, less the usual difference in that calendar month over the five years before the change being tried. The middle airport each month makes one line, so one that drifts itself is outvoted.
2. Every start month in the last five years is tried, and the clearest is kept.
3. A flag starts at 0.75°F or more, five times its standard error, three quarters of the airports agreeing, and 0.6°F over the last 12 months. It ends at 0.6, 4, 60% and 0.4, so it does not flicker. Only finished months count, so flags change once a month.
4. After five years a change becomes the station's usual and the flag ends.

A sudden fault is a difference 5°F or more from the same weeks of the last five years, over 14 days.

## Evidence, 2026-12-28

- **Flagged now:** Portsmouth highs +0.9 since June 2024 and lows +0.8 since November 2023; Manchester lows −1.6 since September 2022; Phoenix highs +1.0 and lows +1.1 since early 2023; Portland highs −1.0 since March 2022; Concord highs +1.2 since July 2025; Denver highs −1.4 since June 2025. At Manchester, Phoenix, Concord and Denver, NOAA's own daily record gives the same result, so these are not faults in the site's files. Causes have not been looked into, except Manchester's.
- The roadmap example gave Portsmouth's highs as +1.4 against four airports and 2019–2023. Eight airports and the five years before June 2024 give the smaller figure.
- **Against NOAA.** NOAA finds shifts in monthly averages by its own method (`then/stations.json`). Run month by month since 2010, this check flagged 11 of NOAA's 23 shifts since 2010 with a start within three months. NOAA has none for Manchester in 2022. It has no adjusted record for Portsmouth.
- **Made-up stations with no drift:** 0 to 11 false flags in 1,500 checks, depending on how noisy they were. A 1.5°F shift was caught within seven months in 18 to 50 of 60 trials, and within about two years in 48 to 60. A 1°F shift can take longer or be missed. These trials used an earlier version of the same test, without the lower limits for ending a flag.
- **Sudden faults since 2015:** 11 at 19 stations, checked every fifth day, including Albany in 2020–21 and Rochester in December 2024. Some, such as Lebanon and Sanford in January 2018, came in a cold snap and may be weather.
- Test: `tests/test-checkup.cjs`.

## Manchester, looked into 2027-01-01

- NOAA's station history ([HOMR](https://www.ncei.noaa.gov/access/homr/services/station/search?qid=ICAO:KMHT&date=all), remarks) says the weather station was moved 2,838 feet southeast on 2022-08-04. `MOVES` in `station-moves.js` adds this to the caution.
- Against 15 airports, lows were about 1.3°F cooler from September 2022 to April 2025. Hourly reports show about 2°F on clear, calm nights and none on cloudy, windy ones, so it is the place and not the sensor.
- From May 2025 lows are about 2.6°F cooler than before the move. The extra drop is in all weather, and the reports carried the maintenance flag on May 4 to 8, 2025. A sensor fault or change is likely and not proven. The caution does not mention it.
- Readings are left alone. For another flagged station, read its HOMR remarks first.

## Station moves, added 2027-01-01

The page lists each station's known moves and marks those inside the chart. Since 2027-01-02 every station's Data quality page has them too, at the user's request, with what NOAA wrote about buildings, trees and pavement nearby. All of it is in `station-moves.js`, typed by hand from the remarks in NOAA's station history. Read the remarks and not only the coordinates: Manchester's mapped position never changed, and many stations' coordinates were only made more precise in 2021.

- Of 2,964 U.S. stations, NOAA has a record for 2,627 and remarks for 1,176. 93 have a move of the weather station, 83 (some of them the same) are said not to have moved since the ASOS began, and 19 have a change nearby (`NEAR`). Most AWOS stations have no remarks. Canada and the rest of the world are not in HOMR, and the page says so.
- Left out: moves of rain gauges, snow boards, offices, barometers and volunteers' homes, and cooperative stations later joined to an airport. Where the ASOS replaced readings at another spot, the distance between the two counts as a move.
- NOAA's surveys of obstructions (529 stations) are not used. Most differences between two surveys are rewording, not real change. They stay in the raw table under "Station history".
- Berlin, NH: the remark says 624 miles, surely feet, so no distance is given. Eden Prairie (KFCM) uses the corrected coordinates of the 2010 remark.
- To read them again, `python3 tools/station-notes.py WORK`.
- Pease, Sanford and Plymouth are not ASOS and have no remarks. The FAA's 28-day airport data has an AWOS file with each station's type, start date and surveyed position. All 64 issues from March 2022 (the oldest online) to January 2027 were compared on 2027-01-02: type, start date and position never changed for these three. That does not rule out a move, because the same files still give Greenville-Spartanburg's position from before its 2019 move, and Manchester's never changed in 2022. Pease is listed as a USAF AN/FMQ-19.
- NOAA can add a move months late. Look again each January, and when a station is newly flagged.

## Next

- After the merge, check that `data/nightly.json` lists `checkup` as ok and that the page loads.
- The country page can show the same cautions for archived cities.

## Entry check for new stations

Run this before adding a station to `stations.txt`. It looks over the station's whole history and changes nothing on the site.

```
node tools/entry-check.cjs /tmp/work KORH
```

It builds the station's files in the scratch folder the way the nightly build would (a few minutes), compares them with every airport within 130 miles, open or closed, and writes `checkup/entries/KORH.md`.

1. Read the page. **Ready** means nothing stands in the way. **Settle first** lists readings that are probably false. **Partly checked** means too few airports.
2. Look at each listed stretch by hand, and write what you found under "Checked by hand". A new run keeps that part.
3. Fix what is false (`FALSE` in `quality.js`, or the source order) before the station joins.
4. Add the station to `stations.txt`, and run `node tools/checkup-neighbors.cjs /tmp/work/data /tmp/work/cache KORH`.

`tests/test-entry-check.cjs` fails when a station after the first 19 has no page, or has something to settle and nothing written about it.

What it checks (`entry.cjs`):

- **Values** in the order station pages use: the report's own high and low, then NOAA, then the airport's summary. The nightly check reads only `daily.csv`, which before about 2000 is not always what a page shows.
- **Drift**: the nightly rules, run for every month since the record began. The eight steadiest airports are picked again every five years. Drifts are listed and do not stop a station, because the site flags drift and leaves readings alone. One of 2.5°F or more does.
- **False stretches**: two weeks 5°F or more off, and six times the station's usual scatter for the season (or 9°F). Milder ones are listed as probable weather.
- **Rain**: three months far from the airports' share, allowing for how patchy rain is there, and very wet days no airport saw.
- **NOAA**: years when 5% of days are 5°F or more from NOAA's own record.
- **Gaps**, thin hourly years, and years when the quality rules set aside 100 or more values.

**Not checked:** wind, gusts, pressure, dew point and single hours. Before a station joins, list its largest and most isolated hourly values and read the reports behind them. Worcester came out Ready and still had a false 147 mph gust and two winters of another station's night reports (quality.md).

A summit has no airport near its height. It is compared with airports far below, where only a large fault shows.

**Tried on the 19 stations here, 2026-12-29.** Six came out Ready: Pease, Burlington, Denver, Concord, Whitefield and Beverly. It found Sanford's false rain of 2002 and 2004, known already, and false temperatures that were not known at Dover (January 2012), Lebanon (January and February 2011, February 2026) and Sanford (August and September 1999). All are blanked now. The days are in [quality.md](../quality.md#readings-found-false).

A stretch's dates are those of the two-week windows, so they run wider than the fault. Dover's was listed as January 12 to 30 and only January 19 to 22 was false. Read the hourly reports, with sky, wind and dew point, before blanking anything: a cold hollow such as Sanford's is often 5 to 11°F below its neighbors on a clear, calm night.

Stretches at other stations (Boston 1984, Midway 1998, Manchester 2003, Boise 2014, Phoenix 1953 and 1954) have not been looked into. Boise's is probably a cold-air pool in the valley.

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

- **Flagged now:** Portsmouth highs +0.9 since June 2024 and lows +0.8 since November 2023; Manchester lows −1.6 since September 2022; Phoenix highs +1.0 and lows +1.1 since early 2023; Portland highs −1.0 since March 2022; Concord highs +1.2 since July 2025; Denver highs −1.4 since June 2025. At Manchester, Phoenix, Concord and Denver, NOAA's own daily record gives the same result, so these are not faults in the site's files. Causes have not been looked into.
- The roadmap example gave Portsmouth's highs as +1.4 against four airports and 2019–2023. Eight airports and the five years before June 2024 give the smaller figure.
- **Against NOAA.** NOAA finds shifts in monthly averages by its own method (`then/stations.json`). Run month by month since 2010, this check flagged 11 of NOAA's 23 shifts since 2010 with a start within three months. NOAA has none for Manchester in 2022. It has no adjusted record for Portsmouth.
- **Made-up stations with no drift:** 0 to 11 false flags in 1,500 checks, depending on how noisy they were. A 1.5°F shift was caught within seven months in 18 to 50 of 60 trials, and within about two years in 48 to 60. A 1°F shift can take longer or be missed. These trials used an earlier version of the same test, without the lower limits for ending a flag.
- **Sudden faults since 2015:** 11 at 19 stations, checked every fifth day, including Albany in 2020–21 and Rochester in December 2024. Some, such as Lebanon and Sanford in January 2018, came in a cold snap and may be weather.
- Test: `tests/test-checkup.cjs`.

## Next

- After the merge, check that `data/nightly.json` lists `checkup` as ok and that the page loads.
- The country page can show the same cautions for archived cities.
- Entry check for new stations: run `check` over a whole history before a station joins.

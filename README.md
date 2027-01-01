# Station Climate

**Development** — Read the [current handoff](HANDOFF.md) and [contributor instructions](AGENTS.md) before making changes. Update the handoff at each milestone.

## GitHub Pages port of Station Climate v16

This branch ports the interface from Station Climate v16 as published on December 16, 2026 (source snapshot `94a0fff321a77a9d1a3cc131f4a248a0c1b097a8`). It carries over the station dashboard, hourly temperature/dew-point timeline and records, climate and history views, regional radar and station models, U.S. and regional leaderboards, event and historical NWS text search, and station comparison.

The app is static and reads the existing public nightly archive at `https://dsmichaud.github.io/climate/data/`; other weather data come from the same upstream providers as in v16. No hosted Sites identity, credentials, private browser settings, or archive data are included. Browser-local settings do not transfer between the Sites and Pages domains. The nightly workflow and station list are unchanged. The older Windows installer is separate and not included here.

**Preview this branch without deploying:** from the checkout run `python -m http.server 8765 --bind 127.0.0.1`, then open `http://127.0.0.1:8765/`. Use `python serve.py` if you need the existing local data relay. Run the regression tests with `node --test tests/*.cjs tests/*.mjs`. To add a feature with its own nightly step, see [nightly/README.md](nightly/README.md).

The documentation below describes the older 3.0 interface and Windows distribution; its screenshots or labels may not match v16.

A Weatherspark-style climate website for airport weather stations (ASOS and AWOS), built from each station's own observation history. It covers live conditions, climate, history, records, storms, drought, El Niño and La Niña, data quality, and the region around the station.

The same `index.html` runs three ways:

- **On your PC as a service** with its own desktop icon. It starts at sign-in, keeps your saved stations downloaded on disk, and opens in its own window.
- **As a hosted website** on GitHub Pages, built nightly with fresh data.
- **On an iPhone as a standalone app**, by saving the hosted site to the Home Screen.

## New in 3.0

- **Whole record by default.** A station opens on every year it has. The period button on each station page narrows it to a range of years, or returns to the whole record. On Now, Climate, month, Last 30 days and Region pages the recent years behind the normals appear first, and the older years load in the background.
- **Faster, steadier downloads.** IEM accepts one request at a time from an address, so hourly data are now requested in ten-year blocks, one after another, and the app waits when IEM is busy instead of failing. A 79-year record loads in about 75 seconds the first time. A progress bar shows the percentage, the years done and the time left.
- **ERA5 check works for long records.** Each decade is kept as it arrives and the app waits out Open-Meteo's per-minute allowance, so a load never starts over.
- **Canadian rain and snow.** Hourly precipitation from the nearest Environment Canada gauge, daily records, and snowfall filled from observers nearby. See `canada/README.md`.
- **Region by distance.** The Region page finds every station within 50 to 400 km from a built-in station list. No state needs to be typed, and neighboring states and Canada are included.
- **A day or event across the region.** Any day, or an event of up to seven days, at every nearby station:
  - a map and ranking by peak gust, precipitation, snowfall, high or low;
  - hourly traces at the nearest stations;
  - NWS storm reports, warnings in effect, and archived radar with a time slider;
  - ranks of the nearest twelve stations against their own records.

  Day pages and storm storylines link to it.
- **Phone charts.** Touching a chart shows a compact readout along the top of the chart that follows your finger and fades a few seconds after you lift it. Tap the readout to open the day or table. Nothing can widen the page any more.
- **Navigation.** A home screen with station search by city, airport name or ID, "Near me", My stations and recent stations. Station pages have a sidebar on wide screens and a tab bar with a More sheet on phones.
- **Storm Prediction Center reports** load again (SPC moved and zipped its files).

## On your PC: desktop icon and start at sign-in

Needs Python 3 (an Anaconda install is found automatically). No administrator rights are needed.

1. Keep this folder somewhere permanent.
2. Double-click **Install Station Climate.cmd** once.
3. Use the **Station Climate** icon on the desktop or in the Start menu.

What it sets up:

- A small background service (`station_climate_service.py`) that starts when you sign in, with no window. It listens on this PC only, at `http://localhost:8787/`.
- The desktop icon opens the app in its own Edge or Chrome window.
- **My stations:** choose **Save** on a station page. The service downloads that station's whole record in the background, stores it compressed (about 0.15 MB per station-year), and refreshes it once a day. Saved stations open in a few seconds.
- Stations you open without saving are downloaded by the browser and kept in the browser's own storage.
- Data live in `%LOCALAPPDATA%\StationClimate`. The log is `service.log` in that folder.

Useful commands, from this folder:

```
python station_climate_service.py --status    what is running and what it holds
python station_climate_service.py --stop      stop the service
```

**Uninstall Station Climate.cmd** removes the icons and stops the service. It leaves the downloaded data in place.

To update, replace the files in this folder and run the installer again.

## Hosted site and iPhone app (GitHub Pages)

A nightly GitHub workflow downloads the whole record of each station in `stations.txt` and publishes it with the app. Those stations open at once on any device. Any other station is downloaded by the phone or browser when it is opened.

Upload these files to the repository (replacing the old ones):

- `index.html`, `manifest.webmanifest`, `sw.js`, the four `.png` icons
- `refresh.py`, `stations.txt`, `README.md`
- `.github/workflows/refresh.yml` (unchanged from 2.x; `refresh.yml` is a copy for pasting when creating it on a phone)

The PC-only files (`station_climate_service.py`, `install.ps1`, the two `.cmd` files, `StationClimate.ico`, `build_station_index.py`) are not needed on the site, and do no harm there.

First-time setup, all possible from a phone in Safari:

1. **Upload the files** with **Add file**, then **Upload files**. If the menu is hidden, tap **aA**, then **Request Desktop Website**.
2. **Create the workflow** file `.github/workflows/refresh.yml` and paste in the contents of `refresh.yml`.
3. **Switch Pages to the workflow:** **Settings**, then **Pages**, then set **Source** to **GitHub Actions**.
4. **Run it once** from the **Actions** tab: **Build Station Climate**, then **Run workflow**. The first run takes about two minutes per station; later runs refresh only the current year.
5. **Install on the iPhone:** open `https://YOUR-USERNAME.github.io/REPOSITORY/` in Safari, tap **Share**, then **Add to Home Screen**. It opens full screen like an app, and pages you have visited open offline.

Before adding a station, run the entry check over its whole history (checkup/README.md). To add stations to the nightly build, edit `stations.txt` (one ICAO identifier per line, optionally with a first year). Each station's whole record is about 1 MB per year, and a GitHub Pages site may hold 1 GB, so keep the list to about ten long-record stations, or give a first year to trim them.

GitHub pauses scheduled workflows in public repositories after 60 days without commits. A commit, or **Run workflow**, restarts them.

## Finding things

- **Home:** search by city, airport name or ID; **Near me**; My stations; recently opened.
- **Search** in the top bar (or press **/**): a station, a page, a date ("2024-01-15", "Jan 2024"), a comparison ("compare KBOS"), or a question ("last 90 degree day", "wettest month", "record high july 4").
- **Station pages:** sidebar on wide screens; on phones, the tab bar (Now, Climate, History, Events, More).

| Group | Pages |
|---|---|
| **Now** | At-a-glance cards, live observation ranked against the record, alerts, the NWS 7-day forecast in climate context, climate odds, this date in history |
| **Climate, Months** | Year-round climate and one page per month |
| **History** | Last 30 days; every year (calendar, water or snow year), month and day, with raw METARs and 1-minute wind |
| **Region** | Climate averages within a distance; a day or event across the region |
| **Records** | Records and extremes, return periods, NOAA Atlas 14; monthly tables; long record (GHCN-Daily) |
| **Events** | Overview (ask the record, famous storms, worst storms here); storms here; find days; similar days. Replays, the condition search and hour-by-hour matching share the same tabs |
| **Unusual right now** (`digest/`) | Archived stations and U.S. cities in one list, each ranked against its own record each night; the extremes and records of each week, with filters and an RSS feed |
| **Unusual right now, map** (`country/`) | About 390 U.S. cities ranked against their own official records each night, on a map and in a list, by temperature, precipitation or snow |
| **City pages** (`city/`) | Normals, ranks and records for 415 U.S. cities, with records for any date and the past twelve months |
| **Decades compared** (`then/`) | Ten-year averages at each archived station, what changed between them, and how much of it NOAA puts down to changes at the station |
| **Station check-up** (`checkup/`) | Each station's highs and lows compared nightly with the airports around it, to flag a thermometer that has drifted; see [checkup/README.md](checkup/README.md) |
| **Snow by winter** (`snow/`) | Snowfall each winter at six New England airports (Portsmouth, Rochester, Sanford, Plymouth, Beverly, Lebanon), from named observers around them; see [snow/README.md](snow/README.md) |
| **Analysis** | Trends and variability; explore conditions; climate calendar; data quality with the ERA5 check; 1-minute wind |
| **Applications** | Wind resource screening; work windows |
| **Compare** | Up to four stations side by side |

Every chart has **Data**, **CSV**, **Share** and **PNG** buttons. **Cite** copies the data sources and methods behind the current page.

## Region pages

- **Climate averages:** average high and low, annual precipitation and snowfall, average wind, hot days and freezing nights, over the last 5 to 30 years, for stations with at least 60% of days reported. The nearest 120 stations are used when more are in range.
- **A day or event:** values come from IEM's daily summary for each station's own local calendar day. For events of several days, precipitation and snowfall are totals, gust and high are the highest daily value, and low is the lowest.
- **Ranks against each station's own record** are computed for the nearest twelve stations with at least five earlier years. Their daily records are downloaded once (about ten seconds) and kept for 45 days.
  - Gust, precipitation and snowfall are ranked against every period of the same length in the record, counting each separate episode once.
  - Highs and lows are compared with every day within 15 days of the date in other years, and shown as a departure from that average with a rank.
  - Ordinary values are described by how often they occur, not ranked.
- **Storm reports** exist from about 2003, **warnings** from 2005 for most products, and **radar** composites from 1995.

## Settings

- **Units.**
- **Climatology period:** averages, normals and chances use these years. The default is the last 30 complete years of the loaded record. Records, trends, history and events always use the whole loaded record.
- **Normals on the history graphs:** this record's averages, or the NWS 1991 to 2020 normals where available.
- **Quality control:** suspect values are set aside before computing and listed on Data quality. The rules are in `quality.js`, shared with the nightly build ([quality.md](quality.md)).
- **Uncertainty:** optional 95% ranges on monthly average temperatures.

## Data sources

- **Hourly METAR and SPECI reports, daily summaries, station list, storm reports, warnings, radar composites:** Iowa Environmental Mesonet.
- **Station metadata, live observation, forecast and alerts:** api.weather.gov.
- **GHCN-Daily:** NOAA NCEI.
- **Oceanic Niño Index:** NOAA Climate Prediction Center.
- **US Drought Monitor:** county statistics.
- **NOAA Atlas 14:** NWS Hydrometeorological Design Studies Center.
- **Storm reports near the station:** SPC severe weather database.
- **ERA5 reanalysis:** via the Open-Meteo archive API. It is free for non-commercial use; commercial use needs an Open-Meteo subscription.
- **1-minute ASOS wind:** IEM, with NCEI files as a fallback.
- **Station history:** NOAA HOMR.
- **Map:** OpenStreetMap.

Atlas 14, the Oceanic Niño Index, the Drought Monitor and SPC reports cannot be read directly by a browser. They are available through the PC service, or on the hosted site for stations in the nightly build.

## Methods notes

- **Sky cover:** ceilometers do not see cloud above about 12,000 ft, so clear-sky shares, sunshine and solar energy lean high.
- **Sunshine estimate:** from sky cover, using Haurwitz clear sky with a Kasten-Czeplak cloud reduction.
- **UTCI:** the official polynomial, with mean radiant temperature from ASHRAE 55 SolarCal.
- **Missing values:** IEM decodes a missing temperature or dew point as 0°C in some older reports. Where nearby reports contradict it, the value is left blank and listed under Data quality.
- **Snow on the ground:** the station's own daily or hourly depth, or an observer within 25 miles for winters it did not measure; see [depth/README.md](depth/README.md).
- **Today's precipitation:** the P group in a METAR grows through the hour and starts over after the routine report. `hourlyPrecip` in `live-stations.js` counts each hour's largest amount once, the current hour included. Snow or rain reported without a gauge amount (an observer's report, or `PNO`) is missing, not zero, and the total then carries a ≥ sign.
- **Daily extremes:** since July 1996 the high and low come from the 6-hour and 24-hour groups in the station's own METARs, which hold what the hourly temperatures miss. Days run from midnight to midnight standard time. NOAA's daily value fills in where a report is missing, then IEM's summary. An IEM daily value more than 15°F beyond every nearby hourly report, or a low that is a misread peak wind code, gives way to the hourly extreme. A daily low taken only from daytime reports, or a high only from night ones, is left blank, and so is zero precipitation from years with no gauge. Changes are listed in `data/ID/daily-corrected.csv`.
- **Home page:** leads with the most unusual recent fact at the first saved station, or Portsmouth. The build writes the facts for every archived station to `data/headlines.json` (`news` in `unusual.js`).
- **How unusual is this?** `unusual.js` counts from the same daily series as the ranks (`history-ranks.js`): rank, how often, the last and next time, and the longest wait. These are counts of observed days, not return periods.
- **Return periods:** GEV and Gumbel fits by L-moments with bootstrap bands, and a trend-aware maximum-likelihood GEV.
- **Trends:** Mann-Kendall tests with Theil-Sen slopes.
- **Drought index:** gamma fits to 3- and 12-month totals for each calendar month.
- **ERA5 check:** monthly station wind, cloud and sunlight against ERA5 daily means at the nearest grid point.
- **Wind resource and work windows:** screening tools based on 10 m airport winds with an assumed shear exponent.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole app, including the built-in station list |
| `manifest.webmanifest`, `sw.js`, icons | Make it installable and usable offline on a phone |
| `refresh.py`, `stations.txt` | The data step (standard library only) and the nightly station list |
| `refresh.yml` | Copy of `.github/workflows/refresh.yml` |
| `station_climate_service.py` | The PC service: serves the app, keeps My stations on disk, relays blocked sources |
| `install.ps1`, `Install Station Climate.cmd`, `Uninstall Station Climate.cmd`, `StationClimate.ico` | Desktop icon, Start menu entry and start at sign-in |
| `build_station_index.py` | Rebuilds the station list inside `index.html` (run once or twice a year) |
| `tools/station-changes.py` | Rebuilds `then/stations.json`, NOAA's adjustments for changes at each station (run each January) |

City names for stations come from [GeoNames](https://www.geonames.org/) (CC BY 4.0) and [airportsdata](https://github.com/mborsetti/airportsdata) (MIT), built by `tools/city-names.py`.

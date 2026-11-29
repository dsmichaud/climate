# Station Climate 2.0

A Weatherspark-style climate website for airport weather stations (ASOS and AWOS), built from each station's own observation history. It covers climate, history, records, live conditions, storms, drought, El Niño and La Niña, and data quality. It runs as an iPhone app from GitHub Pages, or as a single file on a PC.

## Two ways to run it

**1. iPhone app on GitHub Pages (recommended).** A nightly GitHub workflow downloads your stations' full records and publishes them with the app. Phones then load from the site itself: fast, with no rate limits and no blocked requests.

**2. Single file on a PC.** Open `index.html` in Chrome or Edge. If the browser blocks a data source, double-click `run_local_helper.bat` (or run `python serve.py`) and use `http://localhost:8765`. Use `run_for_iphone.bat` to serve it to a phone on the same Wi-Fi.

## iPhone setup (all from the phone)

Use Safari, not the GitHub app (the app cannot upload files). If the **Add file** menu is hidden, tap **aA**, then **Request Desktop Website**.

1. **Upload the app files.** In your `station-climate` repository, choose **Add file**, then **Upload files**. Pick these from the unzipped folder and commit:
   - `index.html`, `manifest.webmanifest`, `sw.js`
   - the four `.png` icons
   - `refresh.py`, `stations.txt`, `README.md`
2. **Create the workflow.** Choose **Add file**, then **Create new file**. Name it `.github/workflows/refresh.yml` (typing the slashes creates the folders), paste in the contents of `refresh.yml`, and commit.
3. **Switch Pages to the workflow.** Go to **Settings**, then **Pages**, and under **Build and deployment** set **Source** to **GitHub Actions**.
4. **Run it once.** Open the **Actions** tab, choose **Build Station Climate**, then **Run workflow**. The first run downloads every year for each station, roughly 5 to 15 minutes per station. After that, nightly runs only refresh the current year.
5. **Install the app.** Open `https://YOUR-USERNAME.github.io/station-climate/` in Safari, then tap **Share**, then **Add to Home Screen**. It opens full screen like an app, and pages you have visited open offline.

To add stations, edit `stations.txt` (one ICAO identifier per line, optionally with a first year) and commit. Each commit rebuilds the site.

GitHub pauses scheduled workflows in public repositories after 60 days without any commits. A commit, or **Run workflow**, restarts them.

## Navigation

Each station opens on **Now**. Press **/** anywhere to jump to a page, a date ("2024-01-15", "Jan 2024"), a station ("KBOS") or a comparison ("compare KBOS"), or to ask a question ("last 90 degree day", "wettest month", "record high july 4", "first freeze 2024").

| Menu | Pages |
|---|---|
| **Now** | At-a-glance cards, live observation ranked against the record, active alerts, the NWS 7-day forecast in climate context, climate odds, this date in history, last 30 days |
| **Climate** | Year-round climate, including icing conditions |
| **Months** | One page per month |
| **History** | Last 30 days, every year and month (NWS-style climate graphs with calendar, water-year and snow-season views, plus year comparisons), and every day with raw METARs and 1-minute wind |
| **Records** | Records and extremes, return periods that allow for trends, NOAA Atlas 14 comparison; Monthly tables; Long record (GHCN-Daily, often back to the 1800s) |
| **Events** | Storm catalog (windstorms, snowstorms, ice storms, heavy rain, heat waves, cold outbreaks, dense fog, rain on snow, warm nights, wind-chill episodes, plus SPC reports nearby); Event finder; Analog days |
| **Analysis** | Trends and variability (distribution shifts, drought index and US Drought Monitor, El Niño and La Niña composites); Explore conditions; Climate calendar; Data quality (observing eras, homogeneity tests, ERA5 check); 1-minute wind |
| **Region** | Map and leaderboards for every ASOS station in the state |
| **Applications** | Wind resource screening; Work windows |
| **Compare** | Up to four stations side by side |

Every chart has **Data**, **CSV**, **Share** (an image card for reports or slides) and **PNG** buttons. **Cite** copies the data sources and methods behind the current page. Page settings are saved in the link, so a shared link reopens the same view.

## Settings

- **Climatology period:** averages, normals, chances and other climate statistics use these years. The default is the last 30 complete years of the loaded record; the alternatives are 1991 to 2020 (the NWS normals period), all loaded years, or a custom range. Records, trends, history and events always use the whole loaded record.
- **Normals on the history graphs:** this record's averages, or the NWS 1991 to 2020 normals where available.
- **Uncertainty:** optional 95% ranges on monthly average temperatures.

The **data confidence** badge on every page flags:
- short climatology periods
- coverage gaps
- the switch from human to automated sky observations
- years with only a few reports a day
- wind breaks inside the climatology period

## Long records

Periods up to 130 years can be loaded. Each year is stored in the browser in compact binary form, so a 76-year record loads and computes in a few seconds on a PC.

Older years differ:
- Human observers reported high cloud that ceilometers miss.
- Some years have reports only every few hours.

The app detects both, and the drought index and dry-spell answers skip sparse years. For consistent daily statistics over the whole record, use the **Long record** page, which reads NOAA's GHCN-Daily station record.

## Data sources

- **Hourly METAR and SPECI reports:** Iowa Environmental Mesonet ASOS/AWOS archive.
- **Daily snowfall and snow depth:** NWS daily climate reports, via IEM daily summaries.
- **Station metadata, live observation, forecast and alerts:** api.weather.gov.
- **GHCN-Daily:** NOAA NCEI.
- **Oceanic Niño Index:** NOAA Climate Prediction Center.
- **US Drought Monitor:** county statistics.
- **NOAA Atlas 14:** precipitation frequency, from the NWS Hydrometeorological Design Studies Center.
- **Storm reports:** SPC severe weather database, prepared by the nightly workflow.
- **ERA5 reanalysis:** via the Open-Meteo archive API. It is free for non-commercial use; commercial use needs an Open-Meteo subscription.
- **1-minute ASOS wind:** IEM, with NCEI files as a fallback.
- **Station history:** NOAA HOMR.

## Methods notes

- **Sky cover:** ceilometers do not see cloud above about 12,000 ft, so clear-sky shares, sunshine and solar energy lean high.
- **Sunshine estimate:** from sky cover, using Haurwitz clear sky with a Kasten-Czeplak cloud reduction.
- **UTCI:** the official polynomial, with mean radiant temperature from ASHRAE 55 SolarCal.
- **Return periods:** GEV and Gumbel fits by L-moments with bootstrap bands. The trend-aware fit is a maximum-likelihood GEV whose location changes linearly with time, tested against no trend.
- **Trends:** Mann-Kendall tests with Theil-Sen slopes.
- **Drought index:** gamma fits to 3- and 12-month totals for each calendar month.
- **El Niño and La Niña:** seasons classed by the ONI for the same three months (±0.5 °C). With 20 to 30 years there are few seasons of each phase.
- **Icing:** at the surface (about 10 m). The IEA class shown is indicative only, because icing aloft is usually more frequent.
- **Wind resource and work windows:** screening tools based on 10 m airport winds with an assumed shear exponent.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole app |
| `manifest.webmanifest`, `sw.js`, icons | Make it installable and usable offline on a phone |
| `refresh.py`, `stations.txt` | The nightly data step (Python standard library only) and its station list |
| `refresh.yml` | Copy of `.github/workflows/refresh.yml`, for pasting when creating the workflow on a phone |
| `serve.py`, `.bat` files | Optional local helper for running the single file on a PC |

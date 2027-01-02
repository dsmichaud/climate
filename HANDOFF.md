# Station Climate development handoff

Updated 2027-01-02 · [Development instructions](AGENTS.md) · [Application guide](README.md)

## Resume here

Highs and lows from the raw reports are built and waiting for the user's review. See the next section for what to check after the merge.

Verify the annual and monthly NZSP pages and the spatial filters after deployment. Added guards for annual and monthly polar periods with no paired sunrise and sunset. Replaced pressure-only checks with opt-out field-level checks across all numeric leaderboard measures and dependencies. Non-pressure checks restrict elevation differences and use shorter ranges for local phenomena. Pressure uses up to 330 km and 90 minutes to cover sparse areas, requiring stronger evidence when only two neighbors agree. No station blacklist. Preserve true storms and summit readings where possible. Countries use English labels except USA, UK and UAE. Tests include simulated Tok and Coldfoot readings, KLVL, sparse peers and polar day/night. Visitor counts and maps by country and U.S. state (own Cloudflare Worker, `analytics/`) are wired to the home footer and More. See analytics/README.md for the public endpoint, scope, privacy choices and limitations. The hosted D1 migration passed locally and the deployed GET returned an empty list with GitHub Pages CORS. Four simulated views in two browsers passed SQLite tests. No past traffic is inferred. Verify the first real requests. WMO buttons open the latest rolling snapshot with station-local observation history, not a historical climate archive.

[First deployment](https://github.com/dsmichaud/climate/actions/runs/52098280700) and [second deployment](https://github.com/dsmichaud/climate/actions/runs/52098821908) succeeded. Live browser checks on Dec 27 found 5,100 METAR-only vs 8,035 combined current stations, distinct local dates and zones, and 239,760 reports from 8,547 stations over 24 hours. The final build showed one suspect pressure hidden worldwide and NZSP 2024–2026 showed seven Open-Meteo cards and populated date records and percentiles. Four Node test files passed. The extreme winter days and Alaska pressure cases are checked (section 2 below). Check that scheduled SYNOP snapshots continue advancing.

The old site queried IEM airports only. The downloaded feed decoded to 35,582 reports, 4,070 current sites at build time and 4,392 over the day before airport deduplication. National, regional and mixed-source Node tests passed. Regional radius queries remain airport-only. Newest matching METAR has priority in Current. Station times use UTC fallback. Mount Washington is included by default in both views.

## Local pages for every station

Approved by the user on 2027-01-02: fold or expand the pages that cover few stations, one at a time, in this order. Seasonal milestones, Search by conditions and Similar stretches, Outdoor comfort, Hourly climate, Coast vs. inland, Storm replays, Decades compared, Station check-up. Each old page goes only when its replacement is live and checked, and its address then forwards. Forecast accuracy stays as it is. Delete the `fast/` trial page (not its scripts).

- **Seasonal milestones** is now "First and last dates" on every station's Records page (`milestones.js`, `firstDates` in `index.html`), with first highs of 60 to 100, one chosen year against the usual dates, and its place among all years. Address: `records?dates=t70&year=2026&usual=normal`. Years run from July south of the equator.
- A year counts only if no reading is missing where its date could have fallen, judged by the earliest and latest dates of all years there. The old page let any missing day since January spoil a year, which would leave few years at small airports.
- Freeze dates now use the low the pages show (reports first, then NOAA). They used NOAA's first, so Pease's first fall freeze of 2026 was October 18 here and October 17 on the old page. When only an hourly reading is left, NOAA's low still wins.
- Evidence: against the old page's confirmed dates since 1991 at Pease, Boston, Plymouth, Boise and Denver, 900 match, 10 differ and 3 are now left out as unsure. Boise's late freeze of June 7, 1995 is real (31 in the official record); the old page used IEM's 33.
- `seasons/` only forwards old links now. `seasons/build.py` still runs each night, unused, because a change to `refresh.py`'s code makes the next build download everything. Drop it with the other leftover steps (`hourly.cjs` and the event files) when the last page that reads them is gone.
- **Search by conditions** is now "Several conditions" in Find days (`conditions.js`, `findSeveral` in `index.html`), for every station and its whole record. Address: `find?q=<JSON>`, the old page's query without `station` and `compare`; `find?preset=heat` opens an example. Saved searches use the old page's storage, so they carry over. Switching station keeps the search.
- **Similar stretches** is now "Hour by hour" in Similar days (`stretch-match.js`, `stretches` in `index.html`). Address: `analogs?stretch=1&date=&hour=&radius=&season=&clock=&keys=`. It opens on the station's own strongest event, and the daily page's "Find similar weather" link now works at every station.
- Changed on purpose: temperatures are compared as the whole degrees shown; the percentile uses all years loaded, not 1991 on; the three hours of rain before a reading are the three just before it (the old page skipped the last one); blanks that mean something (no gust, calm, too mild for wind chill) no longer count as missing readings.
- Not carried over: the count for several airports side by side, the rule comparing a station with Concord (the Coast vs. inland step covers it), and saving single events.
- Evidence: since 1991 at Boston and Pease, blizzard, thunder, pressure, high wind and fog searches return the same hours as the old page. The rest differ only by the changes above and by the daily source each page uses. Boston's 14 searches: `muggy` 200 and 200 times, `freeze` 129 and 129. Similar stretches picks Hurricane Gloria (September 27, 1985) as the closest to Hurricane Bob at Pease.
- Both were live and checked on 2027-01-02, so `events/index.html` and `events/analogs.html` only forward old links now, and their scripts are gone. `events/engine.js` stays for Outdoor comfort and Coast vs. inland, and `events/narrative.*` for Storm replays. The `fast/` trial page is deleted too; the other `fast/` files are in use.
- **Outdoor comfort** is now "Good days outside" in Work windows (`good-days.js`, `goodDays` in `index.html`), for every station with hourly reports. Address: `work?good=1&low=&high=&wind=&dry=1&air=1&h0=&h1=&need=&run=&show=&date=6-12`. The limits stay when the station is changed, and the station seen before stays on the chart as a second line. That replaces the old page's second airport; the two are no longer matched hour by hour.
- A day is decided when its missing hours could not change the answer, where the old page dropped any day with a missing hour. Runs of days still need every day known. Temperatures are whole degrees.
- Evidence: 1991 to 2025 at Pease, Phoenix and Boston (Boston with a 15 mph limit and dry hours), good hours by month are within 2 points of the old page and three good days in a row within 5 (Phoenix in June, 78% and 73%, where the 100°F limit decides and whole degrees matter).
- Live and checked on 2027-01-02 (Missoula, Phoenix), so `comfort/` only forwards old links now.
- **Hourly climate** is now a page under Analysis at every station (`hour-climate.js`, `hours` in `index.html`) instead of a dialog for the nightly ones. Address: `hours?date=7-4&hour=15&show=T&years=1991-2020`. It adds sea-level pressure, every year at the hour, and the usual range within a week of the date for every measure. The station seen before stays on the chart. Live readings and forecast records were left out because Now already compares both with the same hours.
- Evidence: 1991 to 2020 at Boston (January 15) and Denver (July 4), at four hours each, the count, average, low, high and their years all equal the old files.
- Live and checked on 2027-01-02, so `?hourly=ID` forwards to the page and `hourly.js` is deleted. `hourly.cjs` still writes its files each night: Coast vs. inland reads some of them.
- **Coast vs. inland** is now "Hour by hour" in Compare (`hour-pairs.js`, `comparePairs` in `index.html`), for any two airports. Address: `#/compare/1991-2025/KPSM,KMHT?hours=1&m0=4&m1=6&h0=12&h1=17&gap=20&level=70&wind=1&dir0=45&dir1=160&speed=3&days=split&day=2022-05-21`, and `show=` Td, W or V. With three or four stations, `a=` and `b=` name the two. Values in the address are in °F, mph and miles.
- Airports in different time zones are matched at the same moment, on the first one's clock. Months and hours may wrap. The old page listed only the second station's advantage; this one also lists the first's.
- Evidence: 1991 to 2025, April to June, noon to 5 PM, Pease and Manchester: 18,281 pairs on both pages, 8,618 with the sea wind filter on both, and the same leading dates. "Reached 70 while the coast did not" is 1,771 of 7,549 hours here and 1,979 of 7,519 there, because temperatures are whole degrees here (21.1°C is 69.98°F, which the old page counted as below 70).
- Live and checked on 2027-01-02 (Pease and Manchester, Missoula and Phoenix), so `coast/` only forwards old links now. No page reads the event files or `events/engine.js` any more.
- **Famous storms** is now a tab in every station's Events (`famous`, `stormRow` in `index.html`; data in `storms/storms.json`, about 60 KB compressed). Address: `famous?where=us&type=Tropical&order=deaths&q=florida`. Each storm gives NOAA's account, deaths and cost, what this station reported, and links that open its days in Region at an airport in each affected state.
- `tools/storm-list.py CACHE` makes the list: NOAA's billion-dollar disasters (1980 to 2024, NOAA has stopped adding to it), every snowstorm rated 3 or more by NOAA's Regional Snowfall Index since 1948, and the 30 New England events in `stories/events.json`. Run it each summer for new snowstorms. Storms since 2024 other than snow need another source.
- The airport for each state comes from NOAA Storm Events (damage and deaths with a position), the hurricane track, or the most snow or rain at a ranked city; otherwise it is the state's main airport (about a third). Snowstorms from the index are listed under states where a ranked city measured 3 inches.
- NOAA's list has wrong dates for Lili (2002) and Frances (1998), a month or two early by its own text, and starts Sandy after landfall. `FIX` in the tool corrects them. Every other hurricane was compared with its track; Alberto (1994) starts four days after landfall because the floods are what NOAA counted.
- Nine disasters have no account, because NOAA's text lists two with the same name in one month.
- Live and checked on 2027-01-02 (Pease, Missoula), so `events/library.html` forwards to it. `stories/` is now only the satellite loops and bulletins of six New England storms (`storm1993/` is the seventh); any other old replay link opens its days in Region. Saved (starred) storms were not carried over.
- **Decades compared** is now a view of Long record at every station (`decades.js` for the sums, `decades-view.js` for the page, `decades` in `index.html`). Address: `longrec?decades=1&show=cold0&then=1957`.
- The 20 stations first built for it keep their own rules (`then/stations.json`: years before a move left out by hand). Other stations use NOAA's daily record for the airport, with nothing left out. The page says so, gives NOAA's station number, and says when that number belongs to an observer in town. With no NOAA record, it uses the highs and lows loaded from the airport reports.
- `then/network.json` (225 KB compressed, read only on this view) holds NOAA's adjustment for 2,689 more records. `tools/station-changes.py` writes both files. NOAA works the adjustment out again each month, and it can move a lot: Phoenix's corrected rise since 1957 to 1966 was 3.6 on file and 2.7 on 2027-01-02, and Melbourne's disappeared. `then/stations.json` was therefore left as it was; refresh it later in January, when December is final.
- Evidence: at Pease, Phoenix and Melbourne every measured figure equals the old page.
- Live and checked on 2027-01-02 (Missoula, Pease, Phoenix), so `then/index.html` only forwards old links now. The section "Decades compared" below describes the old page; its rules still hold.
- **Next action:** Station check-up on every quality page, after the airport download that ends about 2027-01-04.

## Station moves on every Data quality page

Built 2027-01-02 at the user's request, as part of making local features work for the whole network.

- `station-moves.js` holds NOAA's notes on moves and nearby changes, read by hand for 2,964 U.S. stations. The Data quality page (`q-moves`), the daily page's station history, the check-up page and the cautions in `checkup/notes.js` all use it. Load it before `notes.js`.
- It says when NOAA keeps no notes (most AWOS stations) or does not cover the station (outside the U.S.). Sources, limits and how to read them again: `checkup/README.md`, "Station moves".
- Since 2027-01-02 (user's yes) `StationMoves.mark` draws a dashed "Station moved" line on yearly temperature charts: the temperature panels and high and low percentiles on Trends, and annual mean temperature on Long record (airport records only). Moves without a date are not drawn. Readings and trends are unchanged.
- The user agreed to read NOAA's notes again every January; next in January 2028.
- Next, if wanted: Canadian station histories.

## Faster builds for code changes

Built 2027-01-01 at the user's request. Every merge used to download new data for all nightly stations and make everything again, 13 to 25 minutes, with merges waiting in line.

- A push now publishes with the saved data. `build_plan.py` hashes the files behind each part (station downloads, station files, each nightly step, feed, compact history) and makes again only the parts whose code changed. `python3 build_plan.py` lists them. A new line in `APP_FILES` does not count as a change.
- The nightly run and the "Run workflow" button still download everything. So does a push when `stations.txt` or the download code in `refresh.py` changed, or when the saved data is over 30 hours old.
- So does a push that took a nightly run's place (2027-01-01, at the user's request). GitHub keeps only one run waiting, so on 2027-01-01 a push that arrived 12 seconds after the nightly run, while another build was at work, canceled it and then reused the saved data. December 21 had a canceled nightly run too. `canceled` in `build_plan.py` asks GitHub for the last canceled nightly or hand-started run. If it is later than the saved download, the push downloads everything. If GitHub does not answer, the build goes on as before and says so in its log. Test: `tests/test_build_plan.py`.
- A push that changes only notes, tests or `worker/` starts no build.
- The plan is the first line of the build step's log ("Build plan: ...").

## Today's precipitation from METARs

Found 2026-12-31 from the user's report about Lake Tahoe. Now and today's page took the last report of each clock hour, so a special report minutes after the routine one, when the gauge has just started over, replaced the hour's amount with a trace. Truckee's hours of snow reported by an observer with no amount counted as zero, and the total looked complete.

- `hourlyPrecip` in `live-stations.js` now builds the hours, for the total and for today's hourly table. The current hour counts too. P groups are read from the report text when IEM has not listed the amount yet.
- Evidence, 90 wet California and Nevada airports on 2026-12-31: 19 totals rose (South Lake Tahoe 1.10 to 1.19 in, Santa Maria 0.10 to 0.34). 6 differ from IEM's daily total by more than 0.025 in, against 21 before. Of those, Marysville and Los Angeles were added up by hand and the new totals are right.
- Past days are not affected. They use IEM's daily totals and routine reports only. Checked for December at five airports.

## IEM's new address (iem.weather.im)

Found 2026-12-31. IEM now answers `/json/`, `/geojson/`, `/api/1/` and `/cache/` at `https://iem.weather.im`. The old host sends a 301 without a CORS header, so browsers block it. Command-line requests follow it and look healthy. The regional day page said no summaries were found, and storm reports and alert lookups failed.

- Those paths now use the new address. `/cgi-bin/`, `/ASOS/`, `/vtec/`, `/wx/` and `/p.php` still answer at `mesonet.agron.iastate.edu` and stay there. If one of them breaks in browsers only, check for the same redirect.
- The regional day page now reports an outage when every request fails, not an empty day.
- Checked in a browser with real data for Dec 28, 2026 at KPSM: 36 stations, 178 storm reports, alerts, replay and storm bulletins. Test: `tests/test-iem-hosts.cjs`.

## Storage trial (`fast/`)

Built 2026-12-30 at the user's request: a trial of separate file storage (Cloudflare R2) with the 20 archived stations, before any decision to store every U.S. and Canadian airport. Nothing was downloaded in bulk from IEM and no station page uses it.

- `fast/pack.js` packs many years of a station's CSV into one file arranged by column, and gives back the same text. `fast/build.cjs` unpacks and compares every file before keeping it. All 20 stations (1,260 years) pass: about 140 MB of yearly files become about 52 MB. Boston's 91 years are 3.9 MB.
- `fast/index.html` loaded a station both ways and showed the times (deleted 2027-01-02). In a local test at 20 Mbps with a slowed processor, Boston took 2.3 s against 4.9 s. That is not a phone result.
- `.github/workflows/storage-trial.yml` copies the published files, packs them and uploads them. It needs the secrets `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, limited to the bucket `station-climate`.
- The [first upload](https://github.com/dsmichaud/climate/actions/runs/52852714186) worked on 2026-12-30. The workflow then read Boston's file back from the public address, byte for byte, with the header a browser on the site needs. The files are a snapshot and do not update each night.
- The user's iPhone, Boston: 0.41 s against 1.55 s on home Wi-Fi, 4.07 s against 17.9 s on weak cellular. The user then chose to use the compact files on the 20 station pages.
- **Station pages** (2026-12-30). `fast/nightly-history.cjs` writes `data/ID/history.bin.gz`, every finished year, and notes it in `index.json` as `compact: {from, to, v}`. It is remade only when a source year changes. `compactYear` in `index.html` uses it when eight or more finished years are not yet saved in the browser, and falls back to the yearly files if anything is wrong. `Quality.ingestPacked` reads it without rebuilding the text.
- The files are published with the site, about 52 MB, not read from R2. The `r2.dev` address is rate limited, and 20 stations fit on GitHub Pages. R2 needs a permanent address only when more stations are added than Pages can hold.
- **Evidence.** All 1,240 finished years give the same grid bit for bit as the text reader. Whole-record loads of Boston and Plymouth in a browser gave the same 21 arrays with compact files, with yearly files and with a damaged compact file. Boston's load took 1.0 s of work against 2.0 s with no network delay.
- Live and checked 2026-12-30: all 20 files on the site match their yearly files at the first, middle and last year.
- **Airport file address.** `worker/` is a small Cloudflare Worker that hands out the stored airports' files from the bucket (reading only, listed files only). `storage-worker.yml` deploys it when `worker/` changes and prints its address; it needs the secret `CLOUDFLARE_API_TOKEN`. The user approved it on 2026-12-31 so that these files stop taking up GitHub Pages' 1 GB. `AIRPORT_FILES` in `index.html` holds its address. If it does not answer, those pages load from Iowa State as before.
- **The rest of the United States** (about 2,700 airports and territories; the user approved it on 2026-12-31) is downloading, about four days. `storage-region.yml` runs up to 24 jobs of five hours, one after another, and each goes on where the last stopped. An airport that fails twice is given up (`failed/` in the bucket says why), and six failures in a row end a job. A year counts as finished two days after it ends, so airports stored up to January 2 end with 2025. `AGAIN` lines in `fast/region.txt` have airports made again: 19 had a guessed time zone, because the NWS does not list them, and now get it from IEM. When it is done: `storage-report.yml`, then `airports/false-rain.json` and `airports/index.json`. With 3,000 airports that list would be about 2.5 MB, so it needs a smaller form first. No nightly updates until the download is done and the flagged airports are reviewed, then only for those that pass, so that bad readings stay out of the rankings (the user, 2027-01-01). Steps: [ROADMAP.md](ROADMAP.md), section 2.
- **New Jersey, Pennsylvania, Delaware and Maryland** (103 airports; the user chose this batch on 2026-12-31) were added to `fast/region.txt` that day. All are stored: 13 passed, 21 had too few neighbors to check fully, 69 have flags, 31 of them serious. `storage-report.yml` prints every `status.json` and looks for false rain in one run.
- **New England and New York** (the user approved the download and checks on 2026-12-31). `fast/region.py`, run by `storage-region.yml`, downloads each airport in the seven states that is not on the site, runs the entry check, and stores the results in the bucket under `stations/ID/`. It keeps special and 20-minute reports in their own file. It resumes where it stopped. Change `fast/region.txt` to start it. Several airports are worked on at once, but they share one lock (`IEM_LOCK`), so IEM still gets one request at a time. With `BULK=1` (set by `region.py`), `refresh.py` gets a new airport's hourly and raw reports in one UTC request (`with_raw`), 20 years at a time. The result is the same, byte for byte, as with separate requests (checked at KGED). Expect about 1.3 seconds of IEM time for each airport-year. Asking for several airports in one request was not faster.
- **Stored airports on the site** (the user chose "Add all 128, with labels" on 2026-12-31). All 128 finished: 23 passed, 18 were partly checked, 87 have flags, 38 of them serious. `airports/index.json` lists them; `fast/airports-index.cjs` makes it from the bucket's `status.json` files. They are not in `stations.txt` or `data/index.json`, so rankings, record lists and nightly steps never see them.
- The station page reads finished years from the compact file and asks Iowa State for the rest. The user asked on 2026-12-31 for no banner and no list on the home page. What the check found is one line in the data confidence pop-up and a closed list on the Data quality page. Daily NOAA values come only from the airport's own record, never from a station in town, so many small airports show no snowfall.
- **A new year.** `storage-year.yml` runs every January 6 (or by hand) and adds the year that just ended to each stored airport (`fast/region.py WORK --year`). It downloads only that year and the days since, and leaves the check's findings alone. At KGED the files were the same, byte for byte, as a full download. Then run `storage-report.yml` and make `airports/index.json` again from its `STATUS` lines, or the pages keep asking Iowa State for that year.
- After a change to `airports/index.json`, raise its `?v=` in `index.html` and `sw.js`, and the hash in `tests/test-airports.cjs`.
- **False rain.** `fast/false-rain.cjs` compares each day's rain, as the pages show it, with the airports within 75 miles. It is strict: only rain far beyond every neighbor goes, so lesser faults remain. `airports/false-rain.json` holds the 22 airports it found (14 in New England and New York); the page hides those days from the hourly record and the daily totals and lists them under Data quality. Mount Washington is left out, because no airport near it is as wet, and so are Atlantic City (two real storms) and Latrobe (small amounts). Many "far too much" findings came from Iowa State's daily summary, which the pages do not use for rain.
- **NOAA's daily values skipped** (`SKIP` in `fast/airports-index.cjs`): at Bangor and Hartford Brainard its highs run a day late into June 1999, as with a morning reading. Hartford's own lows from August 30, 1996 to May 20, 1997 are about 15 degrees too low and still shown.
- **Hourly check.** Tried once on 127 of these airports. It finds lasting faults but also flags fronts and sea breezes, so nothing is hidden on its word. It is not in the repository.
- **Next action:** add 2026 to the stored histories in January. Until then those pages ask Iowa State for 2026 on a first visit. Then work through the 38 serious airports.

## Today's page, day pages and live wind

Built 2026-12-28 at Dan's request.

- **Missing sustained wind.** NWS can send a gust with the sustained wind left blank. `StationWeather.rawWind` reads the wind group and the peak-wind remark from the report text, and IEM's row for the same minute fills what is left. It is used for current conditions, the Now timeline and today's page.
- **Peak gust so far.** Now counted the peak-wind remark, and today's page listed only each report's own gust. At Pease on 2026-12-28 the 5:55 PM report had a gust of 36 kt and a peak of 40. Both pages now read `Data.fetchToday`, one merged list, and the report table shows a peak that beats the report's gust.
- **Today is an ordinary day page**: same links, graphs and tables, filled in from live reports. Only a record already reached is shown (warm high, cold low, wet total), because a cool high or a mild low so far proves nothing. A period that ends before this year still gets a short page.
- **Day pages.** The hourly table and all reports sit in one closed section under the day's numbers. "Did this date set a record?" is at the foot, and only on days whose own numbers are reported there as a broken record, with a link from that statement. Ties do not count. An address with `check=` still opens it.
- Regional extremes sits under Today so far on Now.
- Tests: `tests/test-today-wind.cjs`, all Node tests, and browser checks at phone and desktop size.
- Merged as PR 26 and checked live on 2026-12-29 UTC. The real NWS feed did blank the wind from 5:55 PM on, with the report text intact. Next action: none planned.

## Quiet loading for saved and archived stations

Built 2026-12-28 at the user's request: stations in the archive or already saved in the browser open and refresh without the loading banner, and the page speaks up only when loading fails. A station being loaded for the first time keeps the banner and the older-years note.

- The last four whole-record stations are kept fully prepared in IndexedDB (`kept|ID|qc`, listed in localStorage `sc-kept`; about 65 MB for a 79-year station). They open at once, then newer data are read out of sight when the copy is over 30 minutes old. `StagedLoad.usable` decides whether a copy fits a request. Raise `KEPT_V` in `index.html` if the saved shape changes. A copy made by another build of the site is always replaced after its refresh.
- Other known stations show the page frame, then recent years, then the whole record. Climate, month and Last 30 days update in place when nobody is touching the page. Now and Region hold maps, so they wait until the reader is at the top. Other pages use the new data when next opened.
- A refresh that fails, loses the daily reports or takes over 45 seconds leaves the saved copy up with its time and **Try again**. A slow first load says so after 12 seconds, and slow older years after 24.
- Compare pages still use the banner. Not checked: real phones, and live NWS panels during an update.

## One look on every page (`site.css`, Crisp)

Dan chose Crisp from four looks on 2026-12-28: white pages, Geist, one blue accent, thin rules in place of most boxes. Dan also asked for less white space, above all around closed sections.

- **`site.css` holds the colors, type and spacing for every page and loads last.** Change the look there. The main page and `events/shell.css` no longer carry their own colors. Chart text and accent colors are the constants beside `FONT` in `index.html`; colors that stand for data did not change.
- **`events/tools.css`** brings seven older pages to the shared look (rankings, coast, comfort, seasons, atlas, forecast-history, visitors). They now have the site's bar. New pages need `events/shell.css` and `site.css`, not this file.
- Closed sections stack as a plain list with one rule between them. A section that opens with a figure or a closed block takes no rule or gap of its own.
- After editing `site.css` or `events/tools.css`, raise its `?v=` on every page, in `refresh.py` and in `sw.js`.
- Checked in a browser at phone and desktop size on 21 pages. `tests/test-page-styles.cjs` checks that every page loads the shared styles last.

## Every station on the home page

Built 2026-12-28 at the user's request. The home page shows every recently opened station (up to eight) and every archive station, with current weather, as it opens. The "more stations" fold is gone. Weather is filled in state by state, four requests at a time, so a slow state holds up only its own cards. Next action: none planned.

## One set of quality rules

Built 2026-12-28. The hourly grid and quality rules are in `quality.js` only, used by the station pages and the nightly build. The two copies had drifted: the nightly one lacked the lone wind spike and dead gauge rules, so Events, Hourly climate, Comfort and Coast now leave out 81 false winds at 12 stations and Pease's 1999 hourly rain. Station pages are unchanged. Differences, evidence and how to change a rule are in [quality.md](quality.md). Next action: after the merge, check that Pease's 2010-05-04 wind is gone from the live Events files.

## Station check-up

Built 2026-12-28, roadmap item 2. `checkup/` compares each archived station's highs and lows with up to eight airports every night and reports a lasting drift or a sudden fault. The user chose to flag drift and leave readings alone. It has a page (`checkup/`), a nightly step and a short caution on station day, month and year pages and on Unusual right now. `checkup/notes.js` lets any page show the same caution. Portsmouth is flagged since June 2024, and so are Manchester, Phoenix, Portland, Concord and Denver. Rules, evidence and next action are in [checkup/README.md](checkup/README.md). Since 2027-01-01 Manchester's caution also names the station's move of August 4, 2022, its cause; readings are unchanged (evidence in checkup/README.md). The page also lists every station's known moves (`MOVES` in `checkup/notes.js`, typed by hand from NOAA's station history).

## Entry check for new stations

Built 2026-12-29 (the user approved the roadmap's suggested next steps). `node tools/entry-check.cjs WORK ID` runs the check-up over a station's whole history before it joins and writes `checkup/entries/ID.md`. A test requires that page for every station after the first 19. Method and evidence: [checkup/README.md](checkup/README.md).

- Worcester has joined (next section). Bangor needs the airport's summary in place of NOAA for March 1995 to June 1999. Mount Washington needs its own wind and visibility limits in `quality.js`, or 564 real hours above 100 mph are hidden.
- It also found false temperatures on the site. Dover's (January 2012), Lebanon's (2011 and 2026) and Sanford's (August 2 to September 13, 1999) are blanked: `FALSE` in `quality.js` for the hours, and `false-days.cjs` for the day's high and low in the published files and official series. Sanford is a real cold spot on clear, calm nights, so never blank its cold nights without hourly evidence. Evidence in [quality.md](quality.md). Next action: add Worcester, then the fixes Bangor and Mount Washington need.

## Worcester (KORH)

Added 2026-12-29 at the user's request, the first station to join through the entry check. The whole record is kept, from 1949.

- **False hourly readings.** The entry check found nothing to settle, but it reads daily temperatures and rain only. The events page led with a 147 mph gust. A look through the hourly extremes found more, now blanked in `quality.js`, with the evidence in [quality.md](quality.md#readings-found-false). `FALSE` can now also test by hour of day (`hours`) or by distance from the hours around (`jump`). Do the same look for Bangor and Mount Washington, or add it to the entry check.
- **Ranks and records** use the NWS area series `ORHthr`, from 1892. The NWS daily report gives 1892 as its start, and its four records for December 28 match the series.
- **Decades compared.** The airport's own readings begin 1948-06-01. Before that the series is the city station (USC00199928), 400 feet lower, and those years are left out. On the 5,104 days both reported, highs at the airport were 2.6 colder and lows 0.7 warmer.
- **Regional tools.** Worcester is also in storm replays, Coast vs. inland, event search and analogs. Forecast accuracy and the midday preview still cover only the first 13 airports.
- **For the next station:** `stations.txt`; `climate-check.js`; `RECORD-PERIODS.md`; `tools/station-changes.py`, then run it; `tools/city-names.py`; `tools/checkup-neighbors.cjs`; and the New England lists in `index.html` (`REPLAY_SITES`), `stories/app.js`, `coast/app.js`, `events/search.js` and `events/analogs.js`. Raise the `?v=` numbers and the version in `sw.js`.
- Next action: after the merge, check that the build lists KORH and that its pages open on the live site.

## Snow on the ground at every station

Built 2026-12-31 at the user's request: snow depth as a full variable on every station page, worldwide where anyone measures it. Rules, sources and results: [depth/README.md](depth/README.md).

- `snow-depth.js` loads and checks depths. `depth/plan-*.json` names the observer for each winter at 4,858 stations, chosen by `tools/snow-depth-sources.py`. The page reads the depths from NOAA, so nothing international is stored in the repository.
- Shown as a day value, the deepest of a month or year, a climate section with a chart, daily and monthly records, a top ten (one day per winter) and event search. Hidden where it has never reached 1 in.
- Automated airports sent false zeros from 2012 to 2020. Those winters are now refused (about 25 stations).
- July to June charts marked today and the snowy period by calendar position. `seasonize` now moves them, on the snowfall charts too.
- Added 2027-01-01 at the user's request: depth on A day or event and the regional climate averages (`region-depth.js`, `depth/winters.json`), and a section on city pages (`ground` in `city/nightly.cjs`).
- **Open:** the country map and ranking do not use depth. Today's depth in a METAR (`4/` group) is not read. Run the tool again each summer.

## Snowfall for every airport

Built 2026-12-31 at the user's request: observers for every U.S. airport's missing snowfall, chosen and checked by rule, with no choices left to the user. Rules, evidence and results: [snow/README.md](snow/README.md), "How observers are chosen".

- `snow.yml` makes the files each day and stores them under `snow/` in the bucket (about 45 MB). `worker/` serves them, so a change there must be deployed before the pages can read them. If they cannot be read, station pages show the airport's own snowfall only.
- Region uses them too (2027-01-02, approved by the user, who asked why December 29, 1959 had no snowfall there): `regionDays`, `regionAverages` and `record` in `snow/snow.js`, fed by `snow/winters/` in the bucket. Why and how: "On Region" in snow/README.md. Check after the merge: `snow.yml` has written `winters/`, and Region shows snowfall for 1959-12-29 at KPSM.
- Station pages now use the observers' days everywhere snowfall appears, also at the six airports picked by hand. Before, records and climate pages left them out.
- **Decided** (the user, 2027-01-01): the 218 airports without a good observer in recent winters keep those winters blank. No farther observers and no estimates.
- Canada was added on 2027-01-01. See the next section.

## Canadian rain and snow

Built 2027-01-01 at the user's request: hourly precipitation, daily records and snowfall for the Canadian airports, which IEM does not have. Rules and evidence: [canada/README.md](canada/README.md).

- `canada/build.py` reads Environment Canada and NOAA each day (`canada.yml`) and stores one file an airport under `canada/` in the bucket. `canada.js` puts it on the station page. It replaces IEM's false zeros.
- Each month's hours come from the nearest automatic gauge within 25 km that worked. A gauge away from the airport is named on the page and beside today's total. False hours are screened out against the official daily totals.
- Missing snowfall is filled by `snow/` with the U.S. rules. Airports with no good observer keep those winters blank.
- The first run reads every gauge's history and takes over an hour. Until it has finished, and whenever the files cannot be read, hourly precipitation is blank and a warning says why.
- Tests: `tests/test-canada.cjs`, `tests/test_canada_build.py`, `tests/test-worker.cjs`.
- Ranks and record labels use the whole daily record in the file (2027-01-01, at the user's request), through `HistoryRanks.prepare`.
- **Open:** The stored hourly reports for Canada are not downloaded.
- **Next action:** after the merge, check the storage-worker, canada and snow jobs, then the live pages. Run `canada/stations.py` again each summer.

## Snow for Portsmouth and five more airports

Extended 2026-12-29 to Rochester, Sanford, Plymouth, Beverly and Lebanon ("Snow for five more stations" on the roadmap, approved by the user). Same rules, plus a station picker, an average for each observer, ranks only with ten or more full winters, and winters left out when a third or more could be missing. Which observers, why, and what was rejected: [snow/README.md](snow/README.md). Next: after the merge, check that `data/nightly.json` lists `snow` with `ok: true` and that all six pages load.


Built 2026-12-28. Pease measured snowfall only through 1970, so `snow/` adds Portsmouth's winters from 1954 to now, each from one named observer: Pease, a Portsmouth volunteer, Greenland, and North Hampton for 2014–15. It has a page (`snow/`), a nightly step and lines on Pease's history, month, day and climate pages. Rules, evidence and next action are in [snow/README.md](snow/README.md).

## Shared store of daily records and separate nightly steps

Built 2026-12-28, ahead of the station check-up, snow for Portsmouth and the whole country, because all three need it. The user asked for tooling shared by several features to be built early. [nightly/README.md](nightly/README.md) is the guide for adding a feature.

- **`nightly/records.cjs`** keeps full official daily histories (ACIS) for any U.S. station in the build cache. One full download, then the last 60 days each night, and the whole history again every four to six weeks. The last good copy stays when the source is down or a reply is empty or cut short. The store is not published.
- **`nightly/run.cjs`** runs `nightly.cjs` in every feature folder in its own process. A failing step keeps its last good files. Results are in `data/nightly.json`. `refresh.py` publishes the page files of those folders without a line in `APP_FILES`.
- **First user.** `record-index.cjs` now reads its 31 official series from the store instead of downloading them whole every night.
- **Evidence.** With the same published station files, the old and new `record-index.cjs` wrote the same 117 files for all 19 stations, apart from build times and the order of stations in `headlines.json`. For all 30 stored series, a copy with its last 30 days cut off and 29 more altered, then updated, matched a full download exactly. 110 stations took 70 seconds and 8.1 MB at first, then 7 seconds.
- A trial step for Portsmouth snow ran end to end locally and is not included.
- Tests: `tests/test-daily-records.cjs`, `tests/test-nightly-steps.cjs`, `tests/test_feature_files.py`, and all existing test files.
- Next action: after the merge, check that the build log says "Daily records: 30 up to date", that `data/nightly.json` exists, and that the second build asks for no whole histories except Plymouth's, which ACIS does not have.

## The whole country, each night

Built 2026-12-28, roadmap item 6. `country/` ranks about 390 U.S. cities against their official records each night, on a map and in a list, as the map view of Unusual right now. It is the first feature with its own nightly step. Choices, evidence and next steps are in [country/NOTES.md](country/NOTES.md). Checked live the same day: the first build ranked 388 cities in 454 seconds, and the page works at phone and desktop size. The home page and search box link to it.

**National weekly digest**, built the same day and checked live. The step also writes `data/country/weeks.json`: what leads each finished week across the cities, and every record. Since 2026-12-29 it is joined with the archived stations in one list (see Unusual right now below). `refresh.py` runs `digest/feed.cjs` after the nightly steps to do the same for `data/digest.xml`.

**City pages**, built 2026-12-29. `city/` has a page for each of 415 cities: ranks, the past twelve months, normals and records, with doubtful records marked. Choices and evidence are in [city/NOTES.md](city/NOTES.md). Checked live the same day. The home page search box finds them by name since then, below the first station (`city/search.js`).

## Decades compared (`then/`, called Then and now until 2026-12-28): ten-year averages at each station

Merged as a621f58 on 2026-12-28 with the high and low fix below, and checked live the same day: all 19 stations, and Pease at phone size. Portland's chart and table were blank, because one stretch had enough years for NOAA's adjustment but too few for an average. `adjusted` in `then/engine.js` now gives nothing for such a stretch.

- **Page** `then/`, linked from the Climate column on the home page (moved up from the archive list at the user's request, 2026-12-28), the station menu under Records, the search box and the Long record page. Pick a station, a ten-year stretch and a measure. It gives the answer in a sentence, a chart with every year and each ten-year average, the change by month, a table of every stretch, and what changed at the station. Every choice is kept in the address: `then/?station=KPSM&show=cold0&then=1977`.
- **Which years count.** A year needs 350 days with both a high and a low, and a stretch needs 8 such years. Stretches count back from the last complete year, or the current one from about December 17. Snow is counted by winter. Hot, warm and cold thresholds are picked to suit each climate.
- **Moves.** Years before readings came from the present site are left out: ten stations have one, found by matching the published record day by day with NOAA's record for each site. Melbourne's lows before 2000-07-01 are the Weather Service office's, 1.5 miles away. Manchester before 1998 has long gaps and ran 1 to 2 degrees warm against Concord, so it is left out too.
- **Later shifts.** `then/stations.json` holds NOAA's own adjustment (GHCN-Monthly version 4, adjusted minus measured) by year for 16 stations. The page shows both figures and says so when they are a degree or more apart: Phoenix 6.6 measured and 3.7 adjusted, Boise 4.0 and 1.6. Pease has no adjusted record after 1970, so the average of Boston, Concord and Portland stands beside it (2.9 for all). Sanford and Plymouth have nothing to compare with, and the page says so.
- **Yearly task.** Run `python3 tools/station-changes.py` each January and commit `then/stations.json`. It downloads about 90 MB from NOAA. Until then the last adjustment on file is carried forward.
- **Pease**, 1957–1966 to 2017–2026 on the corrected files: 47.5 to 50.4, days at 0 or below 4.9 to 1.8, days that stay at or below freezing 43 to 29, nights at 70 or above 2.7 to 10.0, freeze-free season 175 to 193 days. Highs of 90 rose from 6.2 to 10.7, which is not clear of year-to-year swings.
- **Evidence.** A separate recount from ACIS daily values for Concord, Portland and Greenville matched the page for both stretches in temperature, day counts, freeze-free season and precipitation. Snow was not recounted. Adjusted changes match NOAA's monthly files read directly, to within 0.5 where some months are missing there. With no data folder beside it, as in a preview, the page reads the published files.
- Limits: NOAA adjusts average temperature only, so highs, lows, day counts, rain and snow are as measured. A stretch only ten years from the last one says how large a part chance plays.
- Tests: `tests/test-then.cjs`, `tests/test_station_changes.py`, and every control in a browser at phone size plus eight cases at phone and desktop size, in °C, with short records and for a station outside the archive.
- Next action: after the Portland fix is merged, check `then/?station=KPWM` on the live site.

## Highs and lows from the raw reports

First item of the "Station Climate next steps" roadmap. The user chose the order on 2026-12-28: the report's own 6-hour highs and lows first, then NOAA's daily value where a report is missing. Local results below. Not merged or checked live yet.

- **What was wrong.** IEM's daily summaries went by hourly temperatures and passed over the 6-hour (`10222 20150`) and 24-hour (`402220083`) groups in the same METARs. Across 19 stations 28% of published highs and lows were a degree or more off the reports, 5,800 of them by 3 or more. Rochester read 64 on 2001-12-06 where the reports had 72, its warmest December day.
- **`report_extremes.py`.** `extract` reads the groups from raw METARs and `update` keeps them in `cache/reports/ID.csv.gz` (about 1 MB a station, not published). The first build downloads them back to July 1996, about 30 seconds a station. Later builds ask for the last 10 days only. `daily` works out each day, midnight to midnight standard time. `merge` puts the result into `daily.csv`.
- **How a day is settled.** The 24-hour group is used if it agrees with the readings and the 6-hour groups. Otherwise the 6-hour groups are, if they cover the day. One that runs across midnight counts for the side whose readings reach it. If neither can be shown, NOAA's value is used, unless the readings rule it out or NOAA took it from hourly readings (flag H). Then the screened IEM value stands. Before the first group nothing changes.
- **The last nine minutes.** The 24-hour group goes out near 11:51 PM. On an evening still cooling, NOAA's low can be 1 to 3 degrees lower, and it is used then.
- **Set aside.** Groups before July 1996 (IEM's converted older reports hold other numbers there), a pair repeated three times in a row (Plymouth, 2011), a lone 1- or 2- group (peak wind), a value 8 or more beyond the readings when no hour is missing, or 15 when some are, and one that equals a garbled reading.
- **Evidence.** Worked out from the reports alone, against NOAA's daily values at 17 stations: highs 99.6% identical of 172,127, lows 97.6% of 171,509, with 99.9% and 99.7% within a degree. The published values matched the reports on 71% and 72%. In the large differences opened, NOAA was often the wrong one: 91.9 at Manchester on 2010-01-06, 46 for a low at Portland on 2020-05-29 when no group went below 64. A few go the other way, such as Boise on 2004-11-06 (65 from a lone spike, NOAA 50).
- **On the site.** `data/ID/extrema24.json`, which only Pease had, is now written for every station and comes first on station pages. `daily.csv` feeds the ranks at the 8 stations without a longer official series and Melbourne's highs, plus seasons and event search. Ranks at the other 10 keep the official NWS series. `daily-corrected.csv` has a new `source` column.
- **New records.** Lebanon's highest since 1948 is now 100 on 2025-06-24, which NOAA also has. Most all-time records stand.
- Limits: Sanford has no groups in several years, and NOAA's days there end at 11 PM.
- Tests: `tests/test_report_extremes.py`, the nightly station step and `record-index.cjs` on all 19 stations, and day and month pages in a browser.
- Next action: after the merge, check that the first build finishes (about 10 minutes longer than usual) and that Rochester's 2001-12-06 reads 72 on the live site.

## Reading fixes: Sanford's rain, Alaska's pressures, Midway's record

Built 2026-12-28, the next step in Trust the numbers. Evidence: [quality.md](quality.md#readings-found-false) and [RECORD-PERIODS.md](RECORD-PERIODS.md#midway-and-concord-settled-december-28-2026).

- Sanford's false hourly rain and false dry spells are blank, in the hourly rules and in the daily totals (`rain-screen.cjs`). Six Alaska stations' false sea-level pressures are blank on station pages and hidden on the leaderboards.
- Midway's record joins the airport and the 3SW observer as `MDW3SW`. The nightly build stores both ACIS histories. Concord needed no change.
- Checked with old and new rules on all 19 stations, 1991 to 2026: only hourly rain at Sanford, Portland and Manchester changes, and every change is a value turned blank. `record-index.cjs` was run on the published files; Sanford's was the only daily file that changed. Tests: `tests/test-false-readings.cjs`, `tests/test-climate-periods.cjs`.
- Open: Sanford's low readings in other months, and Concord's 6.3 in on 2000-12-30.

## Daily highs and lows that a day's own readings rule out

Found while checking numbers for Decades compared. Merged as a621f58. On the live site Pease's low for 2019-01-27 is 16.5, Manchester's for 2022-08-01 is 71 and Lebanon's high for 1996-08-31 is 84.2, in the daily files and in the ranks on the day pages.

- **What was wrong.** The station page already refused a low warmer than the coldest reading of a covered day. The published daily files did not, so Rankings, Unusual right now, the digest and Climate check used values the page rejected. Pease's low for 2019-01-27 was 37.6 with 16.5 at 6:56 AM, one of 38 such days there from January to March 2019. Manchester ranked July lows of 0 and 1 from 1973, a low of 28 on 2022-08-01 (82°F stored as 28°C) and a high of 7 on 2026-10-06. Lebanon's hottest day on record, 100.4 on 1996-08-31, was one garbled report between 82 and 84.
- **`screen_daily` in `refresh.py`** (rule 4, so every station is checked again on the next build). A low gives way when two readings in a row are at least 2 degrees colder, and a high when two are warmer. The hour after midnight is left out because in summer it belongs to the day before. From 1996, `believable` drops garbled METARs first: a jump of 20 or more that comes back within 6 hours, a lone reading 15 or more above both neighbors, and a temperature below its dew point. A chill that came with weather stays.
- **Evidence.** Seven stations have an official record to score against: Concord, Boston, Portland, Burlington, Albany, Boise and Denver. All 194 changes there move toward it. Earlier drafts failed at Phoenix (a real storm on 2008-08-28), Boise (1930 readings on two scales) and Denver (single cold hours on dry nights), and each is now a test. Where the site's value differs from NOAA's after the change, two readings in a row rule NOAA's out.
- **`temperature-screen.cjs`**, run by `record-index.cjs` beside the rain check, blanks a high or low 20 or more beyond every official station within 130 km on the day before, that day and the day after. It covers years with no hourly reports: 38 values at Manchester, 37 at Beverly, 16 at Sanford (a failing thermometer in August and September 1999) and 4 at Lebanon.
- **NOAA lows flagged H** are picked from the hourly readings of a UTC day, so a cold evening lands on the next date. `record-index.cjs` uses the airport's own summary on those days. This affects 135 lows at Rochester, 69 of them since November 2025.
- **U.S. climate rankings and Temperature atlas.** Rebuilt on 2026-12-28 with `rank.py` in climate-data and `tools/atlas_frequency.py`, from Pease's published `daily.csv.gz`. Pease is the only station there that uses this site's file; the other 28,438 use NOAA's daily values and came out identical. Pease had 127 days with lows below 32 in 2019 (121 before), and 12.2 highs of 90 or above a year for 2016–2025 (10.2 before). `rankings/index.html` pins the climate-data commit, so later corrections to Pease need both scripts run again and the pin moved. NOAA's own Pease series is not used: it covers 2025 only and is picked from hourly readings. `atlas/pease.json` and `atlas/YYYY-YYYY.json` are older files no page reads and were not rebuilt.
- Tests: `tests/test_screen_daily.py`, `tests/test-temperature-screen.cjs`, and a replay of the nightly step on all 19 stations.

## Unusual right now (`digest/`, called What stands out until 2026-12-28): the archive ranked each night, and a weekly digest

Merged as 11c9a6c on 2026-12-28 and checked live: the nightly files, the feed, Sanford's and Pease's corrected rain, and the page and home page at phone and desktop size.

- **Page** `digest/`, linked from the Now column on the home page (moved up from the archive list at the user's request, 2026-12-28) and the search box. Rebuilt 2026-12-29 at the user's request, because it was far too long: about half the height on a phone.
  - **One list.** U.S. cities and archived stations are ranked together, each place once. A place that is both (Miami, Boston) shows the city's record and opens the station's pages. `pages` in the country files says which are the same. Archived stations with no city record (Portsmouth, Sanford, Lebanon, Plymouth, Beverly, Midway) join with their own. `whole()` in `digest.js` does this for the weeks, `places()` in `digest/app.js` for the ranking.
  - **Ranking cards**: above normal on the left, below on the right, six a side and then more on request. A rank shows only in the top five, as 2/125 with no words.
  - **Week cards** in warm and cold pairs (time of year, run, day, highest and lowest temperature), then wettest week and day, and snowiest week and day when snow fell. No driest card: many places get nothing in a week (the user's choice). The week menu always has its own line.
  - **Records** filter by time (all-time, monthly, daily), type (warm, cold, snow, precip), region and state. Most extreme first: all-time, then monthly, then daily, longest record first.
  - "My stations" limits everything to saved stations and their own records. Choices are kept in the address.
- **Jump links** at the top of `digest/` lead to the week and the records (`#week`, `#records`). The older `#cities`, `#runs` and `#city-records` still land in the right place.
- **Nightly files** `data/digest.json` and `data/digest.xml` (RSS, one entry a week), written by `record-index.cjs` with `digest.js`. Weeks are worked out from the full record each time, so nothing has to be stored between builds. A Sunday-to-Saturday week is written up from the Monday after it. In early January the year ranked is still the one that just ended.
- When `digest.json` is missing, as in previews, the page works the same result out from the 19 station files. It took about 3 seconds.
- Ranks use `history-ranks.js` and `unusual.js`, as the home page does. All 16 temperature ranks the two share matched.
- **Bad rain totals.** Pease, Plymouth, Rochester, Sanford and Beverly have no official daily rain, so theirs is summed from hourly reports. `rain-screen.cjs` compares it with official stations within 130 km. It blanks a month that is over 2.5 times the wettest of them and 3 in or more above it, and a day of 4 in or more when none of them had a quarter of it. It removes 33.02 in at Pease on 2008-08-13, 444 in at Sanford in 2002 and 25.45 in there on 2017-04-01, 9.4 in at Rochester in January 2008, and 14 and 15 in at Beverly in 1979 and 1980. Days are blanked, never replaced, in both the ranks and the daily files other pages read. The comparison must use official totals: IEM's own 1960s totals for Boston, Concord and Portland hold about a third of the rain.
- Melbourne's 11.51 in on 2026-11-02 was checked against its hourly reports (about 11.7 in over the same period) and is kept.
- Sanford's hourly rain is now corrected too (Reading fixes). ACIS could not be reached from the development session, so the nightly step was replayed with the official series taken from the published station files.
- Tests: `tests/test-digest.cjs`; browser checks at phone and desktop size, in °C, with saved stations, and with the nightly file missing.

## Station plots on every home page card

The user asked for the station plots back on all home page cards. My stations, Recently opened and Around the archive use one card: city, station plot, ID, report time and the finding. Plots for the folded stations load when the list is opened. The plain list rows are gone. "VRB" for a variable wind now sits above the temperature instead of over it, on every station plot. Tests: `tests/test-home.cjs`, `tests/test-station-model.mjs`, and browser checks at phone and desktop size with new, saved and offline visitors.

## One Events page

Fifth item built from the roadmap. The user approved the merge on 2026-12-27.

- **Overview** (`#/STATION/years/events`): a question box, famous storms (New England stations) and the worst storm of each type at the station. Famous storms show this station's own reading, or the strongest archived airport reading when the station has no reports for those days. Names open the replay and dates open the region page.
- **Four tabs** on every event page: Overview, Storms here, Find days, Similar days. `find` is a new route for the old threshold finder, which was at `events`. All other addresses are unchanged.
- **Standalone tools** (`events/`, `events/library.html`, `events/analogs.html`, `stories/`, `storm1993/`) keep their addresses and features. `events/shell.js` and `events/shell.css` give them the site's bar and tabs, and `site.css` the type and colors. `refresh.py` adds the same bar to the 1993 replay when it builds the site. Plain names replace "Event discovery" and "Historical analog finder".
- **`events/data.js`** lets previews and copies without a data folder read the published files. It does nothing on the live site.
- **Questions** about whole months, seasons and years ("coldest winter", "driest summer") are answered as such. Before, they ranked single days. A season cut off by either end of the record is not ranked.
- **Lone wind spikes.** `qcGrid` sets aside an hourly wind of 35 mph or more when the hours around it are calm, no gust was reported and no thunder was near. At Pease it removes 75 kt on 2010-05-04 (next hour 8 kt), which led the storm list, and 57 kt on 2003-04-03 (between 6 and 7).
- **Similar stretches** leaves out a measure with too few reports and names it. The December 2008 ice storm used to stop with an error.
- Find days presets follow the units setting.
- Storms here hides fog, warm nights and wind chill until they are ticked. Links to those storms still open.
- **Boston's 85 kt gust, 2013-02-09 00:54: false, now set aside.** One-minute data show 33 kt, 85, then 39 at 05:45 to 05:47 UTC. NOAA's final peak that day is 60 kt, entered by hand, and the storm's peak was 66 kt the evening before.
- Tests: `tests/test-events-page.cjs`, plus phone and desktop browser checks of all ten pages for Pease, and Overview for Boston and Phoenix.
- Merged as b5cc3d7. The home page, all four Events tabs, the replays, the 1993 page and both searches were checked on the live site: no errors, no sideways scrolling.

## Short month pages and small fixes

Fourth item built from the roadmap. The user approved the merge on 2026-12-27.

- **Month pages.** Temperature, precipitation and the year-by-year table (newest first) stay open. The other ten sections are closed, and each states its main number in its heading. All 22 charts and the section links are kept. July at Pease on a phone went from 12,887 to about 3,270 pixels and from 1,429 to about 600 words. Record tiles link to their dates.
- **Wind chill line.** The old month pages read the 40°F column and called it 0°F (28.6 days in a Boston January). The line now names the most extreme level reached on at least one day in a typical month.
- **Dead gauge years.** `qcGrid` sets aside a year whose gauge totals under 0.1 in over at least 2,000 hours while rain was reported on 30 or more days. At Pease that removes 1999, which read 0.00 on 358 days. The 1996–2026 average rises from 38.31 to 40.66 in a year. Boston and Phoenix did not change. Data quality lists the year.
- **Data confidence.** Each measure is rated separately, for example "High, precipitation low". The first measure of the page leads.
- **Phones.** The wind rose key sits above the chart. Month labels in the year overview are single letters. Both use a `narrow` hook that a chart builder can return.
- **Calendar.** The hour-by-hour year is now a month by day grid for the chosen variable, in the same colors as the whole-record grid. The hourly version is gone.
- **City names in Rankings and the Atlas.** `noaa-names.js`, with a town list built by `tools/noaa-names.py`. The airport or distance from town moves to the small line. Search still finds NOAA's name, and the CSV has both.
- Tests: `tests/test-month-page.cjs`, and browser checks for Pease, Boston, Miami and Phoenix, °C, Rankings, the Atlas and the calendar.
- Merged as 937d006. July, Calendar, Rankings and the Atlas were checked on the live site on 2026-12-27: no errors, no sideways scrolling.

## Home page that opens with news

Third item built from the roadmap. The user approved the merge on 2026-12-27, with the larger temperature beside the lead's station plot taken out.

- **Lead.** The first saved station, else the last opened one with a prepared record, else Portsmouth. Saving from the card makes that station the lead.
- **Findings.** `news()` in `unusual.js` looks at the last 30 days, the year so far (after 90 days) and record days in the last two weeks, and sorts them by score. The last 30 days wins over a record day unless that day is recent or an all-time record. Averages use 1991–2020 where the record holds at least 20 of those years, else the whole record.
- **Nightly file.** `record-index.cjs` writes `data/headlines.json` (about 11 KB for 18 stations). Until it exists, or if a station is missing, home works out the lead from `rank-days.json.gz`. Rochester has too little data for any finding.
- **Layout.** News, search, four doors, pinned views, saved stations, recent stations, archive. Each station appears once. All ten tool links are kept under the doors. Station plots stay on the lead and saved stations; other rows show the temperature.
- **Size.** 184 words against 468, and about 1,600 pixels on a phone against 2,900.
- Tests: `tests/test-home.cjs`, one real run of the build step on two stations with outside sources off, and browser checks for a new visitor, saved stations, desktop, no nightly file and no connection.
- Merged as fed5dfd. The live page was checked on 2026-12-27 as a new visitor and with saved stations: findings in the archive rows, one station plot, no errors.

## Leaderboards on phones

Requested by the user on Dec 27.

- The national board and Regional extremes share `board()` in `regional-extremes.js`. It writes one table, which `.lb` styles turn into a card per station at 700 px and below, with the place name first and the station ID after it.
- Area now lists states. A state's readings are still checked against neighbors in every state (`only` in `rank` and `screen`), so an outlier hidden nationally stays hidden there.
- The address keeps area, window and category, for example `#/national?area=state-NH&hours=24&show=wind`. Back from a station returns to the same view.
- The status line holds the station count and time. Report ages, SYNOP share and hidden readings moved to Coverage and methods. Measures without readings take one line. Report times keep date and zone.
- `sw.js` listed old versions of four scripts, so the offline copy missed them. `tests/test-offline-files.cjs` now compares it with the page.
- Tests: `tests/test-leaderboard-view.cjs` and browser checks at 390, 820 and 1280 px with made-up reports, then with live IEM reports: 2,564 US stations, 12 in New Hampshire, 35 of 37 near Pease.
- IEM refuses a full download for a moment after a burst of requests. The board retries once, keeps one download for three minutes across visits, and keeps a fuller saved result when a refresh fails.
- The panel release (bb04f82, [build](https://github.com/dsmichaud/climate/actions/runs/52118981159)) was checked live: 2024 reads Warmest year on record at Pease.
- Merged as 2d3c6fd.
- That rewrite dropped the table helper the SYNOP report popup used, so from 075ca32 every WMO station on the board said "Recent SYNOP reports unavailable" even with a healthy feed. Fixed on 2026-12-28: `synopReports()` in `national-extremes.js` builds the popup and is covered by `tests/test-leaderboard-view.cjs`. A failed download and a station without reports now have their own messages.
- WMO stations with hourly history now open as ordinary station pages; see the next section. The popup remains for the few without one.

## Station pages for WMO stations

Dan asked on 2026-12-28 for WMO stations from the worldwide leaderboard to look like any hourly station, so they use the same pages rather than a new one.

- **Data.** `wmo-history.js` rewrites NOAA's reports in the layout of an IEM download. The Integrated Surface Database (ISD) comes first; it ends on 2025-08-24. GHCNh follows where it has a current file, then the last day of the SYNOP feed. Highs, lows, precipitation and snow come from GHCN-Daily first. The browser asks NCEI directly; its services allow that.
- **Coverage.** `wmo/stations.json` lists 4,341 of the feed's 4,434 stations; 1,866 have current GHCNh files. The rest have no hourly reports between August 2025 and the past day, and the page says so. Rebuild the list with `tools/wmo-stations.py`, then raise its `?v=` in `wmo-history.js` and `VERSION` in `sw.js`.
- **3- and 6-hourly reports.** `grid.sparse` lets a day count when each quarter of it has a report. Highs and lows without a GHCN-Daily value are the extremes of those reports and can miss the true ones. Hour records need 10 earlier years. Coverage is measured against the station's usual schedule. Work windows are not offered.
- **Precipitation.** Only one-hour amounts enter the hourly record. Longer SYNOP totals are not used, so a station without GHCN-Daily values shows no precipitation.
- **Too few reports.** Stations with fewer than a year of usable days (Punalur, 43354, sends two reports a day) show their latest reports and the reason.
- `wmo/parquet.js` is hyparquet 1.35.3 (MIT), used because GHCNh's text files are about 20 times larger.
- **Saved reports.** For stations without a current GHCNh file, `synop/save.py` in climate-data adds the reports from the feed to its `synop-saved-v1` branch every 8 hours, from December 2026. `reports()` reads one file a month for the station's WMO block. They are not part of this site's published files. August 2025 to December 2026 stays missing, and `gap()` keeps naming it. If a station leaves or joins GHCNh, update `synop/gap-stations.txt` there too.
- Tests: `tests/test-wmo-history.cjs`, plus a browser pass over 40 pages at each of three stations.

## How unusual is this?, one station line, one phone menu

Requested by the user on Dec 27. Merged as bb04f82.

- **Panel.** `unusual.js` leads day, month, year, season and Last 30 days pages, sits after Today so far on Now, and gives storms their last and next equal. It names the rarest thing about the period, then the old record, how often, the last and next time, and the longest wait with missing years counted. Each date links to its page. Ordinary periods get one line. Days are judged against dates within a week in every year, periods against the same dates in other years. Counts only, no return periods.
- **Station name.** The bar at the top names the station once. Page headings and introductions no longer repeat it. A test checks the headings. PNG exports and browser titles still carry the station.
- **Menu.** Below 1,100 px the bar is one line: name, years and date. Tapping the name opens change station, data years, Save, Pin view, confidence and Cite. The section buttons that repeated the bottom bar are hidden there. Wide screens keep them. Links from the top of Now and Region moved to the foot of the page and to More.
- **Two data faults found on the way**, both already in the published ranks. Pease was mostly observed by day in 1948–1950, so its lows ran 3 to 6°F above Boston's where they normally run 5°F below, and 1949 and 1948 ranked as its warmest years. IEM also gives 0.0 precipitation for years without a gauge (Pease 1948–1952 and 1970–2007, Manchester 1948–1997, Beverly 1975–1998, and others). `screen_daily` now blanks both (`DAILY_RULE` 3), and the page applies the part-day rule to loaded years.
- Evidence, 19 airports: at Pease 926 lows go from 1948–1951 and 15 since 1980. Its warmest years become 2024 and 2026. At other airports modern removals are a few days per decade, except Sanford with 10 to 20.
- The first build from main rechecks every daily file. Until then the branch preview reads the old files, so ranks that reach back to 1948 are still wrong there. After it, check that `#/KPSM/1996-2026/h/2024` reads Warmest year on record.
- Not included: the separate storm replay pages and the regional day pages.
- Tests: all Node and Python test files, and browser checks of 25 page and size combinations using locally screened data.

## Missing values decoded as 0°C

Reported by the user on Dec 27: PSM's low on June 20, 1952 read 32°F.

- Cause: NOAA's original (ISD 999999-94735) has a dew point of 0.0°C and no temperature. IEM fills the missing one with 0°C, so it reads 32/32. All 50 cases at Pease have a missing temperature in NOAA's file; 48 fall from September 1951 to June 1952, when the file has no temperatures. The reverse, a missing dew point read as 32, is more common (Pease 1948–1951, KSFM 1992, KMLB 1970s–1990s, KCON 1984).
- Rule in `filled-reports.js`, shared by the page and `clean-reports.cjs`. A value goes only when nearby reports contradict it. Against NOAA originals for 49 station-years at ten airports: temperatures 51 of 51 found and 0 of 236 real ones removed, dew points 961 of 1,139 found and 7 of 5,810 real ones removed.
- The page checks the loaded hourly record, so years already saved in a browser are covered. Removals are listed under Data quality, and the day page explains a blank beside the raw reports.
- `refresh.py` cleans stored years once (`reportsChecked` in station.json), logs originals in `data/ID/hourly-corrected.csv`, and drops daily values of 32 that rested on them. The first build from main rechecks every stored year and daily file.
- Tests: `tests/test-filled-reports.cjs`, `tests/test_screen_daily.py`. The raw-report note was checked with a simulated IEM response because IEM is blocked in the development environment.
- Open: dew points still missed sit close to a neighboring value, between a drier and a moister one, or more than a day from any other. NOAA's file could supply real dew points for 1951–1952 if wanted.

## Shorter Climate page, city names, daily yearly plot

Requested by the user on Dec 27, with approval to merge to main.

- **Climate page.** The summary, temperature, precipitation with snow, and wind stay open. The other 15 sections close under **More detail**, with **Open all**, and opened ones are remembered. Each section now has its season cards, at most a short paragraph of facts not shown elsewhere, one-line captions and its table. Station details and methods text moved to closed entries in Data and methods. No chart or table was removed. Month climate pages keep their longer text.
- Evidence, KPSM 1991–2026 with every section open: paragraphs 3,324 to 381 words, captions 1,103 to 460. As first shown on a 390 px phone: 38,531 px on the old live site to about 8,960. All 33 charts draw.
- **City names.** `city-names.js` maps station identifiers to a city, built by `tools/city-names.py` from airportsdata and GeoNames, with cases decided by hand in `tools/city-overrides.json`. All 7,210 listed stations were processed. A town in the station's own listing wins, then the airport's city. Cities with several airports keep a short qualifier (Chicago O'Hare, Chicago Midway). Remote sites with no town keep their place name. Some smaller cities have two stations with the same name, told apart by identifier.
- The full name stays in Data and methods, the text export and the header tooltip, and search still finds it ("pease"). Run the tool again after adding a line to `stations.txt`. Rankings and Atlas list NOAA climate stations under NOAA's names and were not changed.
- **Yearly history.** Calendar, water and snow years show daily mean temperature and dew point with their averages. Months and Last 30 days keep the hourly plot. The hour-by-day anomaly grid on the Calendar page is unchanged.
- Tests: all Node test files, `tests/test_screen_daily.py`, `seasons/test_build.py`, and browser checks of six stations, search and five side tools.

## False daily extremes and dated tables

Reported by the user on Dec 27: Pease's record low for July 13 read 27°F (2014) while the table opened from the line showed nothing near it. The line used IEM's daily summary and the table used hourly reports.

- Cause: the 1:58 PM METAR ends `PK WND 21028/31 SLP131 T03040183 21028`. The repeated peak wind (210° at 28 kt) also reads as a 6-hour minimum of −2.8°C, or 27.0°F. The older 40° neighbor-day check missed it by about a degree.
- The user asked that highs and lows between hourly readings, carried in METAR remarks, be respected. In 202,690 valid 6-hour groups at ten airports (NOAA ISD, seven years) 315 were 5° or more beyond the hourly reports, 19 were 10° or more, and the 7 at 15° or more were errors.
- Rule: on days with at least 18 hours, an IEM daily value goes only when it is more than 15° beyond every report from 10 PM the evening before to 2 AM the day after, or when a low at least 8° beyond equals that day's peak wind code. NOAA daily values are untouched. The hourly extreme takes its place. Since July 1996 the raw reports come first (section above).
- `DailyEvidence.temperatures` applies it in the browser and lists it under Data quality. `screen_daily` in `refresh.py` applies it to the published `daily.csv`, which also feeds the History record index, Seasonal milestones and event search. Originals go to `data/ID/daily-corrected.csv`. Keep the two rules in step.
- Since 1991 it corrects 6 values at KPSM, 4 KPWM (including 118°F), 7 KALB, 15 KMHT and 5 KBOS. July 13 at Pease is now 55°F in 1999 in both views.
- Tables opened from a chart use the chart's daily highs and lows, say when an extreme fell between hourly reports, and link each date to its day page.
- Open: smaller misreads, such as 3–8° lows matching a peak wind code, are left alone because real lows match by chance.

## Staged station loading

Requested by the user on Dec 27. Now, Climate, month, Last 30 days and Region pages first load the 30 complete years behind the normals plus the current year (1996–2026), then read older years in the background. `staged-load.js` decides the first stage. Records, tables, trends, events, analogs and dated history still wait for the whole record, joining the background download if one is running.

- Why 31 years: a shorter stage is faster but changes the normals. Fields built on the whole record (pressure, air density, rain intensity, records, ranks) still change, so the page carries a note until the full record is shown.
- The page updates itself when idle at the top. Once someone has scrolled, focused a field or opened a dialog it offers **Update this page** instead, which also defers the heaviest computation.
- `refresh.py` now publishes `emptyYears` in `data/index.json`, so browsers do not ask IEM again for years the nightly build found empty (KSFM 43, KDEN 9, KPSM 3). Takes effect after the first build from main. Without the field the app behaves as before.
- Evidence: local browser, live archive data, IEM simulated as returning no data. First content KBOS 10.2 s to 4.1 s and KPSM 8.1 s to 4.0 s, one run each. The full record finishes about 1 s later than before. Checked automatic update, scrolled reader, joining from Records, switching station, failed background load with retry, and a custom period. All Node test files pass, including `tests/test-staged-load.cjs`.
- Not checked: real IEM downloads for stations outside the nightly archive, real phones, and live NWS panels during the background load.
- The user reviewed the branch and approved merging to main on Dec 27. The [deployment](https://github.com/dsmichaud/climate/actions/runs/52109479016) succeeded and the live index carries `emptyYears` for all 19 stations.

## Verified baseline

| Component | Evidence | Remaining uncertainty |
| --- | --- | --- |
| Website | [f581fec](https://github.com/dsmichaud/climate/commit/f581fec1ce6b0c3e4c369bdfac342fbfde4ce7e9) added global airport weather, history and leaderboard filters, reconciled Pease extremes and moved audits to More. | Baseline before mixed-source integration. |
| Observation feed | [b5021b8](https://github.com/dsmichaud/climate-data/commit/b5021b8a91033103cc02b7230c89a26e97133723) collected DWD land SYNOP reports. [6a38c9d](https://github.com/dsmichaud/climate-data/commit/6a38c9d112fac85b30512a583d4cbf5e6d22df1b) added US region information and rejected geopotential height groups. [Run 2 passed](https://github.com/dsmichaud/climate-data/actions/runs/52094633531). | Live ingestion verified. Scheduled refresh cadence still needs observation. |
| Continuity | Added a single handoff and repository instructions. | Record milestones here and commit documentation-only checkpoints with a CI skip when appropriate. |

## Active priorities and decisions

### 1. Worldwide observations and leaderboards — deployed and checked

- Determine whether missing SYNOP stations are excluded by source selection, matching, observation age or another filter. Report the cause with examples. Do not assume uniform six-hour reporting.
- Show every leaderboard's observation dates and times in each station's local time. This supersedes Eastern time. Label the zone and test calendar rollover. Keep comparisons aligned by UTC instant.
- Offer an include-SYNOP control for current conditions. State the actual age cutoff and explain differences in reporting cadence. Earlier work mentioned 3 hours for airports and 7 for SYNOP. Verify these before displaying them. Check for double counting at co-located stations.
- Assess a worldwide rolling 24-hour view matching the US and regional views. Include both sources without requiring a SYNOP toggle there. Verify the feed spans the window and disclose gaps in sampling.

### 2. Data quality and extreme stations — implemented, field validation pending

- South Pole (NZSP). Investigate the −80°F cutoff, sparse four-report days and missing IEM decoded temperatures. The earlier investigation reported unambiguous raw METAR temperatures in 206 of 210 blank reports. Reproduce the result, retain missing values for ambiguous reports and test very cold observations and sparse days. Check both station history and leaderboard output.
- Mount Washington (KMWN) should count by default. Provide a quick way to exclude it. The user is open to a broader spatial-outlier control if it serves this purpose. Test whether it actually addresses summit dominance. Preserve valid mountain extremes in the underlying archive.
- Investigate implausible Alaska pressure extremes. Check pressure type, units and elevation before comparing stations. Test same-station spikes and nearby-station consistency separately from the optional display filter. Verify genuine extremes survive and malformed values cannot dominate rankings.

NZSP requests raw METAR and refreshes its station cache. The hourly floor is −130°F. Sampled daily extremes and mean require all four six-hour blocks or the normal 18 observations. No hours are interpolated. The original pressure filter (superseded) ran on reported sea-level pressure only and leaves original data intact. It checks for a spike over 18 mb bracketed by similar readings or departures over 25 mb from a consistent cluster of at least three stations within roughly 150 km and 45 minutes. Keep the summit switch independent.

**Checked 2026-12-28.** `qcGrid` in `quality.js` holds a short list (`FALSE`) of readings checked one by one and found false.

- **South Pole:** −124.6°F on 1992-08-04 is false (the same report gives a low of −74.3°C). Twelve other coldest days from 2005 to 2025 match SYNOP reports or NOAA records. 2025-09-13 and 2026-07-18 and 19 have no independent source yet.
- **Tok (PFTO) and Coldfoot (PACX)** always send sea-level pressure 50 to 65 mb above the altimeter setting. All of it is set aside from 2023 on; altimeter readings stay. If either is repaired, end its date range.
- **Pressure limits** are 920 to 1085 mb for Alaska, so Shemya's 924.8 (2020-12-31) and Northway's 1078.4 (1989-01-31) can show. Other stations keep 925 to 1070: all 21 values outside that in the 19 archived stations lie outside anything recorded in their regions.
- Central, Minchumina, Grayling, Anvik, Nulato and Ekwok are now set aside as well (Reading fixes). The page uses Macquarie Island time for the South Pole, which keeps New Zealand time.
- Test: `tests/test-false-readings.cjs`.

### 4. International climate records and percentiles — station comparisons implemented

Open-Meteo uses the US seven-day renderer with calendar-date records from the loaded station years and percentiles using ±7 days with 20 or more values. Keep the existing Canadian official forecast when available. No independent historical archive for SYNOP-only sites yet.

Confirm historical sources, coverage, station identity and reference periods. Validate records and percentile calculations against station history. Show unavailable results when support is insufficient. A rolling observation feed alone cannot establish a climate record.

### Forecast presentation and deferred scope

Keep Open-Meteo for international forecasts and match the US forecast presentation. Defer the broader priority 5 change. Priority 3 remains undefined pending recovery of the original recommendation. Priority names above are reconstructed from the available discussion.

## Evidence to recheck

The interrupted session reported 35,582 reports and 4,392 matched stations, including 41 in Antarctica and 735 in Russia. These are snapshot figures, not fixed acceptance targets. No local QC edits or passing website tests from that session are assumed.

## Maintenance

At each milestone update the affected sections and the next action above. Include test results, blockers and links to evidence. Replace stale status in place. See [history](https://github.com/dsmichaud/climate/commits/main/HANDOFF.md) for previous checkpoints.

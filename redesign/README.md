# Station Climate redesign

Work stays on the redesign branch. Run `python3 -m http.server 8000` from the repository root and open http://localhost:8000/redesign/ with internet access. The prototype reads published data and makes no writes to the data repository.

## Stage C · Using the redesigned tools

Today → Customize Today lets you follow your device appearance or choose Light or Dark. The same preference is under More. Find city or airport opens the shared station picker. Forecast days expand into hourly readings. Today keeps your saved shortcuts and analyses ahead of the forecast. The original Hourly climate shortcut and Explore entry share one bookmark.

Every tool card now stays inside the redesign. The advanced links preserve the original specialist controls and data products, including satellite and bulletin archives, the original Superstorm replay, compound event rules and detailed wind calculations. They open separately. No page is framed. The new screens focus on common workflows. They do not reproduce every option in those tools.

- **Explore** compares two airports, shows matching hourly coastal contrasts, plots daily temperatures or running precipitation for 30, 90 or 365 days, and provides calendar and annual trend views. Trends require at least 10 qualifying years and 80% of the selected years. The daily temperature bands use exact dates. The Today chart uses a ±7-day window for percentiles and exact dates for hourly extremes.
- **Records** adds spring and fall freezes, first warmth, full-series coverage, same-day regional comparisons, the U.S. airport leaderboard and U.S. climate rankings. Climate rankings use the pinned 1991–2025 data release. The nationwide airport feed is a recent sample.
- **Events** supports condition and duration searches, daily episodes, unusual warmth, 24-hour analogs and a 12-airport regional map. The regional replay runs for a catalog event or a single selected day. Values use the local-hour grid. Opening a station on the map seeks the nearest available individual report. Map data start in 1991. The original archived imagery and custom multi-day searches remain available from the advanced links.
- **More** includes station profiles, Data & Methods, NWS verification for available airports, outdoor comfort, work windows, wind statistics and one-minute wind reports. Minute data depend on the IEM feed. One-minute coverage is independent of the daily and hourly archives. Empty periods do not imply calm winds.

Choose the information button near a title for the formula, source or eligibility rule. Station profile shows the archive index timestamp, latest daily observation, coverage, year counts and identifiers. A missing identifier or an unavailable source remains unknown. Temperature summaries are provisional.

Drag across a chart or use the slider to inspect it. Zoom in and drag to pan. Expand for a landscape view, then choose PNG to save an image. Result tables load in groups of 50 and CSV includes every matching row. Dates are local unless marked UTC. Saved analyses reopen using refreshed data, with the chosen settings and station. The current zoom and cursor are temporary. The regional replay restores the frame with playback paused.

### Regression checks

Run `node redesign/validate.cjs` for route, method, temperature, percentile and calendar checks. Use `python3 -m http.server 8000` from the repository root for browser checks.

1. At 320 and 430 CSS pixels, choose a dark appearance, inspect Today, expand a chart, rotate to landscape, zoom, save PNG and close it. Verify the document width stays inside the viewport.
2. Compare KPSM with KDAW for 90 days. Save and reopen from Today, change the date, then check the peer, period, CSV row count and daily differences.
3. Open the March 13, 1993 regional replay, play one hour and choose an airport. Confirm the local replay seeks that hour. Check that missing reports display dashes.
4. Check Pease's GHCN gap in Station profile, the Concord low on April 20, 2010, and hourly climate sample counts. Check the empty minute-report state and compare with KBOS on May 15, 2025.
5. Simulate a slow or failed request, cancel a long search, and retry. Changing a filter must clear stale results. Verify that the inventory outage fallback still allows navigation.

## Development order

1. Unified navigation and station context
2. Station-centered homepage
3. Visual consistency and mobile refinement
4. Progressive disclosure and advanced controls
5. Favorites, personalization and saved workspaces
6. Consolidated Weather Time Machine
7. Unified historical data explorer

## Using the preview

Today includes conditions, climate context where available, four daily extremes and a seven-day Open-Meteo forecast. Select a day for hourly details. Bookmark a tool card or use Edit shortcuts on Today. Shortcuts follow the selected station. Stars save airports. Both lists stay in this browser on this origin.

Native views share navigation and round temperatures to whole degrees. Percentages below 1% use tenths, with a less-than sign for trace values. Zero displays as 0%. Calculations and rankings retain original values. Links marked ↗ open standalone production tools with their own formats and coverage. Changes made there do not sync back.

Search the airport picker by code or name, or use the city lookup to choose a nearby station. The city search uses Open-Meteo geocoding. The airport directory comes from the published site. Iowa Environmental Mesonet supplies station metadata, reports and on-demand daily observations. Extra airports need no committed weather files. Coverage varies and some tools require the prebuilt archive.

## Record periods

For each calendar date, compare daily maxima and minima separately to find the warmest and coldest high and low. Records default to the available IEM series through the previous year. The station selector for record series also offers a 1991 cutoff and GHCN where available. The 1991–2020 average period is separate. The Today chart shows the 10th–90th percentile band for the same local hour within seven days of the calendar date.

The full series is provisional. Station history and changes in location or observing windows still need review before a record can be described as official or all-time.

## Priority 4 navigation

Explore, Records, Events and More show three common tools each. Expand a named group for the remaining cards or search across sections by title and description. Clearing search restores the expanded groups. Bookmarks also work from search results.

Station records and Day by day keep comparisons under Same date by year. Sort on the original observations for any of the four extremes. Hourly climate opens with temperature and its typical range. Display options include six-hour periods, dew point and humidity. Event library filters include event type and chronological order. These options reset when leaving the view. Standalone tools retain their own controls.

To check a change, expand every group at phone and desktop widths, bookmark a search result and verify it appears on Today. In Station records, check that Warmest low sorts lows descending. Find Hurricane Bob under Tropical events, reset the filters, then verify a morning hourly view shows six rows and Reset view restores 24.

## Priority 5 personalization

Use Customize Today below the station name to choose a starting airport or keep the last airport viewed. A URL containing an airport takes precedence. Select an on-demand airport in the picker first to make it available as a starting airport.

Show or hide shortcuts, saved analyses, the temperature chart, daily records, the forecast and suggested tools independently. Current conditions and quick actions remain visible. Choose Organize shortcuts and drag the handles or use the arrow buttons. A newly bookmarked card makes the shortcut section visible again.

Use Save analysis on analysis screens, including comparisons, event searches and regional replays. Give each configuration a name. Reopening it from Today loads fresh data for its airport and restores applicable dates, filters, sort order and expanded controls. Saving again makes a new copy. Use × on a saved analysis to remove it. The live forecast supports bookmarks. Advanced pages opened separately keep their own controls. Bookmarks follow the selected airport.

Preferences, bookmarks and analysis configurations stay in local storage in the current browser and site origin. Moving between the preview and a production domain or clearing site storage can leave saved items unavailable. No station data is copied into saved analyses.

Regression checks include reopening the base URL with a preferred station and two reordered bookmarks, hiding and restoring a panel, then switching airports and reopening a saved record date, morning humidity view and filtered event library. Check keyboard arrow buttons and drag handles separately.

## Priority 6 Weather Time Machine

Open Events → Weather Time Machine. The library reads the existing New England story catalog. Choose a featured storm, search by name or year, filter by event type or enter a date within station coverage. Discover events and Regional replay open inside the redesigned application. The original Superstorm replay remains available from the March 1993 story.

Selecting a date inside a catalog event opens its entire window at the first available report on or after the requested day, or the first report if none follow. Other dates open a single day. The story describes regional conditions. The chart and extreme buttons use only the selected airport's reports. A report step is one archived observation, with no interpolation. The horizontal axis follows report order, so gaps and irregular intervals do not correspond to elapsed time. Temperatures display in whole °F. Wind and routine gusts convert from knots to mph. Pressure uses reported sea-level pressure. Missing data appear as dashes.

A replay reads compressed annual station CSVs from the published archive, retaining up to three decompressed files in browser memory. Original weather bulletins appear when the existing collection contains saved text for the event. No additional weather files are committed. Airports without archived reports fall back to daily readings where available. For catalog events, alternate reporting airports are offered when possible. Saved analyses restore the event, local report time, measurement and playback speed with playback paused.

Check KPSM on March 14, 1993 at 5 AM for the 964.7 hPa minimum. Test the February 2013 KPSM gap by switching to KCON, then test a non-catalog date such as March 14, 2017. Verify that switching tabs stops playback and that the selected observation date carries through to Day by day.

## Priority 7 Historical Explorer

Open Explore → Historical Explorer. Try the December lows preset, or choose 7 AM, Temperature, December and a second station. Choose a day of the month to compare the same calendar date across years. The date bounds are inclusive. Freezing days use a daily high at or below 32°F. The station gap preset compares daily highs with Concord or, when starting at Concord, Pease.

The primary airport supports two simultaneous conditions. The comparison airport supplies the primary measurement on matching dates only. For hourly searches the clock hour is local at each airport, so times in different zones need not be simultaneous. Rows missing any required measurement are excluded before filtering. The screen reports this count. Traces in daily precipitation and snow are stored as zero. Hourly values use the nearest routine observation on the archive's local clock grid. Daily high and low use daily summaries and can differ from hourly extrema.

The signed gap is the primary airport minus the comparison airport. Humidity gaps are percentage points. Ties get the same rank and are listed newest first. Thresholds and ranks use archive precision. CSV includes all matches at archive precision. On-demand primary airports support daily high and low only. Searches default to 1991 through the published archive cutoff. Use the earlier start button for daily temperature searches where available. Daily temperatures load one compressed series per source and station. Other measurements continue to use the column archive.

Save analysis stores the submitted filters and dates in this browser. Choosing a result opens the Weather Time Machine. For hourly results it seeks the nearest available report within the replay window. The original conditions tool remains linked for specialist searches.

Regression checks include station-pair gaps with a second threshold, tied ranks, a February 29 filter, zero results, CSV download, saved query reload, hourly replay navigation and switching to an on-demand primary airport.

## Stage B · Temperature records and source checks

Open Records → Station records. Choose Record series to change the source for this airport. Expand Coverage and quality checks to see each variable’s dates and counts, withheld readings, and a comparison of raw sources. Entire series ranks all dates within the selected source and period. Same date by year keeps the calendar date fixed. The current year is preliminary and only appears in observation searches and history, outside record rankings. Ordinary result CSVs exclude withheld readings. Explorer offers a separate review CSV before thresholds are applied.

### Eligibility rules

- Preserve the raw source. Skip missing fields and invalid dates. Withhold conflicting duplicates, inverted high and low pairs, and individual temperatures at or beyond −90°F or 140°F.
- Withhold a daily value if it is at least 40°F above both adjacent calendar days or below both. Both neighbors must have the same measurement. When a range reaches 70°F and neither field is independently suspect, hold both for review.
- In replay and hourly temperature searches, compare with available neighbors within two hours on each side. Replay also suppresses dew points exceeding the simultaneous temperature by more than 2°F. Isolated jumps at file or window boundaries may lack neighbors. These heuristic checks can miss errors and withhold genuine observations.
- Use original precision for ranks and ties. Show the earliest tied date. Do not fill gaps from another source. Screened temperatures feed the redesigned records, daily averages, daily history, Explorer and replay. The separate legacy tools, existing precomputed hourly normals and source archives are unchanged.

### Concord and Pease

The [published index](https://dsmichaud.github.io/climate/data/index.json) pairs NH_ASOS CON with USW00014745 and PSM with USW00004743. This identifies the files. It does not establish continuity through station moves. The derived GHCN files do not provide the original observation flags or a full history of reporting windows. See the [IEM daily request notes](https://mesonet.agron.iastate.edu/request/daily.phtml?network=NH_ASOS).

Through 2025, Concord has 28,467 shared dates with both raw values from both sources. Differences of 5°F or more affect 75 highs and 906 lows. Among these, 4 highs and 112 lows match a neighboring GHCN day within 1°F. At Pease the corresponding figures are 5,743 shared dates, 10 highs and 12 lows, with 0 highs and 2 lows close to a neighboring day. An adjacent match cannot establish a day shift. No automatic offset or replacement is applied. Pease lacks paired days in 1953–1955 in IEM and 1971–2024 in GHCN.

### Archive check · December 20, 2026

Each cell gives the first paired date, number of distinct years represented, and count of days with both screened measurements through December 31, 2025. Years can be partial. A high or low alone still counts for its own record.

| Airport | IEM · first / years / days | GHCN · first / years / days |
|---|---|---|
| K1P1 | 2005-10-27 / 21 / 7,322 | Unavailable |
| KALB | 1945-01-01 / 81 / 29,582 | 1938-06-01 / 88 / 31,988 |
| KBOI | 1929-01-01 / 95 / 33,877 | 1940-01-01 / 86 / 31,412 |
| KBOS | 1936-01-01 / 90 / 32,871 | 1936-01-01 / 90 / 32,870 |
| KBTV | 1991-01-01 / 35 / 12,780 | 1940-12-01 / 86 / 31,074 |
| KBVY | 1991-06-02 / 35 / 9,921 | 1998-12-05 / 28 / 9,832 |
| KCON | 1948-01-01 / 78 / 28,466 | 1939-04-01 / 87 / 31,682 |
| KDAW | 2000-01-19 / 26 / 9,465 | 2000-01-16 / 26 / 9,436 |
| KDEN | 1974-11-13 / 43 / 13,461 | 1994-07-20 / 32 / 11,017 |
| KGSP | 1962-10-15 / 64 / 23,089 | 1962-10-15 / 64 / 23,089 |
| KLEB | 1991-01-06 / 35 / 12,600 | 1962-09-01 / 56 / 19,837 |
| KMDW | 1928-10-04 / 98 / 35,417 | 1997-05-01 / 29 / 10,462 |
| KMHT | 1991-01-01 / 35 / 12,773 | 1948-06-06 / 39 / 12,467 |
| KMIA | 1932-07-01 / 94 / 34,149 | 1948-01-01 / 78 / 28,490 |
| KMLB | 1928-01-01 / 91 / 32,284 | 2000-07-01 / 26 / 9,315 |
| KPHX | 1931-01-01 / 94 / 34,041 | 1933-06-01 / 92 / 31,919 |
| KPSM | 1948-01-01 / 75 / 26,516 | 1956-04-10 / 16 / 5,743 |
| KPWM | 1991-01-01 / 35 / 12,780 | 1940-11-07 / 86 / 31,101 |
| KSFM | 1945-03-01 / 37 / 12,510 | 2017-10-19 / 9 / 2,914 |

Run `node redesign/validate.cjs` for offline checks, including Concord on April 20, 2010 and Nashua on March 22, 2001. With local copies of the published files, run `node redesign/validate.cjs data` to repeat the 37-file check. Expected paths are `data/KCON/daily.csv.gz`, `data/KCON/ghcnd.csv.gz` and the equivalent for each listed station and source. The output arrays contain the first and last paired dates, paired day count, distinct years through 2025 and flagged date count across the file.

### Loading and storage

The app starts with a small embedded station directory or a saved inventory and refreshes the published inventory in the background. It keeps at most five parsed daily series in memory, coalesces concurrent requests in the same view and retains one on-demand daily response in tab storage for the local date. A failed on-demand lookup can be retried. No archive copies are added to GitHub.

### Branch preview

The branch includes a generated `preview.html` with the same HTML, styles and scripts as the source application. It avoids a race between stylesheet and script requests through the preview proxy. It still needs internet access for weather data. Run `node redesign/build-preview.cjs` after modifying the application and check in the regenerated preview alongside the source edits. Do not edit the generated file by hand.

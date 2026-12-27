# Station Climate development handoff

Updated 2026-12-27 · [Development instructions](AGENTS.md) · [Application guide](README.md)

## Resume here

Verify the annual and monthly NZSP pages and the spatial filters after deployment. Added guards for annual and monthly polar periods with no paired sunrise and sunset. Replaced pressure-only checks with opt-out field-level checks across all numeric leaderboard measures and dependencies. Non-pressure checks restrict elevation differences and use shorter ranges for local phenomena. Pressure uses up to 330 km and 90 minutes to cover sparse areas, requiring stronger evidence when only two neighbors agree. No station blacklist. Preserve true storms and summit readings where possible. Countries use English labels except USA, UK and UAE. Tests include simulated Tok and Coldfoot readings, KLVL, sparse peers and polar day/night. Visitor counts and a country map are wired to the home footer and More. See analytics/README.md for the public endpoint, scope, privacy choices and limitations. The hosted D1 migration passed locally and the deployed GET returned an empty list with GitHub Pages CORS. Four simulated views in two browsers passed SQLite tests. No past traffic is inferred. Verify the first real requests. WMO buttons open the latest rolling snapshot with station-local observation history, not a historical climate archive.

[First deployment](https://github.com/dsmichaud/climate/actions/runs/52098280700) and [second deployment](https://github.com/dsmichaud/climate/actions/runs/52098821908) succeeded. Live browser checks on Dec 27 found 5,100 METAR-only vs 8,035 combined current stations, distinct local dates and zones, and 239,760 reports from 8,547 stations over 24 hours. The final build showed one suspect pressure hidden worldwide and NZSP 2024–2026 showed seven Open-Meteo cards and populated date records and percentiles. Four Node test files passed. Next verify extreme winter days against raw NZSP observations and specific Alaska pressure cases. Check that scheduled SYNOP snapshots continue advancing.

The old site queried IEM airports only. The downloaded feed decoded to 35,582 reports, 4,070 current sites at build time and 4,392 over the day before airport deduplication. National, regional and mixed-source Node tests passed. Regional radius queries remain airport-only. Newest matching METAR has priority in Current. Station times use UTC fallback. Mount Washington is included by default in both views.

## Staged station loading — on branch claude/modest-wozniak-26yoef, not deployed

Requested by the user on Dec 27. Now, Climate, month, Last 30 days and Region pages first load the 30 complete years behind the normals plus the current year (1996–2026), then read older years in the background. `staged-load.js` decides the first stage. Records, tables, trends, events, analogs and dated history still wait for the whole record, joining the background download if one is running.

- Why 31 years: a shorter stage is faster but changes the normals. Fields built on the whole record (pressure, air density, rain intensity, records, ranks) still change, so the page carries a note until the full record is shown.
- The page updates itself when idle at the top. Once someone has scrolled, focused a field or opened a dialog it offers **Update this page** instead, which also defers the heaviest computation.
- `refresh.py` now publishes `emptyYears` in `data/index.json`, so browsers do not ask IEM again for years the nightly build found empty (KSFM 43, KDEN 9, KPSM 3). Takes effect after the first build from main. Without the field the app behaves as before.
- Evidence: local browser, live archive data, IEM simulated as returning no data. First content KBOS 10.2 s to 4.1 s and KPSM 8.1 s to 4.0 s, one run each. The full record finishes about 1 s later than before. Checked automatic update, scrolled reader, joining from Records, switching station, failed background load with retry, and a custom period. All Node test files pass, including `tests/test-staged-load.cjs`.
- Not checked: real IEM downloads for stations outside the nightly archive, real phones, and live NWS panels during the background load.
- Next: user review of the branch, then merge and confirm `emptyYears` in the deployed index.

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

NZSP requests raw METAR and refreshes its station cache. The hourly floor is −130°F. Sampled daily extremes and mean require all four six-hour blocks or the normal 18 observations. No hours are interpolated. The original pressure filter (superseded) ran on reported sea-level pressure only and leaves original data intact. It checks for a spike over 18 mb bracketed by similar readings or departures over 25 mb from a consistent cluster of at least three stations within roughly 150 km and 45 minutes. Keep the summit switch independent. Alaska cases still need direct validation.

### 4. International climate records and percentiles — station comparisons implemented

Open-Meteo uses the US seven-day renderer with calendar-date records from the loaded station years and percentiles using ±7 days with 20 or more values. Keep the existing Canadian official forecast when available. No independent historical archive for SYNOP-only sites yet.

Confirm historical sources, coverage, station identity and reference periods. Validate records and percentile calculations against station history. Show unavailable results when support is insufficient. A rolling observation feed alone cannot establish a climate record.

### Forecast presentation and deferred scope

Keep Open-Meteo for international forecasts and match the US forecast presentation. Defer the broader priority 5 change. Priority 3 remains undefined pending recovery of the original recommendation. Priority names above are reconstructed from the available discussion.

## Evidence to recheck

The interrupted session reported 35,582 reports and 4,392 matched stations, including 41 in Antarctica and 735 in Russia. These are snapshot figures, not fixed acceptance targets. No local QC edits or passing website tests from that session are assumed.

## Maintenance

At each milestone update the affected sections and the next action above. Include test results, blockers and links to evidence. Replace stale status in place. See [history](https://github.com/dsmichaud/climate/commits/main/HANDOFF.md) for previous checkpoints.

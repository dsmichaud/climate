# Station Climate · observation and climate priorities

The focus is historical observations, regional differences and useful ways to explore the record. Forecast verification, revision tracking, forecast diagnostics and new forecast variables are parked. Existing forecast features stay in place.

## Original interface development plan

Keep the original station pages, dense tables, plots, and direct URLs. Keep the redesign on its branch for comparison. Bring features across individually.

1. **Daily observations and records.** Use a single set of daily extremes for high/low bars, departures, and standing station records. Show the date, source, period, and comparison coverage. Check the [November 2026 Pease chart](https://dsmichaud.github.io/climate/#/KPSM/1991-2026/h/2026/11) for high markers on the 2nd, 4th and 23rd and 30 departures. Keep the loaded airport, longer IEM file, and ACIS series separate. Daily highs, lows and departures are whole degrees. Averages and period departures retain tenths. Open the comparison below the graph to audit temperature, rain and snow markers against a longer series. See the [station catalogue and verification results](RECORD-PERIODS.md). The [annual check](RECORD-PERIODS.md#annual-comparison) compares a complete calendar year with published daily reports and tests the effect of the observing-day boundary. Midway's continuity and Concord's snowfall differences are [settled](RECORD-PERIODS.md#midway-and-concord-settled-december-28-2026). Next, compare Pease against independent station evidence. Keep official status unassigned pending reconciliation.
2. **Storm replays.** Use station models first, with colored values a single selection away. Keep NWS text and imagery alongside the surface observations. Preload all 262 three-hour GridSat IR frames across seven events, one event at a time. Hold the last frame and its time during loading. The fixed controls advance one image per step in satellite playback unless All time steps is selected. Enhanced IR maps relative brightness, not calibrated temperatures. Custom dates require opt-in NOAA downloads. Test Bob and March 1993 for satellite, a later storm for radar, and recovery from missing frames. Keep original archive text and precision in the underlying files.
3. **Navigation.** Add direct replay, event search and library links to the existing station menu and named storms to page search. Daily chart clicks include a return link with the graph settings. Day pages link to the analog finder for archived dates. Continue testing three paths on mobile and desktop. Start at a station, open a date, and return to that month. Start with a storm name and reach its map and bulletins. Start from an unusual observation and find similar events. Consolidate duplicate entry points only after these routes work.
4. **Selective additions.** Pin a station page to Home in this browser. The shortcut stores the URL, including date and data years, independently of the station favorites list. Only settings represented in the URL are restored. Keep familiar tools in place. The Events pages and tools now share one set of tabs (see HANDOFF.md). Avoid duplicating imagery or annual archives in Git.


## Earlier roadmap

## 1. Historical event search

First release includes temperature, dew point and pressure changes, freeze crossings, large daily ranges, saved queries, shareable event links and four-airport comparisons. The source is the quality-checked local clock grid, with the current year labeled preliminary.

Try [rapid cooling in southeast New Hampshire](https://dsmichaud.github.io/climate/events/?station=KPSM&preset=cooling&compare=KDAW,KMHT,KCON). Each airport is evaluated separately. Event counts can differ simply because of reporting gaps.

Next, consider a sequence editor for events such as rain followed by freezing conditions, with explicit time limits and gap handling.

## 2. Geographic coverage and storage

The first pilot adds Manchester, Plymouth, Beverly, Portland, Lebanon and Burlington starting in 1991 or when observations begin. Five-year hourly partitions load on demand by variable. Daily columns remain small enough to load whole. Release backups retain completed hourly years. [Build inventory](https://dsmichaud.github.io/climate/data/storage.json) reports Pages bytes by station and product. Git history, Actions caches and release files are separate.

Before widening coverage, compare pilot completeness and measured growth against the 800 MB Pages warning and 950 MB build stop. Check time zones, station aliases, source rights and variable availability before adding a cross-border hourly network. Prioritize regional clusters with both coastal and inland records.

**Nightly updates for the stored national airports** (the user approved this order on 2027-01-01). Today these airports have finished years only. Their pages ask Iowa State for the current year when someone opens them, and rankings, record lists and the nightly steps leave them out.

1. Finish the national download, then add 2026 to the airports stored before it was a finished year.
2. Review the airports whose entry check found something to settle. Of the first 863 stored in the national run, 94 were ready, 245 partly checked and 524 had something to settle.
3. Then update only the airports that pass each night, and let rankings and record lists use them. Airports that do not pass keep working as they do now.

To decide before step 3: whether a partly checked airport (too few neighbors to compare) counts as passing, and how long a nightly download of that many airports takes at one Iowa State request at a time.

## 3. Coastal and inland comparisons

[Coast vs. inland](https://dsmichaud.github.io/climate/coast/) compares matched Eastern clock hours for four coastal and seven inland New England airports. The 1991–2025 launch default uses April–June from noon through 5 PM. Filter on coastal wind direction and speed, compare thresholds, explore the month-by-hour heatmap and paired temperature plot, open individual days and export matched observations.

[Possible onshore cooling cases](https://dsmichaud.github.io/climate/coast/?wind=sector&pattern=split) flag a coastal decline of at least 5°F alongside an inland rise over three hours. Synoptic winds, fronts and other factors can produce similar differences. Use the displayed sample sizes and airport history to evaluate each case.

## 4. Seasonal milestones

[Seasonal milestones](https://dsmichaud.github.io/climate/seasons/) covers first 60°F, 70°F, 80°F and 90°F highs, spring and fall freezes, freeze-free days and measurable snow. Select any year since 1991 and compare it with 1991–2020 or all completed years. Incomplete and unconfirmed dates are excluded from percentiles. Annual results are rebuilt nightly from local daily summaries. The dashboard reports coverage and exports the record to CSV.

## 5. Outdoor comfort calendar

[Outdoor comfort](https://dsmichaud.github.io/climate/comfort/) compares local hours, good days and consecutive days across all 19 airport records. The defaults are 50–100°F feels like, 6 AM through 6 PM inclusive, at least 8 suitable hours per day and 3 consecutive days. Optional wind and precipitation limits are available. The comparison uses shared local dates and clock hours. Complete days and stretches have their own denominators.

## 6. Historical weather replay

[New England storm replays](https://dsmichaud.github.io/climate/stories/) includes Hurricane Bob, the 1996 blizzard, January 1998 icing, March 2001 blizzard, December 2008 ice storm and February 2013 blizzard. The original [1993 archive](https://dsmichaud.github.io/climate/storm1993/) retains its unique bulletins, special observations and MOS material.

Each additional named storm uses one entry in stories/events.json. Give it an ID, name, inclusive dates (up to 14 days), field, default chapter index, historical context, source URL and time-stamped chapters. Check the observations before writing the narrative. The viewer reads existing station-year files on demand and remembers up to 24 downloads in the tab. No per-event weather files, map tiles, videos or server jobs are needed. Custom dates provide an automatic summary of available extreme reports. A researched history still needs editorial work.

Future priorities include linking archived warnings and local forecast discussions, expanding stations in gaps, and adding radar only where an external archive permits on-demand playback.

## 7. How unusual was it?

Built for days, months, years, seasons, the last 30 days and storms in the catalog (`unusual.js`). Next: storm replays, and regional day pages. The home page leads with a station's top finding.

Original goal: add an event detail showing its place among comparable events, previous occurrences and the longest gap between them. Use a common period with adequate observations, clearly separate empirical counts from modeled return periods and link every claim back to observed dates.

## 8. Decades compared

Built (`then/`). Each archived station's ten-year averages from one site: temperature, hot and cold days, the freeze-free season, rain and snow, with NOAA's adjustment for changes at the station beside the measured figure. Run `tools/station-changes.py` each January.

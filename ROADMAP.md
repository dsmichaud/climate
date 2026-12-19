# Station Climate · observation and climate priorities

The focus is historical observations, regional differences and useful ways to explore the record. Forecast verification, revision tracking, forecast diagnostics and new forecast variables are parked. Existing forecast features stay in place.

## 1. Historical event search

First release includes temperature, dew point and pressure changes, freeze crossings, large daily ranges, saved queries, shareable event links and four-airport comparisons. The source is the quality-checked local clock grid, with the current year labeled preliminary.

Try [rapid cooling in southeast New Hampshire](https://dsmichaud.github.io/climate/events/?station=KPSM&preset=cooling&compare=KDAW,KMHT,KCON). Each airport is evaluated separately. Event counts can differ simply because of reporting gaps.

Next, consider a sequence editor for events such as rain followed by freezing conditions, with explicit time limits and gap handling.

## 2. Geographic coverage and storage

The first pilot adds Manchester, Plymouth, Beverly, Portland, Lebanon and Burlington starting in 1991 or when observations begin. Five-year hourly partitions load on demand by variable. Daily columns remain small enough to load whole. Release backups retain completed hourly years. [Build inventory](https://dsmichaud.github.io/climate/data/storage.json) reports Pages bytes by station and product. Git history, Actions caches and release files are separate.

Before widening coverage, compare pilot completeness and measured growth against the 800 MB Pages warning and 950 MB build stop. Check time zones, station aliases, source rights and variable availability before adding a cross-border hourly network. Prioritize regional clusters with both coastal and inland records.

## 3. Coastal and inland comparisons

[Coast vs. inland](https://dsmichaud.github.io/climate/coast/) compares matched Eastern clock hours for four coastal and seven inland New England airports. The 1991–2025 launch default uses April–June from noon through 5 PM. Filter on coastal wind direction and speed, compare thresholds, explore the month-by-hour heatmap and paired temperature plot, open individual days and export matched observations.

[Possible onshore cooling cases](https://dsmichaud.github.io/climate/coast/?wind=sector&pattern=split) flag a coastal decline of at least 5°F alongside an inland rise over three hours. Synoptic winds, fronts and other factors can produce similar differences. Use the displayed sample sizes and airport history to evaluate each case.

## 4. Seasonal milestones

[Seasonal milestones](https://dsmichaud.github.io/climate/seasons/) covers first 60°F, 70°F, 80°F and 90°F highs, spring and fall freezes, freeze-free days and measurable snow. Select any year since 1991 and compare it with 1991–2020 or all completed years. Incomplete and unconfirmed dates are excluded from percentiles. Annual results are rebuilt nightly from local daily summaries. The dashboard reports coverage and exports the record to CSV.

## 5. Outdoor comfort calendar

Select the hours of interest, a feels-like range, wind limits and precipitation preferences. Compare destinations by the fraction of usable hours and the chance of consecutive comfortable days. Begin with 50–100°F from 6 AM through 6 PM as an editable example. Show missing data and the number of years behind each calendar cell.

## 6. Historical weather replay

Pick a storm, heat wave or cold outbreak and step through observed temperature, wind, pressure and weather codes on a synchronized regional map. Start with the March 1993 storm. Show observation times, grey out missing stations and offer a shareable time and map extent.

## 7. How unusual was it?

Add an event detail showing its place among comparable events, previous occurrences and the longest gap between them. Use a common period with adequate observations, clearly separate empirical counts from modeled return periods and link every claim back to observed dates.

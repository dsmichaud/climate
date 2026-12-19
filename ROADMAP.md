# Station Climate · next development cycle

Start with a trustworthy record of what a visitor could have seen at forecast time. The first release covers 13 airports and one daily NDFD temperature cycle. Six airports qualify for an experimental adjustment. Keep the agency forecast available throughout.

## 1. Verify new forecasts and monitor gaps

Freeze the source timestamp, first publication time, model version, original and adjusted values before each valid hour. Use the forecast-preview branch as the starting archive. Exclude late arrivals from prospective scores. Match observations with the same time and quality rules as the reconstruction. Show missing cycles, unmatched hours and data freshness.

Ship when a replay cannot double-count a forecast, an outage produces a visible gap, and paired 30/90-day MAE, bias and ≥5°F miss rates reconcile with a downloadable sample. Show sample size and weekly-block uncertainty. Keep the models fixed through the first 90-day review.

## 2. Explore revisions and last-minute forecast swings

Start with Rochester (KDAW) and Pease (KPSM). Capture multiple cycles for each target hour and preserve first-seen times. Plot the path to the observation and rank changes in the final 24, 12 and 6 hours. Identify whether the change helped. Separate reconstructed cycles from those captured live.

Ship when a user can share a specific event, see gaps, and export every contributing forecast. One midday sample per day cannot resolve short-term revisions.

## 3. Diagnose local forecast misses

Break errors down by local hour, season, lead and wind direction. Compare coastal and inland stations on the same hours. Start with warm-season onshore flow at Pease, Rochester and Concord. Label observed conditions as retrospective.

Ship when each result includes sample counts, comparable dates and a link to the underlying cases. Suppress rankings with sparse evidence.

## 4. Expand verification beyond temperature

Add dew point and wind speed first. Score precipitation probabilities separately with reliability bins and Brier scores matched to the exact accumulation window. Keep missing reports distinct from dry weather.

Ship one variable at a time after unit, time-zone, daylight-saving and missing-data tests pass.

## 5. Connect event search and forecast history

Add saved filters for rapid cooling, heat, high winds and freezing transitions. Open a matching event directly in the revision explorer. Support shareable links with station, thresholds, dates and local time.

Ship when a known event can be reproduced from its URL on a phone and exported with its observation and forecast sources.

## 6. Scale station coverage within a storage budget

Measure compressed bytes per station-year, repository history, release assets, build time and mobile transfer separately. Put bulk historical partitions in versioned assets. Keep a small manifest and load only the relevant station and dates. Check source availability before expanding outside the US.

Ship a regional pilot with a measured growth projection and restore test before expanding further. Treat 1 GB as a planning checkpoint for each Git repository. Run phone layout and slow-connection checks at every release.

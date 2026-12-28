# The whole country, each night: development notes

Roadmap item 6. The user asked for it on 2026-12-28. A short summary is in [HANDOFF.md](../HANDOFF.md).

## What it does

- **Page** `country/`, the second half of Unusual right now. A switch at the top of both pages moves between Archive stations (`digest/`) and U.S. cities. A map and a list rank each city against its own official record for the last 7 days, the last 30 days and the year so far, by temperature, precipitation or snow. A region picker zooms the map and shortens the list. Tapping a city, or finding it by name, shows all three measures with the record it is measured against. Cities in the archive link to their station pages. Choices are kept in the address.
- **Nightly step** `nightly.cjs` writes `data/country/ranks.json`, about 250 KB. The records come from the shared store.
- **Weekly digest.** The step also writes `data/country/weeks.json`, about 160 KB: the last 8 finished weeks (Sunday to Saturday) across the ranked cities. `digest/` shows the chosen week under its own stations' week, and `digest/feed.cjs` adds it to `data/digest.xml` after the nightly steps. It adds about a minute to the step.
- **`map.json`** holds the cities, their places on the map and the state outlines. `python3 tools/country-cities.py` rebuilds it. Run it only when NOAA adds or drops a city.

## Choices

- **Cities.** All 417 ThreadEx area series (IDs ending in `thr`) in the 50 states and Washington, D.C. The roadmap example had 343 in the lower 48. Those in Puerto Rico and Guam are left out because the map has no place for them.
- **50 years.** A city needs 50 comparable years for a measure to be ranked, as in the roadmap example. On 2026-12-28 that ranked 388 of the 417: 383 by temperature, 378 by precipitation and 253 by snow over 30 days. Snow has fewer cities because many southern and automated stations do not report it. Missing snow is never counted as zero.
- **Same ranks as the archive page.** `digest.js` now exports the pieces both use: `stretch`, `lastDay`, `typical`, `plan` and `own`. Portland, Maine still differs (87 years on the archive page, 153 here) because that page uses the airport's record.
- **Unfinished days.** A day counts only once it has ended by local standard time. The build runs at 08:23 UTC, before midnight in Alaska and Hawaii, so those cities usually stop a day earlier and say so.
- **Values many years share**, such as no snow, are drawn as "In between" and listed last.
- **Weekly records and runs.** `digest.js` works them out as for the archived stations (`gather` and `nation` hold the city version). A city needs 50 comparable years for the week, and a record 50 years on its date. Every record is listed: all-time and monthly first, then the rest by state. Only the five longest runs are kept, and a run must still be going on the Saturday. New York has three series, so one storm can count more than once.
- **Bad nights.** If fewer than half of the cities can be ranked, the step fails and the last good file stays.

## Evidence, 2026-12-28

- Boston, Phoenix, Grand Forks, Minneapolis, Atlanta, Omaha and Wilmington, N.C. were recounted in separate code from fresh ACIS downloads. All ranks and values for 7 and 30 days matched.
- Each city's departure was compared with its five nearest neighbors. The few that stood apart are mountain, desert or far northern places. None looked like a broken record.
- Weekly digest: for eight cities, records and run lengths for December 20 to 26 were recounted in separate Python from fresh ACIS downloads, and all matched. Each of the 872 temperature records in the eight weeks was compared with its five nearest cities. Ten stood 12°F or more apart, nearly all mild nights in Alaska or mountain towns, and none looked like a broken reading. Rain and snow were not compared with neighbors.
- Test: `tests/test-country.cjs`, `tests/test-digest.cjs`. Browser checks at phone and desktop size.

## Next

- The roadmap's next step for this pipeline is short city pages.

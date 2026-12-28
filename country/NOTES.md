# The whole country, each night: development notes

Roadmap item 6. The user asked for it on 2026-12-28. A short summary is in [HANDOFF.md](../HANDOFF.md).

## What it does

- **Page** `country/`, the second half of What stands out. A switch at the top of both pages moves between Archive stations (`digest/`) and U.S. cities. A map and a list rank each city against its own official record for the last 7 days, the last 30 days and the year so far, by temperature, precipitation or snow. A region picker zooms the map and shortens the list. Tapping a city, or finding it by name, shows all three measures with the record it is measured against. Cities in the archive link to their station pages. Choices are kept in the address.
- **Nightly step** `nightly.cjs` writes `data/country/ranks.json`, about 250 KB. The records come from the shared store.
- **`map.json`** holds the cities, their places on the map and the state outlines. `python3 tools/country-cities.py` rebuilds it. Run it only when NOAA adds or drops a city.

## Choices

- **Cities.** All 417 ThreadEx area series (IDs ending in `thr`) in the 50 states and Washington, D.C. The roadmap example had 343 in the lower 48. Those in Puerto Rico and Guam are left out because the map has no place for them.
- **50 years.** A city needs 50 comparable years for a measure to be ranked, as in the roadmap example. On 2026-12-28 that ranked 388 of the 417: 383 by temperature, 378 by precipitation and 253 by snow over 30 days. Snow has fewer cities because many southern and automated stations do not report it. Missing snow is never counted as zero.
- **Same ranks as the archive page.** `digest.js` now exports the pieces both use: `stretch`, `lastDay`, `typical`, `plan` and `own`. Portland, Maine still differs (87 years on the archive page, 153 here) because that page uses the airport's record.
- **Unfinished days.** A day counts only once it has ended by local standard time. The build runs at 08:23 UTC, before midnight in Alaska and Hawaii, so those cities usually stop a day earlier and say so.
- **Values many years share**, such as no snow, are drawn as "In between" and listed last.
- **Bad nights.** If fewer than half of the cities can be ranked, the step fails and the last good file stays.

## Evidence, 2026-12-28

- Boston, Phoenix, Grand Forks, Minneapolis, Atlanta, Omaha and Wilmington, N.C. were recounted in separate code from fresh ACIS downloads. All ranks and values for 7 and 30 days matched.
- Each city's departure was compared with its five nearest neighbors. The few that stood apart are mountain, desert or far northern places. None looked like a broken record.
- Test: `tests/test-country.cjs`. Browser checks at phone and desktop size.

## Next

- The home page and search box link to What stands out, not to this page directly. Add a link in `index.html` once the Portsmouth snow and check-up changes there are merged.
- The roadmap's next steps for this pipeline are a national weekly digest and short city pages.

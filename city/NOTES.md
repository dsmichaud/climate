# City pages: development notes

The user approved this roadmap step on 2026-12-29. A short summary is in [HANDOFF.md](../HANDOFF.md).

## What it does

- **Page** `city/?city=BOSthr`: ranks for 7 days, 30 days and the year, the past twelve months against the record and normal ranges, records for any date, normals by month, and records for each month and the year. The city card on `country/` links here.
- **Nightly step** `nightly.cjs` writes one file of about 30 KB for each of 415 cities to `data/city/`, 13 MB in all. It takes about a minute. The records come from the shared store. Ranks are read from `data/country/ranks.json`, so the two pages always agree.
- **`normals.json.gz`** holds NOAA's official 1991–2020 normals for 414 cities. `python3 tools/city-normals.py` rebuilds it. Run it only when the list of cities changes or NOAA issues new normals.

## Choices

- **All cities with a record**, not only the ranked ones. Woodruff and Ware Shoals, S.C. have no temperatures and get no page. A series that has stopped keeps its page, and the page says so.
- **Official normals** in the table and chart, because they are the published figures. The ranks keep the plain average they already used, so the two can differ by a few tenths.
- **Missing days.** A month may miss 3 days and a year 10. A low total can come from missing days, so the driest months need every day and the driest years all but 3.
- **Doubtful readings.** NOAA's records hold some errors, such as a low of 5°F at Skagway on 1962-06-19 when Juneau had 48. A monthly or all-time high or low is marked when it beats the next by 6°F or more and its departure from normal is at least 18°F beyond each of the nearest cities (three to five of them, within three days). It is kept, not removed. On 2026-12-29 that marked 19 readings. A few may be real, such as Kotzebue's −58 on 1930-03-16. Rain and snow are not checked.
- **Snow on the ground** comes from the same series. Rules and the errors they remove are in [depth/README.md](../depth/README.md), "Region pages and city pages".

## Evidence, 2026-12-29

- Boston, Phoenix, Minneapolis, Anchorage, Miami, Denver, Grand Forks and Austin were recounted in separate Python from fresh ACIS downloads: about 36,800 comparisons, no differences.
- Test: `tests/test-city.cjs`. Browser checks at phone and desktop size, in °F and °C.

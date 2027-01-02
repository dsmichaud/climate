# Snow by winter

Snowfall for every U.S. and Canadian airport where it snows, from the airport itself and, where it did not measure, from the observers around it. `pick.cjs` chooses the observers (the user asked on 2026-12-31 not to have to). Six airports keep the observers picked by hand: Portsmouth (KPSM), Rochester (KDAW), Sanford (KSFM), Plymouth (K1P1), Beverly (KBVY) and Lebanon (KLEB). The user approved Portsmouth on 2026-12-28 and the other five on 2026-12-29.

## How observers are chosen

`.github/workflows/snow.yml` runs this each day and stores the results in the bucket under `snow/`; `worker/` hands them out.

1. `fetch.py` reads the daily snowfall of about 80,000 U.S. and Canadian observers since July 1930 from NOAA's GHCN-Daily on Amazon, without values that failed NOAA's checks. `python3 snow/fetch.py STORE SNWD` reads snow depth.
2. `airports.cjs` lists the U.S. and Canadian airports and finds NOAA's ID for each one's own record.
3. `build.cjs` runs `pick.cjs` for each airport and writes `ID.json.gz`, `index.json` and `report.json`.

**Checking a winter against its neighbors** (`Store.check`). Up to 20 observers within 40 miles and 1,500 ft of height who share at least five winters. Each observer gets a usual level and each winter a regional one, fitted by medians, so places that always get more or less snow are not faulted for it. A winter is refused when

- its total is more than 1.5 times too high or too low (and by over 6 in) for that observer (`total`),
- it shows nothing in storms that brought its neighbors 3 in or more, adding up to over 15% of the winter (`storms`),
- it belongs to five winters in a row that average more than 25% off (`drift`), or
- it is all zeros from an observer once caught sending zeros through snow, with nobody to check it (`zeros`).

With fewer than two neighbors a winter cannot be checked. It is used only if nothing checked is about as good.

**Choosing.** A mile costs 1, 50 ft of height costs 1, and a usual difference from the airport's own snowfall of 10% costs about 5. Nobody over 35 is used. An observer who usually differs from the main one costs more, by the same scale. The set of up to six that costs least over all winters wins; recent winters count double. An observer already in use stays unless another is clearly better (`stay`).

**The airport's own winters** stay, even when they differ from the neighbors, unless they show less than half of what the neighbors imply. Those are filled, or left out if nobody can fill them.

**On the site.** `SnowHistory.fill` loads the file with the station, and `DailyEvidence.combine` puts the days in with `snowKind` 3. Records, climate, history and storms then use them, and ranks compare with the same mix of winters (`series`), not the airport's few alone. An area's long record, as at Denver, is still preferred for ranks. The place is named beside the amount, one line on the page lists the observers, and those days are left out of snow-to-liquid ratios. Blank days stay blank.

**On Region** (2027-01-02, at the user's request). A day or event, its ranks and the average snowfall use the same amounts. They came from IEM's daily summaries before, which have no snowfall before late 2001, almost none in 2009, 2010 and 2012, little in 2013 to 2016, and since then only at airports with a climate report. `build.cjs` also writes `winters/YEAR.json.gz` (every airport's days of one winter, by the year it ends) and `winters/all.json.gz` (every full winter's total), so the page reads one file, not hundreds. The six picked by hand are read from their own files. A total is blank when its gaps could hide more than half an inch or a tenth of it, or when its last days are not in yet. Airports in no file, where it hardly ever snows, keep the daily summaries.

**Against the six picked by hand** (2026-12-31): the median winter is the same at all six. It found Greenland for Portsmouth, refused Durham's 2014-15 and most of the 1990s, and Hanover's 2004-05, as the hand check had. It differs most at Plymouth in the 1950s (West Rumney, which the hand check distrusted) and at Rochester in 2014-19 (Durham in place of Sanford).

**Results** (2026-12-31, 2,938 airports): 1,817 filled, 109 complete on their own, 794 where the average winter is under an inch, 165 with nobody in most of the last ten winters, 53 with nobody at all. Of the last two groups 123 are in Alaska and most of the rest are passes, ranges and remote valleys in the West. `report.json` lists them.

**Canada** (added 2027-01-01, 626 airports, same rules). The airports' own numbers come from `canada/stations.json`, old and new joined. 221 filled, 53 complete on their own, 27 where the average winter is under an inch, 295 with nobody in most of the last ten winters, 30 with nobody at all. Most staffed airports stopped measuring snowfall between 2000 and 2015, and observers are sparse. Among the gaps are North Bay, Whitehorse, Iqaluit, Timmins, Fort McMurray, Medicine Hat and Sept-Îles. As the user decided for the U.S., those winters stay blank.

## Files

- `snow.js`: the observers (`STATIONS`), the rules, and the reader the pages use. Loaded by this page and by `index.html`.
- `nightly.cjs`: writes `data/snow/ID.json` (43 to 95 KB each) from the store of daily records.
- `index.html`, `app.js`: the page, with a station picker. What a reader should know about one station's observers is in `NOTES` in `app.js`.
- In the main `index.html`: `fillSnow` fills every `[data-snowfall]` spot on those stations' history, month, day and climate pages. The place is always named.

## Rules

- A winter runs July to June and goes to the first observer in the list who measured all of it. Amounts are never mixed or adjusted. The list is nearest first unless a farther observer is clearly better (reasons below).
- Ranks are within one observer's own winters, and need ten full ones. So do averages. "The most since" looks at all of that observer's winters, also those shown from someone closer.
- `lead` is the observer whose average describes the place. A line about another observer's month or winter uses that observer's own average or none.
- Some observers send their reports monthly. When the latest is over two weeks old, the page says "through" that date.
- This winter so far comes from the first observer who reported in the last ten days and has nothing much missing, so it can change during a winter.
- A blank is no snow when the observer measured 0.00 that day, or when both official neighbors (`near`) had under 0.1 in. Other blanks are gaps.
- A winter is ranked when the gaps could hide no more than a tenth of its total (or 1 in), going by the average at the two neighbors, and no more than five days cannot be judged. It is left out when a third or more could be missing.
- Records start where the official neighbors do (1936 to 1944), because older blanks cannot be judged.
- `skip` leaves out a winter that the observers around it contradict.

## Portsmouth

| Observer | ID | Winters used |
|---|---|---|
| Pease | KPSM | 1956–57 to 1967–68, 1969–70 |
| Portsmouth volunteer | USC00276980 | 1954–55, 1955–56, 1968–69, 1970–71 to 1972–73 |
| Greenland volunteer | USC00273626 | 1973–74 on, except 2014–15 |
| North Hampton volunteer | USC00276070 | 2014–15 |

- **Greenland's blanks in 2010–11, 2011–12 and 2012–13 are dry days.** The observer entered snowfall on days with snow and mostly left the rest blank. On nearly every blank day the same observer measured 0.00 in of precipitation. The totals (77.5, 33.0, 81.6) agree with Epping, Eliot and North Hampton (67, 71 and 85; 29, 22 and 24; 78, 67 and 73, November to April).
- 2014–15 has no Greenland reports from late November on. North Hampton measured 115.6 in, the most of any winter here. Eliot had 106.9.
- 1973–74 is shown but not ranked: Greenland's April 1974 is missing and Concord and Portland had 3.9 and 8.3 in.
- Over 12 winters that both measured, Pease averaged 69.5 in and the Portsmouth volunteer 68.0. Over 19, Greenland averaged 56.6 and North Hampton 54.2.
- Greenland's low totals from 2018 on are not a fault: Eliot, North Hampton and Haverhill fell with it.

## The other five (checked 2026-12-29)

Miles are from the airport. "Lead" gives the averages.

| Airport | Observers, in order | Winters |
|---|---|---|
| Rochester | Rochester 2.9 mi (lead), Durham 9.9, Dover 4.4, North Berwick 4.6, Barrington 5.6, Sanford 14.1 | 80 since 1943–44 |
| Sanford | Sanford 5.7, Cape Neddick 12.2 (lead), Rochester 15.2 | 62 since 1953–54 |
| Plymouth | Plymouth 5.2 (lead), earlier Plymouth 4.1, Campton 7.8, Bristol 12.7, Wentworth 10.1 | 86 since 1940–41 |
| Beverly | Middleton 5.3 (lead), Peabody 4.9, Ipswich 6.1, Boxford 5.0 | 91 since 1935–36 |
| Lebanon | the airport to 1988–89, Hanover 5.5 (lead), Woodstock 10.2 | 85 since 1941–42 |

- **Rochester.** The volunteer there stopped in 2012. The CoCoRaHS volunteers nearby miss days in many winters, so six winters come from Sanford, 58.3 in against Dover's 50.8 over five shared winters. Durham is used only to 1988–89: its 2014–15 total (46.5) is about half of everyone else's.
- **Sanford.** Nobody close enough measured 1974–75 or 1979–80 to 1988–89. The volunteer has only 12 usable winters in 1991 to 2020, so Cape Neddick leads (62.4 and 59.9 in over 15 shared winters). Kennebunkport is as close but on the shore and about a fifth lower, so Rochester fills the 1990s. 2025–26 is skipped: 54.0 in with many blanks, against 66 to 78 at six observers around it.
- **Plymouth.** Rumney is closer than Campton but had about twice as much as everyone else in several 1950s winters. Campton matches Plymouth (80.3 and 81.9 in over 8). Bristol comes before Wentworth because it has every winter since 2009–10.
- **Beverly.** Middleton and Peabody agree (43.3 and 45.1 in over 14).
- **Lebanon.** The airport and Hanover agree (74.0 and 72.2 in over 30). Hanover's 2004–05 is skipped: it reported no snow in two storms that brought 3 in or more to both Woodstock and Union Village Dam. After 2010 it misses days in most winters. Woodstock is snowier than the airport (83.1 and 70.9 over 28).
- Two checks on every winter used: its total beside the other observers within about 20 miles, and storms where two of them had 3 in or more and this one under half an inch. What stayed in after a look: Lebanon airport 1956–57 (54.0, others 66 to 88) and Hanover 2005–06 (33.1, others 48 and 58).

## Checks

- Averages are for winters that began in 1991 to 2020, where that observer measured them. The page gives the number when it is under 25.
- When the averaging years hold no measured snowfall at all, the climate pages use the gauge estimate. Before, Pease's showed "undefined" as the snowiest month.
- Tests: `tests/test-snow.cjs`, `tests/test-snow-pick.cjs`.

## To add a station

Nothing to do for a U.S. airport on the site's list. To pick by hand instead, add it to `STATIONS`, with notes in `NOTES` if a reader needs them, and update the count in `app.js` and the menu line in `index.html`. The page has six colors, so no more than six observers. Compare its winters with other observers first.

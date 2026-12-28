# Snow by winter

Snowfall for a station whose own record has gaps, from the observers around it. Portsmouth (KPSM) is the only one so far. The user approved the idea on 2026-12-28 as item 3 of the "Station Climate next steps" roadmap.

## Files

- `snow.js`: the observers (`STATIONS`), the rules, and the reader the pages use. Loaded by this page and by `index.html`.
- `nightly.cjs`: writes `data/snow/KPSM.json` (56 KB) from the store of daily records.
- `index.html`, `app.js`: the page.
- In the main `index.html`: `fillSnow` fills every `[data-snowfall]` spot on Pease's history, month, day and climate pages. The place is always named.

## Which observer has which winter

The first in this list who measured the whole winter (July to June). Amounts are never mixed or adjusted.

| Observer | ID | Winters used |
|---|---|---|
| Pease | KPSM | 1956–57 to 1967–68, 1969–70 |
| Portsmouth volunteer | USC00276980 | 1954–55, 1955–56, 1968–69, 1970–71 to 1972–73 |
| Greenland volunteer | USC00273626 | 1973–74 on, except 2014–15 |
| North Hampton volunteer | USC00276070 | 2014–15 |

Ranks are within one observer's own winters.

## Blank days

- **Greenland's blanks in 2010–11, 2011–12 and 2012–13 are dry days.** The observer entered snowfall on days with snow and mostly left the rest blank. On nearly every blank day the same observer measured 0.00 in of precipitation. The totals (77.5, 33.0, 81.6) agree with Epping, Eliot and North Hampton (67, 71 and 85; 29, 22 and 24; 78, 67 and 73, November to April).
- So a blank is no snow when the observer measured 0.00 that day, or when Concord and Portland both had under 0.1 in. Other blanks are gaps.
- A winter is ranked when the gaps could hide no more than a tenth of its total (or 1 in), going by the average at Concord and Portland, and no more than five days cannot be judged.
- 2014–15 has no Greenland reports from late November on. North Hampton measured 115.6 in, the most of any winter here. Eliot had 106.9.
- 1973–74 is shown but not ranked: Greenland's April 1974 is missing and Concord and Portland had 3.9 and 8.3 in.

## Checks

- Over 12 winters that both measured, Pease averaged 69.5 in and the Portsmouth volunteer 68.0. Over 19, Greenland averaged 56.6 and North Hampton 54.2.
- Greenland's low totals from 2018 on are not a fault: Eliot, North Hampton and Haverhill fell with it.
- Averages are for winters that began in 1991 to 2020 and leave out 2014–15.
- When the averaging years hold no measured snowfall at all, the climate pages use the gauge estimate. Before, Pease's showed "undefined" as the snowiest month.
- Tests: `tests/test-snow.cjs`.

## Next

After the merge, check that `data/nightly.json` lists `snow` with `ok: true` and that the page and Pease's January page show Greenland's figures. To add a station, add it to `STATIONS`; the page then needs a station picker and words that do not assume Pease.

# Snow by winter

Snowfall for airports whose own record has gaps, from the observers around them: Portsmouth (KPSM), Rochester (KDAW), Sanford (KSFM), Plymouth (K1P1), Beverly (KBVY) and Lebanon (KLEB). The user approved Portsmouth on 2026-12-28 and the other five on 2026-12-29.

## Files

- `snow.js`: the observers (`STATIONS`), the rules, and the reader the pages use. Loaded by this page and by `index.html`.
- `nightly.cjs`: writes `data/snow/ID.json` (43 to 95 KB each) from the store of daily records.
- `index.html`, `app.js`: the page, with a station picker. What a reader should know about one station's observers is in `NOTES` in `app.js`.
- In the main `index.html`: `fillSnow` fills every `[data-snowfall]` spot on those stations' history, month, day and climate pages. The place is always named.

## Rules

- A winter runs July to June and goes to the first observer in the list who measured all of it. Amounts are never mixed or adjusted. The list is nearest first unless a farther observer is clearly better (reasons below).
- Ranks are within one observer's own winters, and need ten full ones. So do averages. "The most since" looks at all of that observer's winters, also those shown from someone closer.
- `lead` is the observer whose average describes the place. A line about another observer's month or winter uses that observer's own average or none.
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
- Tests: `tests/test-snow.cjs`.

## To add a station

Add it to `STATIONS`, with notes in `NOTES` if a reader needs them, and update the count in `app.js` and the menu line in `index.html`. The page has six colors, so no more than six observers. Compare its winters with other observers first.

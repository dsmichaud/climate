# Snow on the ground

Snow depth for every station on the site, worldwide where anyone measures it. `plan-XX.json` says who measured it, for stations whose ID starts with XX. The depths themselves are not stored here. The page asks NOAA for them.

## Where a day's depth comes from

`DailyEvidence.combine` in `index.html` takes, in order:

1. the observer the plan names for that winter (`SnowDepth.filler`),
2. the station's own daily record, unless the plan refuses that winter,
3. the station's own hourly reports: `AJ1` in NOAA's ISD, `snow_depth` in GHCNh, and the sixth value of our SYNOP feed. The day takes the middle value. GHCNh's source 395 is skipped because it writes 0 all year.

A winter runs July to June and is named for its spring (calendar years in the south). It comes whole from one observer, never mixed. Its blank days stay blank.

`g.sdKind` holds the source of each day: 1 the station, 2 taken as bare ground, 3 an observer, 4 hourly reports.

**Checks on each day** (`SnowDepth.clean`). A one-day jump of 12 in or more to at least double, which the days around it and the snowfall do not support, is left out. So is a one-day drop between two deep days.

**Blanks that mean bare ground** (`SnowDepth.bare`). Many countries send a depth only while snow lies. In years when under 5% of a station's reports are zeros, a blank is taken as 0 if the nearest reports on both sides are 2 in or less. A blank beside deeper snow stays missing.

## How observers are chosen

    node snow/airports.cjs AIRPORTS.json
    python3 tools/snow-depth-sources.py STORE AIRPORTS.json

This takes about 5 minutes once 700 MB of NOAA's GHCN-Daily is downloaded. Run it each summer and when stations are added, then raise `V` in `snow-depth.js` and `region-depth.js`.

**Distance.** Up to 25 miles. A mile costs 1, 50 ft of height costs 1, and a usual difference in depth from the station's own winters costs more. Nobody over 35 is used. At most five observers fill a station, and each has to add enough winters to be worth it. Recent winters count more.

**Checking a winter.** It needs a depth on 60% of the days from November to April. Each observer gets a usual level and each winter a regional one, fitted by medians over up to 15 neighbors within 30 miles. An observer's winter is not used when its average depth is more than three times too deep or too shallow, by over 2 in. A winter with fewer than two neighbors to check it costs more.

**The station's own winters** stay unless they cannot be right:

- the deepest day is below the average day the neighbors imply, or
- the station was caught sending zeros through snow: at least 80% of the snowy winters within three years show under 1 in. Its all-zero winters within five years go too.

About 25 stations lose winters this way, most of them automated airports that sent 0 all winter from 2012 to 2020, such as Morrisville, Springfield and St. Johnsbury, Vermont.

The current winter is open-ended (9999). It is given only to observers who still report.

## Format

    "KPSM": {"s": [["USC00273626", "Greenland", 3.9, [[1975, 2011], [2013, 2014]]], ...], "x": [[2012, 2019]]}

`s` is NOAA's ID, the place, miles away and the winters it fills. `x` is the station's own refused winters. `o`, in the U.S. and Canada, is NOAA's ID for the station's own depth. A station with no entry has only its own depth, or none.

`winters.json` holds the last 35 whole winters at U.S. and Canadian airports: for each station, days with 1 in or more, and ten times the average depth from December to February. Other countries' data may not be copied here, so those are added up in the browser.

## Region pages and city pages

`region-depth.js` serves the Region pages.

- **A day or event** asks NOAA for all the observers of that winter at once, with four days on each side for the checks. It shows the deepest day of the period, and the days before and after. Other measures do not wait for it.
- **Climate averages** need 60% of the winters. Outside the U.S. and Canada the nearest 40 stations are read one by one.

**City pages** (`ground` in `city/nightly.cjs`) use only the city's own official series, like the rest of the page. Averages use the latest 30 complete winters, and at least ten. Boston's end in 2004. A depth over all the snow that fell since summer is an error and is left out (Spencer, Iowa, had 195 in). So is a winter that shows bare ground after most of its big snowfalls.

## What the pages show

- Averages need ten complete winters (a depth on 90% of cold days) within the averaging years. Records use every winter loaded.
- Depth is hidden where it has never reached 1 in.
- An observer more than 2 miles away is named beside the value and in one line on the page.

## Results (2026-12-31)

| | Filled or own record, still reporting | Older winters only | Nobody | Never an inch |
|---|---|---|---|---|
| U.S. airports | 2,285 | 283 | 98 | 272 |
| Canadian airports | 481 | 138 | 51 | 0 |
| Other airports | 480 | 420 | 2,572 | 130 |
| WMO stations | 1,809 | 139 | 2,313 | 80 |

This counts NOAA's daily records only. Hourly reports add depth at more stations abroad. "Nobody" includes many tropical stations. Most U.S. gaps where it snows are in Alaska and remote parts of the West.

Known limits: abroad, observers are often more than 25 miles apart. An observer and all the neighbors can share a fault. A depth in a mountain valley can differ a lot from one 10 miles away.

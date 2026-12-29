# KMWN Mount Washington: entry check

**Settle first.** 1 thing to settle before it joins. Checked 2026-12-27 by `tools/entry-check.cjs`.

## To settle

- Highs are often 5°F or more from NOAA's own daily record: 2026 (23 of 355 days).

## Good to know

- Highs moved +1.5°F against nearby airports around December 1967 (7 of 8 agree).
- Highs moved −1.7°F against nearby airports around June 1973 (5 of 5 agree).
- Highs were 5°F or more off for two weeks or longer in 1951 to 1970, 1972 to 1997, 1999 to 2015, 2017 to 2025. This station wanders that much in those seasons, so it was probably weather.
- Lows were 5°F or more off for two weeks or longer in 1951 to 1997, 2000 to 2026. This station wanders that much in those seasons, so it was probably weather.
- Rain was far from the nearby airports' for three months or longer in 1951. Rain is patchy enough here that it was probably weather.
- Wet days that no airport nearby saw, usually local storms: 1973-03-19 (3.43 in), 1978-03-22 (3.7 in), 1981-02-20 (4.92 in), 1981-02-21 (3.31 in), 1984-04-05 (8.19 in), 1997-05-07 (3.75 in), 1997-05-22 (3.02 in), 1999-03-22 (6.03 in), 3 more.
- No airport is near its height, so it was compared with airports far below. Only a large fault would show.
- Fewer than 18 hourly temperatures a day in 1972 to 1994, 2001 to 2010, 2012 to 2022, so hourly pages will have holes.
- The quality rules set aside 100 or more hourly values in 1996 (116, mostly wind), 2000 (132, mostly visibility), 2007 (107, mostly visibility), 2008 (100, mostly visibility), 2009 (107, mostly visibility), 2011 (392, mostly visibility), 2014 (123, mostly visibility), 2015 (161, mostly visibility), 2016 (166, mostly visibility), 2017 (136, mostly visibility), 2018 (126, mostly visibility), 2019 (156, mostly visibility), 2021 (101, mostly visibility), 2022 (242, mostly visibility), 2023 (490, mostly visibility), 2024 (490, mostly visibility), 2025 (567, mostly visibility), 2026 (685, mostly visibility).

## What was checked

| | First day | Full years* | Months judged | From |
| --- | --- | --- | --- | --- |
| Highs | 1948-01-01 | 79 | 876 | 1951-07 |
| Lows | 1948-01-01 | 79 | 876 | 1951-07 |
| Rain | 1948-01-01 | 79 | 945 | |

*At least 90% of days. A drift needs about three and a half years of earlier readings before it can be seen.

Longest gaps in the highs: none over 30 days.

Compared with airports far below it: KLEB (67 mi), KMPV (63 mi), KBTV (92 mi), KAUG (75 mi), KCON (74 mi), KBED (125 mi), KGNR (119 mi), KPWM (66 mi), KMHT (93 mi), KNHZ (73 mi), KPBG (110 mi), KPSM (86 mi), KBGR (128 mi), KFIT (121 mi), KPLB (113 mi), KGYX (58 mi), KAFN (107 mi), KVSF (88 mi), KBML (22 mi), KRUT (97 mi), KSFM (67 mi), KWVL (83 mi), KMVL (67 mi).

## Checked by hand

2026-12-29. Not settled. The quality rules need an exception first.

- **Real summit winds would be hidden.** `quality.js` sets aside sustained winds above 100 mph and gusts above 150 mph. The hourly file has 564 hours above 100 mph (1972 to 2026). They need a limit of their own for this station, as the South Pole has for cold.
- **Visibility of 100 miles or more would be hidden too:** 4,861 hours at 100 miles and 7,183 at 110 to 130, which the summit can see on a clear day.
- **2026 highs:** all 25 days that differ from NOAA by 5°F or more are since November 1. The site shows the reports' own figures. NOAA's look like a day that ends at another hour, for example 37 on November 24 when the reports reached 16. Look again in January, when NOAA's figures are final.
- The hourly gauge reads zero all year in eight years, and those are already blanked. Daily totals come from NOAA.
- Most years before 2023 have only a few reports a day, so hourly pages will be thin.

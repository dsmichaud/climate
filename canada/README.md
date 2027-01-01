# Canadian rain and snow

The site's Canadian airports come from IEM, whose reports have no precipitation for staffed airports (it writes 0.00, rain or not) and no snowfall. This folder adds Environment Canada's own records. The user asked for it on 2026-12-31 and approved the plan on 2027-01-01: each airport gets its nearest automatic gauge, and a gauge away from the airport is named.

## Files

- `stations.py` writes `stations.json`: for each airport, the numbers of its own daily record and the hourly stations within 25 km. Run it each summer and when Canadian stations are added.
- `build.py` runs each day in `.github/workflows/canada.yml` and writes one file an airport to the storage bucket under `canada/`. `worker/` hands those out. The gauges' own hours are kept in `canada/state/`, so only the first run is long (about an hour).
- `../canada.js` reads a file for the pages. It also asks Environment Canada for the hours since.
- `report.json`, in the bucket only, lists what each airport got and every value taken out.

## Hourly precipitation

From Environment Canada's `climate-hourly`. An amount belongs to the hour that ends at its time.

- **Who has it.** Only automatic stations. Staffed airports send six-hour totals. Most gauges start between 2003 and 2012, and the gauges of NAV Canada at Halifax, Moncton and others in 2020 to 2025.
- **Which gauge.** The nearest within 25 km and 150 m of height that reported four hours in five, month by month. A gauge within 3 km counts as the airport's.
- **False hours.** Some gauges send single hours of 600 to 1,000 mm, in dry weather too. Out go: hours over 150 mm; hours of 25 mm or more when the official day had under 60% of that (with no official total: over 50 mm from May to October, over 25 mm in other months); whole days far wetter (over three times and 15 mm) or drier (under a quarter of 15 mm or more) than the official total; and months with more than ten false hours, or whose days add up to under half or over 1.6 times the official ones, or to nothing in a month with 10 mm; and years under 0.6 or over 1.6 times. A gauge's own daily total cannot show that it misses rain, so each gauge at an airport is also compared with the airport's other records, and is not used after two such years in a row if the other record then ends. Entrance Island near Nanaimo, for one, read about half of its official total from 2020 to 2023.
  In the first full run this took out about 65,000 hours, most from a dozen broken gauges. What is left comes to 0.99 of the official totals at the middle airport, and to between 0.90 and 1.08 at nine in ten of 427.
- **Days.** Environment Canada's day ends at 06 UTC. Hours summed that way matched the official total on all 359 days of 2025 at Calgary and all 354 at Winnipeg. The pages sum hours by local calendar day, so an evening storm can fall on different dates.
- **Today.** `swob-realtime`, which has no official total to check against, so hours over 50 mm are left out.

## Daily record

Highs, lows, precipitation, snowfall and depth from NOAA's GHCN-Daily, which copies Environment Canada's values (equal on every day compared at five airports, winter 2025-26), and from Environment Canada for the last days, which NOAA gets about four days later. Airports got new station numbers, mostly between 2011 and 2013. Each month of each element comes whole from one number: the first with nine days in ten, else the fullest. The record goes back as far as the numbers do, often before the hourly reports, and the pages rank days, months and years against all of it (`fromDaily` in `history-ranks.js`).

Missing snowfall winters are filled from observers nearby by `snow/` with the same rules as in the U.S. Snow depth comes from `depth/`.

## Credit

The Data Servers End-use Licence allows reuse with a credit, which Data and methods shows: https://eccc-msc.github.io/open-data/licence/readme_en/

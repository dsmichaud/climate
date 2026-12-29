# Record periods and comparison sources

Checked December 24, 2026. Report links open the latest NWS daily summary. The start years below come from the December 23 summaries. “Unverified” means no recent daily report was returned for that airport code and office. It makes no claim about other climate sites in town.

| Airport | Expected GHCN ID | NWS report | General start year | ACIS reference |
|---|---|---|---|---|
| K1P1 | USW00064773 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=1P1&product=CLI&format=txt&version=1&glossary=0) | Unverified | No ACIS daily data |
| KALB | USW00014735 | [ALY](https://forecast.weather.gov/product.php?site=ALY&issuedby=ALB&product=CLI&format=txt&version=1&glossary=0) | 1874 | ALBthr |
| KBOI | USW00024131 | [BOI](https://forecast.weather.gov/product.php?site=BOI&issuedby=BOI&product=CLI&format=txt&version=1&glossary=0) | 1875 | BOIthr |
| KBOS | USW00014739 | [BOX](https://forecast.weather.gov/product.php?site=BOX&issuedby=BOS&product=CLI&format=txt&version=1&glossary=0) | 1872 | BOSthr |
| KBTV | USW00014742 | [BTV](https://forecast.weather.gov/product.php?site=BTV&issuedby=BTV&product=CLI&format=txt&version=1&glossary=0) | 1884 | BTVthr |
| KBVY | USW00054733 | [BOX](https://forecast.weather.gov/product.php?site=BOX&issuedby=BVY&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |
| KCON | USW00014745 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=CON&product=CLI&format=txt&version=1&glossary=0) | 1868 | CONthr |
| KDAW | USW00054791 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=DAW&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |
| KDEN | USW00003017 | [BOU](https://forecast.weather.gov/product.php?site=BOU&issuedby=DEN&product=CLI&format=txt&version=1&glossary=0) | 1872 | DENthr |
| KGSP | USW00003870 | [GSP](https://forecast.weather.gov/product.php?site=GSP&issuedby=GSP&product=CLI&format=txt&version=1&glossary=0) | 1884 | GSPthr |
| KLEB | USW00094765 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=LEB&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |
| KMDW | USW00014819 | [LOT](https://forecast.weather.gov/product.php?site=LOT&issuedby=MDW&product=CLI&format=txt&version=1&glossary=0) | 1928 | KMDW and USC00111577 separately |
| KMHT | USW00014710 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=MHT&product=CLI&format=txt&version=1&glossary=0) | 1885 | MHTthr |
| KMIA | USW00012839 | [MFL](https://forecast.weather.gov/product.php?site=MFL&issuedby=MIA&product=CLI&format=txt&version=1&glossary=0) | 1895 | MIAthr |
| KMLB | USW00012838 | [MLB](https://forecast.weather.gov/product.php?site=MLB&issuedby=MLB&product=CLI&format=txt&version=1&glossary=0) | 1939 | MLBthr |
| KORH | USW00094746 | [BOX](https://forecast.weather.gov/product.php?site=BOX&issuedby=ORH&product=CLI&format=txt&version=1&glossary=0) | 1892 | ORHthr |
| KPHX | USW00023183 | [PSR](https://forecast.weather.gov/product.php?site=PSR&issuedby=PHX&product=CLI&format=txt&version=1&glossary=0) | 1895 | PHXthr |
| KPSM | USW00004743 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=PSM&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |
| KPWM | USW00014764 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=PWM&product=CLI&format=txt&version=1&glossary=0) | 1941 | PWMthr |
| KSFM | USW00064709 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=SFM&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |

## What each source measures

**Graph records** on 30-day, monthly, calendar-year and seasonal graphs defaults to **Longest available**. For each of the daily high, low, precipitation and snowfall fields the site selects the series with the most years containing observations. The number of observed days breaks ties, followed by area, ACIS airport, NOAA airport, IEM and loaded station in that order. Warmest lows use the low series and coldest highs use the high series. Years with partial data count once. No series are spliced.

**Full airport history** restricts the choice to the complete airport daily files. **NWS area** selects the corresponding ACIS area when mapped. **Loaded** limits records to the station years in the page header. The URL parameters records=auto, records=airport, records=area and records=loaded can set the initial choice. An unavailable area option reverts to automatic selection. Airport identifiers can span location changes.

The date range, daily bars, normals, period ranks and accumulations stay fixed. A diamond requires a standing record in the reference file for the plotted date and a matching plotted value at observation precision. Observations that meet or exceed an extreme without a matching record are listed separately. The table includes prior years outside the graph range. Open **Check records** to audit the original loaded-period candidates against another series. The station history, IEM daily summaries and [ACIS](https://data.rcc-acis.org/) are ranked independently. For a threaded comparison, nearby observing locations can contribute to one area history. See the [ThreadEx methodology](https://threadex.rcc-acis.org/help/about.html).

The general year printed on a CLI report is a label. Each measurement may have a different start. For [Portland and Concord](https://www.weather.gov/gyx/climate) the comparison applies the specific starts published by NWS Gray. Portland uses November 1, 1940 for temperatures, January 1, 1871 for precipitation and January 1, 1882 for snowfall. Concord uses September 1, 1868 for temperatures and January 1, 1868 for precipitation and snow. Missing observations remain missing. Other comparisons use available readings and show their first and last dates and intervening years with no readings. An airport record can differ from the official climate record used in a bulletin.

## History ranks and percentiles

Under **Settings → History ranks and percentiles**, the default is **Full period of record**. Switch to **Loaded years only** to limit the comparison to the dates covered by the loaded station. This setting is independent of graph records and normals. Changing it leaves observations, normal departures and hourly graphs intact. The full comparison uses the longest daily series for each field. It can include earlier sites in the same climate area.

[Concord on January 19, 2025](https://dsmichaud.github.io/climate/#/KCON/1991-2026/h/2025/1/19) illustrates why the number of years depends on the field. In the December 2026 archive, 158 January 19 highs and 157 lows qualified in the area record. Both have 36 readings in the 1991–2026 loaded view. The reference comes from a small compressed file built with the record index. No extra hourly archives are required. If it cannot be retrieved, the page identifies the fallback to loaded observations.

Each comparison uses the station value shown for the selected period and one value for each other qualifying year. Daily temperatures tie at whole degrees Fahrenheit. Monthly, yearly and seasonal temperatures use the mean of paired daily highs and lows. The comparison uses the same dates through the end of the displayed period. Complete Februarys include leap day where applicable. A rolling period always uses 30 days ending on the corresponding calendar date, using February 28 in place of February 29 in other years. A single February 29 compares only with other leap days. At least 90% of each window must be reported for each measurement. Precipitation and snow totals sum measured days without filling missing days.

The rank counts from the nearer extreme. Percentiles always increase with value. The smallest and largest values have positions 0 and 100. A tie gets the average percentile of its positions. A comparison needs at least two years. An archive-wide rank does not certify an NWS record.

**Did this date set a record?** shows the observation, its status against earlier years, and the record still standing after later observations. Open **Why might my graph show something different?** to review a discrepancy. **Check archive accuracy** is an optional annual comparison with published reports.

## Validation

For December 23, 2026, compared each available CLI record high, record low, precipitation and snow value and its cited year to ACIS for that calendar date. Excluded missing or unpublished record fields. Of 46 checks across 13 reports, 45 matched the primary comparison. [Midway's cooperative observer](https://www.weather.gov/lot/observation_history) recorded −17°F on December 23, 1983. The airport file has no value that day. Select Midway 3SW to see it. These checks cover one calendar day. They do not certify all dates or secondary extremes such as the warmest low.

At Pease the ACIS airport file had no high or low readings from 1971 through 2024. November 23, 2026 matched the station archive's 68°F high from 1999, a year absent from the ACIS comparison. At Plymouth the ACIS daily request returned no data for either identifier. The site keeps local readings accessible even when a reference series fails.

To repeat a check, request StnData using the listed ACIS identifier, sdate and edate both set to por, elements maxt, mint, pcpn and snow, and metadata name, sids and ll. Verify the series identity before ranking the same month and day across years. Compare against the report's record value and year, including tied years. Never substitute a different station simply because it has a longer record.


## Nightly index

The Pages build requests IEM daily summaries back to 1900 independently of the first hourly year. From July 1996 their highs and lows are replaced by the 6-hour and 24-hour groups in the raw reports, or by NOAA's daily value where a report is missing (`report_extremes.py`). It reads the available NOAA daily file and requests ACIS airport and area data for their full periods. The builder skips the incomplete local day and saves a compressed index per station. Calendar dates keep their own extreme, tied years and the previous record. February 29 has its own entry. Empty amounts, dry days and traces do not earn wet or snow markers. ACIS download failures can use the cached series and are identified in the graph. The browser can calculate the reference from source files if no index exists. Raw histories and compressed indexes stay outside Git.

## Annual comparison

The annual check is below the single-date comparison on daily graphs, individual days and Records. [Concord](https://dsmichaud.github.io/climate/#/KCON/1991-2026/h/2025?audit=1) and [Pease](https://dsmichaud.github.io/climate/#/KPSM/1991-2026/h/2025?audit=1) open with it expanded. Choose a field and a comparison. Select a date to open observations or NWS to read the archived bulletin. The latest complete calendar year is rebuilt nightly, independently of the graph settings. Only a compressed comparison file goes to Pages. Raw reports stay in the build cache.

### December 24, 2026 check of calendar year 2025

Of 4,745 station days across the 13 stations returning reports, 4,723 passed the time and identity checks. The archive had no report on 14 days. Eight products preceded the end of the local standard day, including a Boston bulletin issued four minutes before the cutoff. Early products remain linked for inspection. Neither group contributes to the comparisons. This screen cannot establish whether every remaining report is final.

| Station | Reports used | Records checked | Different value | Same value, different year |
|---|---:|---:|---:|---:|
| KALB | 363 | 1,280 | 7 | 1 |
| KBOI | 364 | 1,285 | 15 | 0 |
| KBOS | 359 | 1,258 | 10 | 0 |
| KBTV | 360 | 1,286 | 21 | 0 |
| KCON | 365 | 1,297 | 6 | 3 |
| KDEN | 365 | 1,095 | 2 | 0 |
| KGSP | 365 | 1,205 | 0 | 2 |
| KMDW | 365 | 1,095 | 535 | 15 |
| KMHT | 363 | 1,089 | 512 | 40 |
| KMIA | 362 | 1,086 | 0 | 0 |
| KMLB | 362 | 1,086 | 547 | 32 |
| KPHX | 365 | 1,094 | 0 | 0 |
| KPWM | 365 | 1,290 | 14 | 4 |
| **Total** | **4,723** | **15,446** | **1,669** | **97** |

The longest available history per field matched 13,680 of 15,446 published records by value and at least one cited year. Results describe this build and can change with archive revisions. Agreement does not certify official records.

- Concord matched on every high, low and precipitation record. All nine differences were snowfall. For example, the [January 4 bulletin](https://mesonet.agron.iastate.edu/api/1/nwstext/202501050902-KGYX-CDUS41-CLICON) gives 17.5 inches in 2003. CONthr gives 13.0 inches in 2018.
- The longer IEM temperature files drove most discrepancies at Manchester, Melbourne and Midway. Manchester has 74 years with highs in IEM and 72 in MHTthr, although the area observations start earlier. Selecting MHTthr in the annual check eliminated all 552 differences there. Selecting MLBthr reduced Melbourne's 579 differences to zero. The ACIS airport comparison reduced Midway's 550 to 278. Its historic 3SW observations were joined later (below). These audit options leave the graph settings unchanged.
- K1P1, KBVY, KDAW, KLEB, KPSM and KSFM returned no matching CLI series. Pease had 43 differences in daily highs and 99 in lows between NOAA and IEM across 365 days. These are readings, independent of record years. Plymouth lacked NOAA daily temperatures and uses IEM for the hourly diagnostic.

### Midway and Concord settled, December 28, 2026

**Midway.** NWS [continued Midway's climate record](https://www.weather.gov/lot/observation_history) at the observer 3 miles southwest (3SW) after January 1980, and airport observations resumed in May 1997. ACIS keeps the two apart, so the airport file has nothing from September 1980 to 1997. `MDW3SW` in `climate-check.js` joins them: 3SW from September 1, 1980 through 2011, the airport otherwise, and either one where the other has no value. The airport still has readings up to September 1, 1980. The end date is a fit, not an NWS statement: 2012 matches the most published records, and precipitation records of the 2000s are 3SW's. Against the 2025 bulletins, records that differ fell from 535 to 41 of 1,095: 4 highs, 18 lows and 19 precipitation amounts. It is now the longest series, so ranks and record markers use it.

**Concord.** The archive is right and is unchanged. The bulletins still print record snowfalls that differ from the daily value NWS itself settled on:

| Date | Bulletin | NOAA daily | Evidence |
|---|---:|---:|---|
| 2003-01-04 | 17.5 | 10.6 | First daily report said 17.5. NWS's monthly summary gives 10.6 as the greatest 24-hour snowfall and 28.0 for the month, which needs 10.6 |
| 2003-12-15 | 9.7 | 3.1 | The month's final total, 33.9, needs 3.1 |
| 2004-12-11 | 7.0 | Trace | High 39, low 36, and that day's own report said 0.0 |
| 2007-12-03 | 7.3 | 7.1 | 7.3 is the month to date; that day's report said 7.1 |
| 2007-12-20 | 11.5 | 10.9 | 11.5 is two days added; that day's report said 10.9 |
| 2000-12-30 | 6.3 | Missing | Not settled. NOAA has no Concord snowfall for December 2000 |

### How to reproduce

1. Retrieve [IEM's parsed daily reports](https://mesonet.agron.iastate.edu/json/cli.py?station=KCON&year=2025) for the airport and year. Validate station, date, issuing office and product identifier. Retain the latest issue per date and check its UTC time against the close of the local standard day. See [NWS Burlington's daily climate product description](https://www.weather.gov/btv/product_descriptions).
2. Select the longest full source per field using the graph ranking rules. The browser's loaded subset is outside this test. Recompute standing records through the previous year. Include the observation year's reading only if that year appears among the published record years. Later years cannot overwrite the earlier comparison. Compare highs and lows to whole °F, precipitation to hundredths of an inch and snowfall to tenths. Require at least one common year since a bulletin may omit some ties. Exclude missing data, missing years, and published zero or trace precipitation and snow records. The report lacks comparable warmest-low and coldest-high columns.
3. Compare observed readings separately with NOAA GHCN-Daily and IEM airport summaries. Skip traces identified as such and missing values. The NOAA file may already have reduced traces to zero.
4. During daylight time, compare hourly temperature extremes for civil midnight to midnight and standard midnight to midnight. Use days with both midnight hours, at least 20 distinct hours in each window, and both midnights on daylight time. Only shifts that change an extreme and have a reference reading appear. For the 13 reporting stations, the standard window alone matched 236 times, the civil window alone 79 times, and neither 138 times. Hourly samples can miss between-report extremes. A difference by itself cannot establish which boundary the source uses.

Run `node tests/test-report-audit.cjs` for deterministic checks. Run `node record-index.cjs <data-directory> <cache-directory>` against an assembled station archive to rebuild the comparison.

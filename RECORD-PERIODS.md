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
| KPHX | USW00023183 | [PSR](https://forecast.weather.gov/product.php?site=PSR&issuedby=PHX&product=CLI&format=txt&version=1&glossary=0) | 1895 | PHXthr |
| KPSM | USW00004743 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=PSM&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |
| KPWM | USW00014764 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=PWM&product=CLI&format=txt&version=1&glossary=0) | 1941 | PWMthr |
| KSFM | USW00064709 | [GYX](https://forecast.weather.gov/product.php?site=GYX&issuedby=SFM&product=CLI&format=txt&version=1&glossary=0) | Unverified | Airport only |

## What each source measures

**Record period** on 30-day, monthly, calendar-year and seasonal graphs defaults to **Longest available**. For each of the daily high, low, precipitation and snowfall fields the site selects the series with the most years containing observations. The number of observed days breaks ties, followed by area, ACIS airport, NOAA airport, IEM and loaded station in that order. Warmest lows use the low series and coldest highs use the high series. Years with partial data count once. No series are spliced.

**Full airport history** restricts the choice to the complete airport daily files. **NWS area** selects the corresponding ACIS area when mapped. **Loaded** limits records to the station years in the page header. The URL parameters records=auto, records=airport, records=area and records=loaded can set the initial choice. An unavailable area option reverts to automatic selection. Airport identifiers can span location changes.

The date range, daily bars, normals, period ranks and accumulations stay fixed. A diamond requires a standing record in the reference file for the plotted date and a matching plotted value at observation precision. Observations that meet or exceed an extreme without a matching record are listed separately. The table includes prior years outside the graph range. Open **Check records** to audit the original loaded-period candidates against another series. The station history, IEM daily summaries and [ACIS](https://data.rcc-acis.org/) are ranked independently. For a threaded comparison, nearby observing locations can contribute to one area history. See the [ThreadEx methodology](https://threadex.rcc-acis.org/help/about.html).

The general year printed on a CLI report is a label. Each measurement may have a different start. For [Portland and Concord](https://www.weather.gov/gyx/climate) the comparison applies the specific starts published by NWS Gray. Portland uses November 1, 1940 for temperatures, January 1, 1871 for precipitation and January 1, 1882 for snowfall. Concord uses September 1, 1868 for temperatures and January 1, 1868 for precipitation and snow. Missing observations remain missing. Other comparisons use available readings and show their first and last dates and intervening years with no readings. An airport record can differ from the official climate record used in a bulletin.

## Validation

For December 23, 2026, compared each available CLI record high, record low, precipitation and snow value and its cited year to ACIS for that calendar date. Excluded missing or unpublished record fields. Of 46 checks across 13 reports, 45 matched the primary comparison. [Midway's cooperative observer](https://www.weather.gov/lot/observation_history) recorded −17°F on December 23, 1983. The airport file has no value that day. Select Midway 3SW to see it. These checks cover one calendar day. They do not certify all dates or secondary extremes such as the warmest low.

At Pease the ACIS airport file had no high or low readings from 1971 through 2024. November 23, 2026 matched the station archive's 68°F high from 1999, a year absent from the ACIS comparison. At Plymouth the ACIS daily request returned no data for either identifier. The site keeps local readings accessible even when a reference series fails.

To repeat a check, request StnData using the listed ACIS identifier, sdate and edate both set to por, elements maxt, mint, pcpn and snow, and metadata name, sids and ll. Verify the series identity before ranking the same month and day across years. Compare against the report's record value and year, including tied years. Never substitute a different station simply because it has a longer record.


## Nightly index

The Pages build requests IEM daily summaries back to 1900 independently of the first hourly year. It reads the available NOAA daily file and requests ACIS airport and area data for their full periods. The builder skips the incomplete local day and saves a compressed index per station. Calendar dates keep their own extreme, tied years and the previous record. February 29 has its own entry. Empty amounts, dry days and traces do not earn wet or snow markers. ACIS download failures can use the cached series and are identified in the graph. The browser can calculate the reference from source files if no index exists. Raw histories and compressed indexes stay outside Git.

# Station Climate development handoff

Updated 2026-12-27 · [Development instructions](AGENTS.md) · [Application guide](README.md)

## Resume here

SYNOP integration implemented. Next validate live Pages and add optional consistency checks, polar recovery and international historical comparisons. The old site queried IEM airports only. The downloaded feed decoded to 35,582 reports, 4,070 current sites at build time and 4,392 over the day before airport deduplication. National, regional and mixed-source Node tests passed. Regional radius queries remain airport-only. Newest matching METAR has priority in Current. Station times use UTC fallback. Mount Washington is included by default in both views.

## Verified baseline

| Component | Evidence | Remaining uncertainty |
| --- | --- | --- |
| Website | [f581fec](https://github.com/dsmichaud/climate/commit/f581fec1ce6b0c3e4c369bdfac342fbfde4ce7e9) added global airport weather, history and leaderboard filters, reconciled Pease extremes and moved audits to More. | Baseline before mixed-source integration. |
| Observation feed | [b5021b8](https://github.com/dsmichaud/climate-data/commit/b5021b8a91033103cc02b7230c89a26e97133723) collected DWD land SYNOP reports. [6a38c9d](https://github.com/dsmichaud/climate-data/commit/6a38c9d112fac85b30512a583d4cbf5e6d22df1b) added US region information and rejected geopotential height groups. [Run 2 passed](https://github.com/dsmichaud/climate-data/actions/runs/52094633531). | Verify ongoing refresh and live consumption separately. |
| Continuity | Added a single handoff and repository instructions. | No weather feature changes in this documentation checkpoint. |

## Active priorities and decisions

### 1. Worldwide observations and leaderboards — integrated, live validation pending

- Determine whether missing SYNOP stations are excluded by source selection, matching, observation age or another filter. Report the cause with examples. Do not assume uniform six-hour reporting.
- Show every leaderboard's observation dates and times in each station's local time. This supersedes Eastern time. Label the zone and test calendar rollover. Keep comparisons aligned by UTC instant.
- Offer an include-SYNOP control for current conditions. State the actual age cutoff and explain differences in reporting cadence. Earlier work mentioned 3 hours for airports and 7 for SYNOP. Verify these before displaying them. Check for double counting at co-located stations.
- Assess a worldwide rolling 24-hour view matching the US and regional views. Include both sources without requiring a SYNOP toggle there. Verify the feed spans the window and disclose gaps in sampling.

### 2. Data quality and extreme stations — diagnosis recovered, fixes unverified

- South Pole (NZSP). Investigate the −80°F cutoff, sparse four-report days and missing IEM decoded temperatures. The earlier investigation reported unambiguous raw METAR temperatures in 206 of 210 blank reports. Reproduce the result, retain missing values for ambiguous reports and test very cold observations and sparse days. Check both station history and leaderboard output.
- Mount Washington (KMWN) should count by default. Provide a quick way to exclude it. The user is open to a broader spatial-outlier control if it serves this purpose. Test whether it actually addresses summit dominance. Preserve valid mountain extremes in the underlying archive.
- Investigate implausible Alaska pressure extremes. Check pressure type, units and elevation before comparing stations. Test same-station spikes and nearby-station consistency separately from the optional display filter. Verify genuine extremes survive and malformed values cannot dominate rankings.

### 4. International climate records and percentiles — open

Confirm historical sources, coverage, station identity and reference periods. Validate records and percentile calculations against station history. Show unavailable results when support is insufficient. A rolling observation feed alone cannot establish a climate record.

### Forecast presentation and deferred scope

Keep Open-Meteo for international forecasts and match the US forecast presentation. Defer the broader priority 5 change. Priority 3 remains undefined pending recovery of the original recommendation. Priority names above are reconstructed from the available discussion.

## Evidence to recheck

The interrupted session reported 35,582 reports and 4,392 matched stations, including 41 in Antarctica and 735 in Russia. These are snapshot figures, not fixed acceptance targets. No local QC edits or passing website tests from that session are assumed.

## Maintenance

At each milestone update the affected sections and the next action above. Include test results, blockers and links to evidence. Replace stale status in place. See [history](https://github.com/dsmichaud/climate/commits/main/HANDOFF.md) for previous checkpoints.

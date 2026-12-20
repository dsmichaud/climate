# Station Climate redesign

Work stays on the redesign branch. Run `python3 -m http.server 8000` from the repository root and open http://localhost:8000/redesign/ with internet access. The prototype reads published data and makes no writes to the data repository.

## Development order

1. Unified navigation and station context
2. Station-centered homepage
3. Visual consistency and mobile refinement
4. Progressive disclosure and advanced controls
5. Favorites, personalization and saved workspaces
6. Consolidated Weather Time Machine
7. Unified historical data explorer

## Using the preview

Today includes conditions, climate context where available, four daily extremes and a seven-day Open-Meteo forecast. Select a day for hourly details. Bookmark a tool card or use Edit shortcuts on Today. Shortcuts follow the selected station. Stars save airports. Both lists stay in this browser on this origin.

Native views share navigation and round temperatures to whole degrees. Percentages below 1% use tenths, with a less-than sign for trace values. Zero displays as 0%. Calculations and rankings retain original values. Links marked ↗ open standalone production tools with their own formats and coverage. Changes made there do not sync back.

Search the airport picker by code or name, or use the city lookup to choose a nearby station. The city search uses Open-Meteo geocoding. The airport directory comes from the published site. Iowa Environmental Mesonet supplies station metadata, reports and on-demand daily observations. Extra airports need no committed weather files. Coverage varies and some tools require the prebuilt archive.

## Record periods

For each calendar date, compare daily maxima and minima separately to find the warmest and coldest high and low. Records use available observations from 1991 through the previous year. The 1991–2020 average period is separate. The Today chart shows the 10th–90th percentile band for the same local hour within seven days of the calendar date.

Deferred work includes a full period-of-record option. Verify station history, gaps, changes in location and start dates before labeling extremes as all-time. Keep the average reference period independently selectable.

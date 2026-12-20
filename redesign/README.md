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

## Priority 4 navigation

Explore, Records, Events and More show three common tools each. Expand a named group for the remaining cards or search across sections by title and description. Clearing search restores the expanded groups. Bookmarks also work from search results.

Station records and Day by day keep comparisons under Same date by year. Sort on the original observations for any of the four extremes. Hourly climate opens with temperature and its typical range. Display options include six-hour periods, dew point and humidity. Event library filters include event type and chronological order. These options reset when leaving the view. Standalone tools retain their own controls.

To check a change, expand every group at phone and desktop widths, bookmark a search result and verify it appears on Today. In Station records, check that Warmest low sorts lows descending. Find Hurricane Bob under Tropical events, reset the filters, then verify a morning hourly view shows six rows and Reset view restores 24.

## Priority 5 personalization

Use Customize Today below the station name to choose a starting airport or keep the last airport viewed. A URL containing an airport takes precedence. Select an on-demand airport in the picker first to make it available as a starting airport.

Show or hide shortcuts, saved analyses, the temperature chart, daily records, the forecast and suggested tools independently. Current conditions and quick actions remain visible. Choose Organize shortcuts and drag the handles or use the arrow buttons. A newly bookmarked card makes the shortcut section visible again.

Use Save analysis in the redesigned climate, daily history, records and event library views. Give each configuration a name. Reopening it from Today loads fresh data for its airport and restores applicable dates, filters, sort order and expanded controls. Saving again makes a new copy. Use × on a saved analysis to remove it. Forecasts and standalone tools support bookmarks only. Bookmarks follow the selected airport.

Preferences, bookmarks and analysis configurations stay in local storage in the current browser and site origin. Moving between the preview and a production domain or clearing site storage can leave saved items unavailable. No station data is copied into saved analyses.

Regression checks include reopening the base URL with a preferred station and two reordered bookmarks, hiding and restoring a panel, then switching airports and reopening a saved record date, morning humidity view and filtered event library. Check keyboard arrow buttons and drag handles separately.

## Priority 6 Weather Time Machine

Open Events → Weather Time Machine. The library reads the existing New England story catalog. Choose a featured storm, search by name or year, filter by event type or enter a date from 1991 onward. The conditions search and regional map remain separate tools. The original Superstorm replay remains available from the March 1993 story.

Selecting a date inside a catalog event opens its entire window at the first available report on or after the requested day, or the first report if none follow. Other dates open a single day. The story describes regional conditions. The chart and extreme buttons use only the selected airport's reports. A report step is one archived observation, with no interpolation. The horizontal axis follows report order, so gaps and irregular intervals do not correspond to elapsed time. Temperatures display in whole °F. Wind and routine gusts convert from knots to mph. Pressure uses reported sea-level pressure. Missing data appear as dashes.

A replay reads compressed annual station CSVs from the published archive, retaining up to three decompressed files in browser memory. Original weather bulletins appear when the existing collection contains saved text for the event. No additional weather files are committed. Airports without archived reports fall back to daily readings where available. For catalog events, alternate reporting airports are offered when possible. Saved analyses restore the event, local report time, measurement and playback speed with playback paused.

Check KPSM on March 14, 1993 at 5 AM for the 964.7 hPa minimum. Test the February 2013 KPSM gap by switching to KCON, then test a non-catalog date such as March 14, 2017. Verify that switching tabs stops playback and that the selected observation date carries through to Day by day.

## Priority 7 Historical Explorer

Open Explore → Historical Explorer. Try the December lows preset, or choose 7 AM, Temperature, December and a second station. Choose a day of the month to compare the same calendar date across years. The date bounds are inclusive. Freezing days use a daily high at or below 32°F. The station gap preset compares daily highs with Concord or, when starting at Concord, Pease.

The primary airport supports two simultaneous conditions. The comparison airport supplies the primary measurement on matching dates only. For hourly searches the clock hour is local at each airport, so times in different zones need not be simultaneous. Rows missing any required measurement are excluded before filtering. The screen reports this count. Traces in daily precipitation and snow are stored as zero. Hourly values use the nearest routine observation on the archive's local clock grid. Daily high and low use daily summaries and can differ from hourly extrema.

The signed gap is the primary airport minus the comparison airport. Humidity gaps are percentage points. Ties get the same rank and are listed newest first. Thresholds and ranks use archive precision. CSV includes all matches at archive precision. On-demand primary airports support daily high and low only. The date range starts in 1991 and ends on the published archive cutoff. Only requested columns are downloaded and recently used columns stay in memory.

Save analysis stores the submitted filters and dates in this browser. Choosing a result opens the Weather Time Machine. For hourly results it seeks the nearest available report within the replay window. The original conditions tool remains linked for specialist searches.

Regression checks include station-pair gaps with a second threshold, tied ranks, a February 29 filter, zero results, CSV download, saved query reload, hourly replay navigation and switching to an on-demand primary airport.

A dagger marks a daily high or low at least 40°F above both adjacent days or at least 40°F below both. This is a screening heuristic. It can flag genuine extremes and miss errors. Flagged readings remain included and appear in the CSV review column. Verify apparent records against the original observations before citing them.

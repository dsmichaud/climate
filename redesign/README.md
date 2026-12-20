# Station Climate redesign

This branch contains a standalone prototype. The production build stays on main. From the repository root, run `python3 -m http.server 8000` and open http://localhost:8000/redesign/ in a browser.

## Development order

1. Unified application navigation and station context
2. Station-centered homepage
3. Visual consistency and mobile refinement
4. Progressive disclosure and advanced controls
5. Favorites, personalization and saved workspaces
6. Consolidated Weather Time Machine
7. Unified historical data explorer

## Preview boundaries

The first two priorities live in this directory. The five destinations and station picker wrap existing tools served by the production site. The parent passes the station and relevant date into supported entry points. A station or date changed inside a separate tool does not update the parent. Regional tools and tools with fewer stations retain their own coverage. Use the full-page link for more space. The preview does not write to the data repository.

Today reads the station inventory, daily extremes, 1991–2020 hourly climate and event catalog from the published archive. Conditions use Iowa Environmental Mesonet reports with an explicitly labeled archive fallback. The forecast chart and five-day panel use Open-Meteo. The embedded forecast and alert links use their original sources. The daily record period starts in 1991 and excludes the current year. The typical hourly band uses the 10th and 90th percentiles for the same local hour within seven days of the calendar date. The departure uses the exact calendar date's historical mean at the nearest clock hour. Favorites stay in local storage on the preview origin.

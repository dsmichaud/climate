# Station Climate visitor counter

- Address: https://visits.station-climate.workers.dev/counts. Map: https://dsmichaud.github.io/climate/visitors/.
- It is a small Worker on the user's own Cloudflare account, with one SQLite Durable Object. `visitor-counter.yml` deploys this folder when it changes on `main`, using the secret `CLOUDFLARE_API_TOKEN`.
- `GET /counts` gives totals by country and U.S. state. `POST /counts` adds a visit. `GET /here` gives the caller's own place and counts nothing.

**What is counted.** The main app counts its first load and each new hash route, ignoring query-only changes. The visitors page counts its own loads. Standalone tools without `traffic.js` are not counted.

**What is stored.** Views, unique browsers and first day (UTC) per place, and a SHA-256 hash of each browser's random ID so that it is counted once, where it was first seen. No IP address, city, page or time is stored, and the hash is not tied to a place. The user chose countries and U.S. states on 2026-12-31. Browsers with DNT or GPC, or counting turned off, send no ID and are not counted. Clearing storage makes a new ID.

**The first counter** ran on ChatGPT Sites from 2026-12-27 and recorded every visit as ZZ (Unknown), because no country reached its code there. Its last totals are `EARLIER` in `counter.mjs`. A browser it had counted sends "earlier" with its ID, and moves from Unknown to its place when it returns.

**Limits.** Places come from the network connection, so VPNs and mobile networks can be wrong. Bots can fake the site's origin. Use it for rough audience trends only.

**Maps.** `visitors/world.svg` is from public domain Natural Earth 1:110m admin-0 countries. `visitors/states.svg` is from the us-atlas package (U.S. Census Bureau boundaries, Albers projection). Small places may only show in the tables.

Run `node tests/test-visitors.mjs` for local checks without adding visits.

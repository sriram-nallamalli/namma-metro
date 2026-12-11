# GitHub repos for Namma Metro, measured

A shortlist of 67 open source repos picked for this project: a static HTML, CSS and vanilla JS site on GitHub Pages, with JSON data from OpenStreetMap, OpenFreeMap and bmrcl-gtfs, and station names in English and Kannada. Each repo was checked on GitHub on 11 December 2026.

To start, take these five:

1. Add bmrcl-gtfs to [Transitous](https://github.com/public-transport/transitous), which has Bengaluru buses but no metro yet.
2. Run [gtfs-validator](https://github.com/MobilityData/gtfs-validator) on bmrcl-gtfs before you rely on its times.
3. Self-host Anek Kannada with [google-webfonts-helper](https://github.com/majodev/google-webfonts-helper), then add a CSP using the [OWASP cheat sheets](https://github.com/OWASP/CheatSheetSeries).
4. Add [uFuzzy](https://github.com/leeoniya/uFuzzy) to the station picker so misspelled names still match.
5. Check the planner with [pa11y-ci](https://github.com/pa11y/pa11y-ci) or [axe-core](https://github.com/dequelabs/axe-core).

## Transit data and GTFS

These feed the numbers on the page: timetables, ridership and checks on both.

- [Vonter/bmrcl-gtfs](https://github.com/Vonter/bmrcl-gtfs) (3 stars, updated Dec 2026): the timetable source this site already cites. Watch it for Pink and Blue Line changes so times stay current.
- [Vonter/bmrcl-ridership-hourly](https://github.com/Vonter/bmrcl-ridership-hourly) (59 stars, updated Nov 2025): hourly ridership per station from BMRCL. It could add a busiest stations view or make the peak estimate reflect real crowding.
- [Vonter/bmtc-gtfs](https://github.com/Vonter/bmtc-gtfs) (47 stars, updated Dec 2026): BMTC bus GTFS from the same author, for showing which buses meet each station.
- [MobilityData/gtfs-validator](https://github.com/MobilityData/gtfs-validator) (436 stars, updated Dec 2026): the standard GTFS checker. Run it on bmrcl-gtfs before trusting its times, and report problems upstream.
- [google/transit](https://github.com/google/transit) (1.1k stars, updated Nov 2026): the GTFS spec itself, for stop_times, transfers and fare fields.
- [BlinkTagInc/node-gtfs](https://github.com/BlinkTagInc/node-gtfs) (506 stars, updated Nov 2026): loads GTFS into SQLite and queries it from Node. A script with it could rebuild `namma-metro-pairs.json` from timetables.
- [transitland/transitland-atlas](https://github.com/transitland/transitland-atlas) (200 stars, updated Dec 2026): an open directory of transit feeds. A code search there found no BMRCL entry, so listing bmrcl-gtfs would be a real contribution. Ask Vonter first, since it's their feed.

## Maps and routing

The map is a pre-drawn SVG built from OpenStreetMap and OpenFreeMap. These help keep that data fresh, and give a path to a live map or a fuller planner later.

- [hyperknot/openfreemap](https://github.com/hyperknot/openfreemap) (6.7k stars, updated Dec 2026): the source of the basemap, with its styles and self-hosting notes.
- [openmaptiles/openmaptiles](https://github.com/openmaptiles/openmaptiles) (3.3k stars, updated Dec 2026): the tile schema OpenFreeMap uses. It shows which layers (rail, stations, water, roads) you can pull when restyling `basemap.svg`.
- [drolbr/Overpass-API](https://github.com/drolbr/Overpass-API) (951 stars, updated Feb 2026) and [tyrasd/overpass-turbo](https://github.com/tyrasd/overpass-turbo) (1.3k stars, updated Dec 2026): query OSM for the Namma Metro relations, station entrances and lifts. Saving the queries makes the data refresh repeatable.
- [Turfjs/turf](https://github.com/Turfjs/turf) (10.6k stars, updated Dec 2026): distance and length maths in JavaScript. Use it to re-check the measured km in `namma-metro-links.json`, or to add a nearest station button.
- [d3/d3-geo](https://github.com/d3/d3-geo) (1.1k stars, updated Dec 2026): map projections for drawing the SVG from coordinates.
- [ad-freiburg/pfaedle](https://github.com/ad-freiburg/pfaedle) (303 stars, updated Dec 2026): matches a GTFS feed to OSM track to produce accurate route shapes. bmrcl-gtfs could gain real line shapes from it.
- [ad-freiburg/loom](https://github.com/ad-freiburg/loom) (322 stars, updated Jul 2026): draws geographic or schematic transit maps straight from GTFS. Worth comparing with the hand-built SVG, or for a schematic view.
- [maplibre/maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js) (12.3k stars, updated Dec 2026): the open renderer OpenFreeMap is built for, if the site moves from a static SVG to live vector tiles.
- [protomaps/PMTiles](https://github.com/protomaps/PMTiles) (3.3k stars, updated Dec 2026): stores a whole tile set in one file that GitHub Pages can serve, so a live map still needs no tile server.
- [felt/tippecanoe](https://github.com/felt/tippecanoe) (1.6k stars, updated Dec 2026): turns station and line GeoJSON into vector tiles for PMTiles.
- [gboeing/osmnx](https://github.com/gboeing/osmnx) (5.9k stars, updated Dec 2026): Python tool for street networks around each station, for walk times from the exit to nearby places.
- [opentripplanner/OpenTripPlanner](https://github.com/opentripplanner/OpenTripPlanner) (2.8k stars, updated Dec 2026) and [motis-project/motis](https://github.com/motis-project/motis) (647 stars, updated Dec 2026): full trip planners, only needed if the planner grows to cover buses and walking. MOTIS is the engine behind Transitous.

## Frontend and UI

The site has no build step and about 430 lines of `app.js`. Everything here can be loaded as a plain script or ES module, so that stays true.

- [leeoniya/uFuzzy](https://github.com/leeoniya/uFuzzy) (3k stars, updated Sep 2026): a tiny fuzzy search, so typing majestc or bommasandra in the station picker still finds the station. [krisk/Fuse](https://github.com/krisk/Fuse) (20.6k stars, updated Nov 2026) is the larger, more configurable choice.
- [anvaka/panzoom](https://github.com/anvaka/panzoom) (2k stars, updated Mar 2026): drag and pinch zoom for SVG. Worth comparing with the current zoom code for touch edge cases.
- [preactjs/preact](https://github.com/preactjs/preact) (39k stars, updated Dec 2026) with [developit/htm](https://github.com/developit/htm) (9k stars, last updated Feb 2024, stable): components without a bundler, if `app.js` outgrows plain DOM code.
- [GoogleChrome/workbox](https://github.com/GoogleChrome/workbox) (13k stars, updated Dec 2026): service worker helpers so the map and planner keep working underground with no signal. For one page, a short hand-written service worker may be enough.
- [GoogleChrome/lighthouse](https://github.com/GoogleChrome/lighthouse) (31k stars, updated Dec 2026) and [GoogleChrome/lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci) (7.2k stars, updated Dec 2026): audit speed, accessibility and SEO, and run the audit on every push.
- [thedaviddias/Front-End-Checklist](https://github.com/thedaviddias/Front-End-Checklist) (75k stars, updated Dec 2026): a pre-launch checklist for HTML, meta tags, images and performance.

## Design, UX and Kannada

The page pairs English and Kannada in Anek Kannada. These help with type, colour, public-service patterns and Kannada text.

- [EkType/Anek](https://github.com/EkType/Anek) (79 stars, last updated Feb 2022): the source of the Anek Kannada font. The family is finished, which is why it hasn't changed since 2022.
- [majodev/google-webfonts-helper](https://github.com/majodev/google-webfonts-helper) (13k stars, updated Oct 2026): downloads Google Fonts files and CSS so Anek Kannada can be served from this repo. That removes the call to Google, speeds up first load and makes a strict CSP easier.
- [adobe/leonardo](https://github.com/adobe/leonardo) (2.2k stars, updated Jul 2026): builds colours to a target contrast ratio. Light line colours such as the Yellow Line's `#F8D730` can fail contrast as text, and Leonardo gives readable shades of each line colour.
- [alphagov/govuk-frontend](https://github.com/alphagov/govuk-frontend) (1.5k stars, updated Dec 2026): the UK government's design system, accessible and usable without a framework. Borrow its patterns for the station picker, error messages and plain-language content.
- [uswds/uswds](https://github.com/uswds/uswds) (7.3k stars, updated Dec 2026): the US government's equivalent, with good patterns for data tables like the longest pairs list.
- [indic-transliteration/sanscript.js](https://github.com/indic-transliteration/sanscript.js) (125 stars, updated Dec 2026): converts between Kannada script and Latin schemes, so a search can match a station whether someone types in Kannada or in romanised Kannada.
- [alar-dict/data](https://github.com/alar-dict/data) (71 stars, updated Aug 2025): V. Krishna's open Kannada-English dictionary under ODbL, the same licence as this repo's data. Useful for checking Kannada UI wording.
- [AI4Bharat/IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) (506 stars, last updated Oct 2025): open translation models for 22 Indian languages, Kannada included. Good for drafting Kannada page text, which a native speaker should then check.

## Accessibility

The page already has a skip link, ARIA labels and a text description of the longest ride graphic. These check the rest and help with station accessibility data.

- [dequelabs/axe-core](https://github.com/dequelabs/axe-core) (8k stars, updated Dec 2026): the engine behind most automated accessibility checks. Run it in the browser console against the planner and map.
- [pa11y/pa11y](https://github.com/pa11y/pa11y) (4.6k stars, updated Dec 2026) and [pa11y/pa11y-ci](https://github.com/pa11y/pa11y-ci) (650 stars, updated Dec 2026): run those checks from the command line or on every push, against the live URL.
- [w3c/aria-practices](https://github.com/w3c/aria-practices) (1.4k stars, updated Dec 2026): the W3C patterns for keyboard and screen reader behaviour. The combobox pattern fits the station picker, and the radio group pattern fits the English and Kannada switch.
- [streetcomplete/StreetComplete](https://github.com/streetcomplete/StreetComplete) (5.2k stars, updated Dec 2026): an OSM editor for your phone that asks simple questions, such as whether a station entrance has a lift. Filling those in while riding improves the data this map uses.
- [sozialhelden/wheelmap-frontend](https://github.com/sozialhelden/wheelmap-frontend) (57 stars, updated Dec 2026): the Wheelmap app, which shows wheelchair access from OSM tags. A model for adding lift and ramp details to each station.

## Security

The repo has no CSP yet, loads fonts from Google, sets `innerHTML` in 7 places in `app.js` and has no GitHub Actions workflows. GitHub Pages can't set response headers, so a CSP has to go in a meta tag.

- [OWASP/CheatSheetSeries](https://github.com/OWASP/CheatSheetSeries) (34k stars, updated Dec 2026): read the Content Security Policy and DOM-based XSS cheat sheets. Switching `innerHTML` to `textContent` wherever the text comes from data closes the obvious gap.
- [google/csp-evaluator](https://github.com/google/csp-evaluator) (408 stars, updated May 2026): checks a CSP for weak spots once it's written.
- [gitleaks/gitleaks](https://github.com/gitleaks/gitleaks) (31.7k stars, updated Dec 2026): scans the repo and its history for keys and passwords. Run it before adding any API key, such as a geocoder.
- [ossf/scorecard](https://github.com/ossf/scorecard) (5.9k stars, updated Dec 2026) and [ossf/scorecard-action](https://github.com/ossf/scorecard-action) (438 stars, updated Dec 2026): score the repo on branch protection, pinned actions and other basics, with a badge for the README.
- [zizmorcore/zizmor](https://github.com/zizmorcore/zizmor) (7.3k stars, updated Dec 2026): checks GitHub Actions workflows for injection and permission mistakes. Use it from the first workflow added.
- [step-security/harden-runner](https://github.com/step-security/harden-runner) (1.3k stars, updated Dec 2026): limits which hosts a workflow can reach, useful once a scheduled job refreshes the data.

## Backend and databases

The site needs no server today. These keep it that way while making the data easier to rebuild, check and share.

- [duckdb/duckdb](https://github.com/duckdb/duckdb) (44k stars, updated Dec 2026): runs SQL over GTFS CSVs and the JSON files on a laptop, with no server. A good way to regenerate the 3,828 pairs.
- [frictionlessdata/frictionless-py](https://github.com/frictionlessdata/frictionless-py) (862 stars, updated Nov 2026): describes `data/` as a Data Package with a schema for each file, then validates it, so a bad station row fails a check before it reaches the site.
- [simonw/datasette](https://github.com/simonw/datasette) (11.9k stars, updated Dec 2026) and [simonw/datasette-lite](https://github.com/simonw/datasette-lite) (425 stars, updated Dec 2026): publish the data as browsable, queryable tables. The Lite version runs fully in the browser, so it can live on GitHub Pages too.
- [simonw/git-history](https://github.com/simonw/git-history) (228 stars, last updated Dec 2025): if a scheduled job commits fresh BMRCL data, this turns those commits into a queryable record of what changed and when.
- [public-transport/gtfs-via-postgres](https://github.com/public-transport/gtfs-via-postgres) (147 stars, updated Nov 2026) and [postgis/postgis](https://github.com/postgis/postgis) (2.3k stars, updated Dec 2026): a full Postgres setup with spatial queries, only if the project later needs an API.

## FOSS, civic tech and public good

Projects to learn from, and places where work on Namma Metro data can help others.

- [public-transport/transitous](https://github.com/public-transport/transitous) (779 stars, updated Dec 2026): free, volunteer-run public transport routing built on open feeds. Its Karnataka list (`feeds/in-ka.json`) has BMTC and KSRTC but no Namma Metro, so adding bmrcl-gtfs there is the most useful contribution on this list.
- [croyla/ksrtc-gtfs](https://github.com/croyla/ksrtc-gtfs) (2 stars, updated Dec 2026): GTFS for KSRTC buses, the source Transitous uses.
- [Vonter/transitrouter](https://github.com/Vonter/transitrouter) (14 stars, updated Dec 2026): a transit routes explorer from the author of bmrcl-gtfs. The closest neighbour to this project in Bengaluru.
- [geohacker/bmtc](https://github.com/geohacker/bmtc) (159 stars, last updated Jun 2025): earlier analysis of Bengaluru bus data, good prior art for presenting city transit numbers.
- [MobilityData/awesome-transit](https://github.com/MobilityData/awesome-transit) (1.9k stars, updated Dec 2026): the community index of transit data, apps and tools, for anything this list misses.
- [OneBusAway/onebusaway-android](https://github.com/OneBusAway/onebusaway-android) (583 stars, updated Dec 2026): a long-running open source transit app, useful to study before adding live arrivals.
- [openstreetmap/openstreetmap-website](https://github.com/openstreetmap/openstreetmap-website) (2.9k stars, updated Dec 2026): the OpenStreetMap site the track and stations come from. Fixing station data there fixes it for every app that uses OSM.
- [datameet/maps](https://github.com/datameet/maps) (496 stars, last updated May 2022): open spatial data for India from the DataMeet community, such as boundaries, for context layers. Check each layer's date before using it.
- [DPGAlliance/dpg-standard](https://github.com/DPGAlliance/dpg-standard) (149 stars, updated Oct 2026): the Digital Public Goods standard. The MIT code and ODbL data already meet its open licence rule, and the rest of the standard reads as a checklist if this project is to be recognised as a public good.

## Sources

- The fit for each repo comes from reading this repo at its latest commit on 11 December 2026: README, `index.html`, `assets/` and `data/`. The repo has no roadmap yet, so the groups follow topic rather than phase.
- Star counts, last-update dates, archive status and licences come from the GitHub repository search API on 11 December 2026. Stars are rounded. Last update means the last push to the repo.
- The Transitous feed gap comes from `feeds/in-ka.json` in [public-transport/transitous](https://github.com/public-transport/transitous), read the same day. The Transitland gap comes from a GitHub code search of [transitland/transitland-atlas](https://github.com/transitland/transitland-atlas) for "bmrc", which found nothing.
- Left out because they are archived: [juliuste/transit-map](https://github.com/juliuste/transit-map) and [DPGAlliance/publicgoods-candidates](https://github.com/DPGAlliance/publicgoods-candidates).

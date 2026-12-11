# Namma Metro, measured

**The longest ride on Bengaluru's Namma Metro is 51 km.** Board at Whitefield (Kadugodi), change at Majestic and RV Road, and get off at Delta Electronics Bommasandra, 44 stops later. About 1 h 36 min on the trains, ₹90 on a token.

**Live site:** https://sriram-nallamalli.github.io/namma-metro/

![Map of the longest ride](assets/og.png)

## How it started

I was on a KSRTC bus from Majestic back to Devanahalli and wondered what the longest possible ride on Namma Metro was. I worked out the answer with Claude, then built this map to show it, using open data and checking each number against official sources.

## What's on the page

- **Ride planner** for any pair of stations: distance, stops, changes, token and smart card fares, time on the trains, and time with average waits at peak or off-peak. It says which way to board and change (towards Whitefield, towards Bommasandra), and the latest time to leave and still catch every connecting last train. The panel also gives BMRCL's free helpline, 1800 425 12345, as a number you can tap.
- **Nearest station:** one tap finds the closest station to you. Your location is worked out in the browser and never sent anywhere.
- **Travel-time map:** pick a station and every other station is coloured by how many minutes away it is.
- **Station details:** first and last trains in each direction, railway and bus stations within 700 m, and how many people board there on a typical weekday.
- **Interactive map** of all lines on their real alignments, with the Pink and Blue lines being built, railway and bus stations, and main road names. Station names in English or Kannada, starting in Kannada when your phone is set to Kannada. Each line carries its name on the map as well as its colour, because Purple and Pink look almost the same to people with red-weak colour vision.
- **When Bengaluru rides:** riders by hour of the day, and the busiest and quietest stations.
- How the longest possible ride grew from 6 km in 2011 to 51 km today, every line end to end, and the ten longest pairs.
- Works offline once loaded, so the planner still works underground. No account, cookies or tracking.

## Data

Everything is in [`data/`](data/). Free to use under the ODbL; credit OpenStreetMap contributors and this site.

| File | What's in it |
|---|---|
| `namma-metro.geojson` | Stations as points and track as lines, including the Pink and Blue lines being built (`status`: `open` or `under_construction`). Opens in QGIS, geojson.io or any web map. |
| `namma-metro-stations.csv` / `.json` | 88 stations |
| `namma-metro-links.csv` / `.json` | 87 track links between neighbouring stations |
| `namma-metro-pairs.csv` / `.json` | All 3,828 station pairs |
| `namma-metro-first-last-trains.csv` | First and last train at every station, by line and direction, for each service day |
| `namma-metro-ridership-sep2025.json` | Weekday and Sunday riders per station, and riders by hour |
| `namma-metro-ridership-by-hour-sep2025.csv` | Network riders by hour |

### Columns

**Stations:** `id` (stable slug used across files), `name`, `name_kn` (Kannada), `lat`, `lon` (WGS 84), `lines` (separated by `|`), `underground` (1 or 0), `opened` (date of first service), `weekday_entries_sep2025`, `weekday_exits_sep2025`, `sunday_entries_sep2025` (blank for Pink Line stations, which opened later).

**Links:** `from_id`, `to_id`, `line`, `km` (measured along the OpenStreetMap track between stopping points), `minutes` (median timetable running time), `underground`, `opened`.

**Pairs:** `a`, `b` (station ids), `km`, `stops` (stations travelled, which sets the fare), `changes`, `token_fare` (₹), `minutes_on_train`.

**First and last trains:** `station_id`, `service` (`weekday` is Tuesday to Saturday, plus `monday` and `sunday`), `line`, `towards` (the line's end station in that direction), `first`, `last` (24-hour time).

**Ridership:** people tapping in (entries) or out (exits) at the station gates. Daily figures are medians over 21 weekdays (5 September, a holiday, left out) and 4 Sundays in September 2025. Majestic counts both lines together.

Network as of 14 November 2026: Purple, Green, Yellow and the first section of the Pink Line.

## Sources

- Track, stations, tunnels, lines being built, railway and bus stations: [OpenStreetMap](https://www.openstreetmap.org/relation/13994894)
- Basemap: [OpenFreeMap](https://openfreemap.org) (OpenMapTiles schema)
- Official line lengths and colours: [BMRCL route map](https://english.bmrc.co.in/schematic-route-map/)
- Timetables, first and last trains, fares cross-check: [bmrcl-gtfs](https://github.com/Vonter/bmrcl-gtfs), feed of 5 December 2026
- Ridership: BMRCL hourly gate counts from an RTI request, via [bmrcl-ridership-hourly](https://github.com/Vonter/bmrcl-ridership-hourly) (ODbL)
- Opening dates: Wikipedia line pages
- Fares: BMRCL's station-count fare rule (14 February 2025) and smart card terms
- On phones the planner puts the ride first: From and To, then the answer, then the map. Nothing but the zoom buttons sits on the map; the layer switches go above it and the key, station card and travel-time key go under it. Charts that can't shrink have their own phone drawing at 13px or more, and the long tables turn into one card per row.
- Fonts: [Anek Kannada](https://github.com/EkType/Anek) for headings and English map labels, [Noto Sans Kannada](https://github.com/notofonts/kannada) for all Kannada text, and [Public Sans](https://github.com/uswds/public-sans) for body text, all SIL Open Font License, served from this site. Kannada moved to Noto because the cut-down Anek file had lost the glyph and rules that join a vowel sign to its letter, so words like ಮೆಟ್ರೋ and ಶ್ರೀ came apart. `npm run check` now shapes every Kannada word on the page and fails if any letter is missing from the font.
- Icons: [Lucide](https://github.com/lucide-icons/lucide), ISC licence, inlined in the page
- Colours: line colours from BMRCL; text shades of each line colour worked out to a 7:1 contrast with [Leonardo](https://github.com/adobe/leonardo); paper and ink neutrals from [Flexoki](https://github.com/kepano/flexoki) (MIT), so the metro lines are the only strong colours on the page
- Diagram: where the lines meet is drawn with [Pele](https://github.com/kepano/pele) (MIT) by `tools/diagram.mjs`, straight from the station data

## Tools and repos

[docs/TOOLS.md](docs/TOOLS.md) lists 66 open source repos that fit this project, from GTFS tools and map rendering to accessibility checks and civic tech projects to contribute to.

## Run it locally

It's a plain static site with no build step.

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Checks

`tools/` holds the checks and the generators. The site itself has no build step.

```
cd tools
npm install
npm run check     # planner in English and Kannada, map gestures, axe, links, icons, contrast, font coverage, Kannada shaping, phone layout
npm run diagram   # redraws where the lines meet, from the station data
npm run phone     # redraws the phone versions of the hero and growth charts
npm run basemap   # shrinks assets/basemap.svg, and refuses if the map would look any different
npm run og        # redraws assets/og.png, the share image, from the hero
```

`npm run og` also needs Python with `pip install fonttools brotli uharfbuzz`. It shapes the Kannada line with HarfBuzz, the shaper browsers use, because the image renderer joins Kannada letters wrongly.

## Spotted a mistake?

[Open an issue](https://github.com/sriram-nallamalli/namma-metro/issues/new) with what's wrong and a source.

## Licences

- Code: MIT, see [LICENSE](LICENSE).
- Map data and everything in `data/`: © OpenStreetMap contributors and the other sources above, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).
- Font: SIL Open Font License 1.1.

Unofficial. Not affiliated with BMRCL.

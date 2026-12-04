# Namma Metro, measured

**The longest ride on Bengaluru's Namma Metro is 51 km.** Board at Whitefield (Kadugodi), change at Majestic and RV Road, and get off at Delta Electronics Bommasandra, 44 stops later. About 1 h 36 min on the trains, ₹90 on a token.

**Live site:** https://sriram-nallamalli.github.io/namma-metro/

![Map of the longest ride](assets/og.png)

## How it started

I was on a KSRTC bus from Majestic back to Devanahalli and wondered what the longest possible ride on Namma Metro was. I worked out the answer with Claude, then built this map to show it, using open data and checking each number against official sources.

## What's on the page

- An interactive map of all four lines on their real alignments. Drag to move, pinch or Ctrl + scroll to zoom, tap a station for details.
- A ride planner for any pair of stations: distance, stops, changes, token and smart card fares, time on the trains, and a peak or off-peak estimate with waits.
- Station names in English or Kannada.
- How the longest possible ride grew from 6 km in 2011 to 51 km today.
- Every line end to end, the ten longest pairs, and a list of what was checked and where it came from.

## Data

Everything is in [`data/`](data/) as JSON:

| File | What's in it |
|---|---|
| `namma-metro-stations.json` | 88 stations with English and Kannada names, coordinates, lines, underground flag and opening date |
| `namma-metro-links.json` | 87 track links with measured km, minutes and opening date |
| `namma-metro-pairs.json` | All 3,828 station pairs with km, stops, changes, token fare and time on the train |

Network as of 14 November 2026 (Purple, Green, Yellow and the first Pink Line section). The Blue Line is not open yet.

## Sources

- Track, stations and tunnels: [OpenStreetMap](https://www.openstreetmap.org/relation/13994894)
- Basemap: [OpenFreeMap](https://openfreemap.org) (OpenMapTiles schema)
- Official line lengths and colours: [BMRCL route map](https://english.bmrc.co.in/schematic-route-map/)
- Timetables: [bmrcl-gtfs](https://github.com/Vonter/bmrcl-gtfs)
- Opening dates: Wikipedia line pages
- Fares: BMRCL's station-count fare rule (14 February 2025)

## Run it locally

It's a plain static site with no build step.

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Licences

- Code: MIT, see [LICENSE](LICENSE).
- Map data and everything in `data/`: © OpenStreetMap contributors, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).

Unofficial. Not affiliated with BMRCL.

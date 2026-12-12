# Greater Philadelphia spatial data

The local origin is Philadelphia City Hall, 39.9526 N, 75.1635 W. Coordinates use 85,300 metres per degree east and 111,320 metres per degree south. Geometry is quantized to 0.1 metre in each 512 metre game tile. This precision describes storage only. Source footprints, addresses, heights, elevations and boundaries have independent measurement and update limits.

## Attribution

- City of Philadelphia, Department of Licenses and Inspections, [building footprints](https://opendataphilly.org/datasets/building-footprints/). Heights use the reported approximate height in feet converted at 0.3048 metres per foot. Unknown heights remain unmeasured in the data.
- City of Philadelphia, Streets Department, [street centerlines](https://opendataphilly.org/datasets/street-centerlines/), and Philadelphia Parks & Recreation, [PPR Properties](https://opendataphilly.org/datasets/ppr-properties/). [City data terms](https://opendataphilly.org/). No City endorsement is implied.
- U.S. Census Bureau, [2025 TIGER/Line](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.2025.html), county subdivisions, places, area water and all roads. The location index includes Census internal points plus selected Philadelphia landmarks. Street widths are visual estimates. City road geometry takes priority in Philadelphia County.
- Microsoft, [US Building Footprints](https://github.com/microsoft/USBuildingFootprints), public version 2 extracts for Pennsylvania, New Jersey, Delaware and Maryland, selected within ten suburban counties by a polygon vertex. These outlines are computer detections with estimated visual heights. The suburban database, including the adapted coordinates, is available here under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Other data layers are independent. The game renderer and artwork are separate from the geographic database.
- U.S. Geological Survey 3DEP, NASA/NGA, [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS, retrieved December 11, 2026. [Terrain source credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Terrain is sampled at zoom 11 and resampled to 128 metre spacing. It is generalized.

## Data access

The game reads the public data directly. The source archive is `data/metro.bin` in Git LFS. Fetch with Git LFS or read the individual files from the published game under `assets/region/`. The archive concatenates the gzip members in sorted filename order. `parts.json` gives each member’s compressed length, uncompressed length and SHA-256 digest. Each uncompressed member begins with AWP2, followed by tiles containing elevation, road, park, water and footprint records. The reader in src decodes these layers separately. Only the suburb building records carry the -1 height marker. No Google imagery, credentials or personal property records are included.

The 11-county scope is Philadelphia, Bucks, Montgomery, Chester, Delaware, Camden, Burlington, Gloucester, Salem, New Castle and Cecil. An open-data reconstruction cannot guarantee that every building or shop is current. The visual style, vehicles, stories, interior layouts, parkour routes and business names in the story are fictional.

# Agency Wars · Save Momo

A driving and street adventure with a fictional story and a separate, geographically mapped Philadelphia region. Help the shop owners of Brickside resist Crownline, then play both sides of Momo’s escape.

[Play the browser game](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/)

## Playing

Start Story opens on Skyline Trail. Free Ride opens the fictional city and Side Jobs offers eight events in each of five districts. Options has three local save slots, JSON backup and import into an empty slot. A save belongs to the current browser and origin. New campaign saves use their own key and leave the older preview’s saves untouched.

| Action | Keyboard | Standard Xbox layout |
| --- | --- | --- |
| Move, look | WASD, Q or C | Left and right sticks |
| Jump, run | Space, Shift | Tap or hold A |
| Jab, heavy, guard, dodge | J, K, L, X | X, Y, RB, B |
| Hype at full charge | F | RT |
| Pulse as Momo | J | X |
| Take or leave a car in Free Ride | E | LB |
| Drive, brake or reverse, steer | W, S, A or D | RT, LT, left stick |
| Boost, drift | F, Space | RB, A |
| Recenter, map, pause | R, M, Esc | R3, View, Menu |
| Rotate, fix a tile | Enter, H | A, Y |
| Radio notes | D F J K | X A Y B |

Touch players use the stick at left and context buttons at right. Tap the minimap for a full map. In Options, Lighter Load reduces damage and widens time windows on the next start. Three failed attempts also enable assistance for the current stage.

## Drive and garage

[Drive on Market Street](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#drive) starts in the driver’s seat. Hold Gas on touch screens or W on a keyboard. Drag outside the controls to look around. Use Pause and Sky & Weather to cycle through daylight, sunset and night rain on the regional map. Rain uses a second camera for the reflections on wet roads.

[Open Rafi’s Garage](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#garage) to view the seven vehicles, rotate them, choose a finish and drive. Use the arrows to change models. Paint is available on the six passenger models. The parcel van keeps its delivery finish. The model and paint are stored per save slot, and delivery stages supply their own van. Street signs use the map data. Traffic signals are scenery and do not control the route timer.

## Explore Philly

[Explore Philly](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#philly) opens above Market Street. Tap the map to search 614 destinations, filter by county, enter coordinates or select a street. Travel puts you on a nearby road. Set Pin leaves you in place and points to the chosen stop. On foot, use Car near a road or Fly to ride with Momo. Starting a new route or fast travel ends the current challenge. The journal keeps discoveries, cash, completed circuits and county golds.

- A circuit visits three stops in any combination of flight, driving and walking. The compass shows straight-line distance.
- Street Run sets gates along connected, drivable road segments. Beat the target time for a county gold. Reset returns you to the last gate. Exit ends the run.
- [Skyline Trail](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#trail) is a fictional hillside exploration course with 12 signals. Hold Jump to glide, then land to recharge.

| Region action | Keyboard | Controller |
| --- | --- | --- |
| Fly or land | G | Y |
| Accelerate and climb, lower | Shift, L | A, RB |
| Enter or leave car | E | LB |
| Places and challenges | M | View |
| Jump and glide | Hold Space | Hold A |

The Three.js renderer loads a neighborhood of 512 m cells around the player from compressed static files. The open map uses measured street and footprint geometry where available, sampled terrain, estimated widths and missing building heights, original facades, simulated traffic and a modeled City Hall. Shop fronts, small details and interiors are artistic interpretations. Story venues and races use their own compact layouts. Google Maps and Street View open only when the player chooses to compare a location. See [regional data and license credits](data/README.md).

## Build

Use Node 22 or newer and Git LFS for the art. The game uses WebGL 2 and Web Audio. If a checkout still contains LFS pointers, the tests and build resolve the media using Git LFS or the immutable public art revision and check the object hashes. A modern browser with WebGL 2 and gzip DecompressionStream support is needed for the region.

```sh
git lfs pull
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build
python3 -m http.server 54837 --bind 127.0.0.1 --directory dist
```

Open [the local build](http://127.0.0.1:54837/). Serve the contents of dist over HTTP. The game loads assets relative to its own directory. The static package contains the decoded models, illustrations, fonts and Three.js, and makes no requests to a game server. The manifest lists SHA-256 digests for the release files.

## Pacing and tests

The four acts contain 44 authored chapters with 273 stages. Forty optional two-stage jobs add another 80 stages. Streets, routes, enemy waves, wiring boards and vent rooms use deterministic layouts. The campaign targets about nine hours. Different players will take different routes, sprint, use upgrades, retry and spend different amounts of time on puzzles.

`npm run replay` advances the game simulation in 1/60-second steps, offline and faster than real time. The driver walks, steers, fights, solves boards with the generated solution at one turn per second and hits notes on time. It restarts failed stages from the recorded checkpoint. It counts active game time including retries, excluding menus, loading, pauses and free exploration. This is a balance benchmark. There is no nine-hour timer or idle requirement.

The local tests also verify all 170 compressed map files, 614 road arrivals, 615 driving routes and a three-stop flight. The automated route driver uses steering, gas, brake and normal game collision rules.

The cast uses the original game rig. See [vehicle and environment credits](assets/VEHICLES.txt) for the licensed models, materials and lighting. The chapter illustrations and title art use its Momo design. See the font licenses in assets/fonts and the Three.js license in vendor.

## Crew view

Use [View crew](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#crew) at the harbor or press V. Drag to rotate the cast. Pick Mac, Dillon or Sean, use Close up to inspect the face and cycle through the shared animations. Select a founder for the campaign, or return to an ongoing game. The [Dillon portrait](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#dillon) opens directly.

Mac and [Sean](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#sean) use reconstructed collar joins with skin weights and shading through the jaw and neck. All three founders have reweighted hands and sleeves. Dillon has a new head mesh built from the supplied front, profile, three-quarter and back references, plus a new neck, ears, eye highlights and a chestnut curl groom. The character shares Sean’s suit, body, 24-joint armature and source clips. The head is a modeled interpretation. Source photographs and private Blender work files are excluded from the public game. The harbor, bridge, water shaders and road lighting are specific to this edition.

## Replays

Chapters lets you revisit completed missions and watch the unlocked scenes again. Replays keep improved stage medals while protecting cash, difficulty, story progress and the main checkpoint. Auto continue can be paused at each stage or turned off in Options. The original save format accepts older slots.

## Momo flight deck

Choose Meet Momo on the title screen or open momo.html. Rotate the character by dragging or use the arrow keys. Test expressions, pulse and flight, then launch the city from Fly with Momo. This uses the same articulated character as the actual story, city, rooftop, convoy and escape scenes. The painted cover and offline saves stay intact. The legacy model remains available to older tools. The current game constructs Momo from shared geometry at runtime.

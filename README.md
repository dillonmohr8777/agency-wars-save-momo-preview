# Agency Wars · Save Momo

A street brawler and driving adventure in a fictional Philadelphia. Help the shop owners of Brickside resist Crownline, then play both sides of Momo’s escape.

[Play the browser game](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/)

## Playing

Start Story opens the first chapter. Free Ride opens the city and Side Jobs offers eight events in each of five districts. Options has three local save slots, JSON backup and import into an empty slot. A save belongs to the current browser and origin. New campaign saves use their own key and leave the older preview’s saves untouched.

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

## Build

Use Node 22 or newer and Git LFS for the art. The game uses WebGL 2 and Web Audio. If a checkout still contains LFS pointers, the tests and build resolve the media using Git LFS and check the object hashes.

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

The cast and vehicles come from this game’s earlier share build. The chapter illustrations and title art use its Momo design. See the font licenses in assets/fonts and the Three.js license in vendor.

## Crew view

Use [View crew](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#crew) at the harbor or press V. Drag to rotate the cast. Pick Mac, Dillon or Sean, use Close up to inspect the face and cycle through the shared animations. Select a founder for the campaign, or return to an ongoing game. The [Dillon portrait](https://dillonmohr8777.github.io/agency-wars-save-momo-preview/#dillon) opens directly.

The original high-detail Mac and Sean models are back in the game. Dillon has an independently reconstructed head, with Sean’s body, suit, 24-joint armature, skin weights and source clips. The head is a modeled interpretation. Source photographs and private Blender work files are excluded from the public game. The harbor, bridge, water and street lighting are original to this edition.

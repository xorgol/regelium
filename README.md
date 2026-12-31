# Regelium

Play it at https://xorgol.github.io/regelium/

Regelium was a name for the carroccio of medieval Parma, the war cart its militia rallied around. (Earlier names were Oathkeep and Biancardo; saved-game keys still use the first one.)

An original medieval real-time strategy game for one player, built for phones first. The opening mode is regicide: every realm has one lord, and a realm falls when its lord does. The four realms come from the history of the Parma area: the Commune, the Pallavicino, the Rossi and the Landi. The lords and seats are real; the war and the troops are invented.

Play alone or with two to four friends online. Every device runs the same simulation in lockstep, connected through the relay described below.

Plain ES modules, no build step. All art, sound and music is generated in code.

    npm start    # http://localhost:5173
    npm test     # rules, map checks and full computer-vs-computer matches

    npm run package    # writes the deployable site to dist/

Pushing to `main` on GitHub tests, packages and deploys to Pages (`.github/workflows/pages.yml`). In the repository settings, set Pages > Source to GitHub Actions once.

To install it on a phone, host this folder on any static **https** site, open it, then use Install (Android) or Share > Add to Home Screen (iOS). After the first visit it works offline. When you add or rename a file, update the list in `sw.js`.

| File | Role |
| --- | --- |
| `src/data.js` | Units, buildings, research, realms, difficulty: all balance |
| `src/sim.js` | Game rules, 10 ticks a second, no drawing, saves to JSON |
| `src/ai.js` | Computer realms. Same prices and commands as the player; they know where rival keeps are |
| `src/map.js`, `src/path.js` | Land generation, pathfinding |
| `src/net.js`, `src/dmath.js` | Rooms, lockstep, reconnecting; maths that is identical in every browser |
| `src/art.js`, `src/render.js` | Sprites, camera, fog, minimap |
| `src/ui.js`, `src/main.js` | Touch, mouse and keyboard input, HUD, menus, saving |

## Languages

English, Italian and Parmigiano. The English text in the code is the key; translations are in `src/lang-it.js` and `src/lang-pr.js`, and a test fails if a line is missing. The Parmigiano is a draft in the spelling taught by the [Consulta per il dialetto parmigiano](https://consultadialettoparmigiano.it/); corrections from speakers are welcome.

## Real places

`src/geo.js` holds the province of Parma: towns, river courses, roads and mountain ridges by latitude and longitude, with north up on screen. River courses are simplified from OpenStreetMap (© OpenStreetMap contributors, ODbL) and follow today's beds, not the medieval ones. Distances are true, but rivers, mountains and buildings are drawn far larger than life.

`src/scen.js` holds two battles, for one player: the razing of Borgo San Donnino, now Fidenza (1269), and the siege of Parma by Frederick II (1247-48). Dates and events follow Salimbene's chronicle and Treccani. Troop numbers, town plans and stone walls are invented; the exact site of Vittoria is unknown.

## The relay

Shared matches pass through a small Cloudflare Worker in `relay/`, so they work across any two networks. It forwards messages and stores only a room's key while the room is open. If the host leaves the app, the room waits ten minutes for them.

- Run it here: `cd relay && npm install && npm run dev` (the game on localhost uses it automatically)
- Test it: `node relay/check.mjs`, or `node relay/check.mjs wss://your-relay-address`
- Publish it: `npx wrangler login`, then `npm run deploy`, and put its address in `src/net.js`

# Regelium

Play it at https://xorgol.github.io/regelium/

Regelium was a name for the carroccio of medieval Parma, the war cart its militia rallied around. (Earlier names were Oathkeep and Biancardo; saved-game keys still use the first one.)

An original medieval real-time strategy game for one player, built for phones first. The opening mode is regicide: every realm has one lord, and a realm falls when its lord does. The four realms come from the history of the Parma area: the Commune, the Pallavicino, the Rossi and the Landi. The lords and seats are real; the war and the troops are invented.

Play alone or with two to four friends online. Devices connect directly through [PeerJS](https://peerjs.com) (MIT, in `vendor/`) and all run the same simulation in lockstep.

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

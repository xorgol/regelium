# Oathkeep

An original medieval real-time strategy game for one player, built for phones first. The opening mode is regicide: every realm has one sovereign, and a realm falls when its sovereign does.

Plain ES modules, no build step, no dependencies. All art, sound and music is generated in code.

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
| `src/art.js`, `src/render.js` | Sprites, camera, fog, minimap |
| `src/ui.js`, `src/main.js` | Touch, mouse and keyboard input, HUD, menus, saving |

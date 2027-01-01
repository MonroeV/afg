# BuildZone: notes for Claude

A voxel multiplayer building game for kids. The `server.js` Node server runs on the owner's
Raspberry Pi, and players use browsers. three.js 0.187 is served from `node_modules`. There is no
build step: plain ES modules in `public/js`. Rules shared by the server and the browser are in
`public/js/shared`. Single player runs the same `GameRoom` inside the browser
(`network.js` `connectOffline`) and saves to IndexedDB.

## Always
- **Get the latest first.** The owner commits too. Run `git pull` before starting and again
  before committing. Work on `main` and push with `git push -u origin main`.
- **Never lose builds.** World changes go in a save upgrade:
  - bump `SAVE_VERSION`;
  - add `upgradeToN()`, called from both upgrade chains in `load()` in `shared/game.js`;
  - add only, into empty spots on unclaimed land;
  - never touch claimed land or anyone's vehicles.
  New worlds get the same change from `shared/worldgen.js`. The server backs up the save before
  upgrading.
- **Kids first.** Keep on-screen text short and in plain words: `'⛏️ You can\'t dig here.'`. Never
  emoji instead of instructions (the owner: they're confusing). A single emoji can stand for
  something once words have shown what it means ("costs 57 🪙", then 🪙 12 on a counter).
- **Cheap laptops.** No new per-frame allocations, real lights or extra draw calls. Merge
  geometry (`mergeParts` in `cars.js`, `fewerParts` in `models.js`). Far meshes are hidden by
  `farcull.js`, and `power.js` handles Auto quality.
- **Every change:**
  - bump the version in `package.json` (1.24.0 → 1.25.0);
  - add README notes (the feature list, "since vX");
  - make one commit titled `vX.YY: what changed`, ending with the attribution lines this session
    gives you, then push.
  - Never commit `package-lock.json` or `data/`.
  - No model names in commits.
- Keep the owner's name and email private.

## Splitting main.js, one step per change
`SPLIT-PLAN.md` moves `main.js` into smaller files a little at a time. After finishing (and pushing)
any change the owner asks for, do **one** step: the next unticked one, as its own commit and version.
Read its "Each time" and "How a piece moves" parts first. No step for a plain question, when the owner
says to skip it, or while something they've reported is still broken.

## Saving tokens
- Never read `README.md` (2.3k lines), `main.js` (9.2k), `game.js` (6.1k) or `cars.js` (3.6k)
  whole. Use `grep -n`, then `sed -n 'A,Bp' file`. The code comments explain why things are done.
- File map: `sed -n '/^## How the code is organized/,/^### Ideas/p' README.md`
- Search with Grep and Glob yourself rather than spawning subagents.

## Checking work (each prints a few lines)
- `tools/lint.sh`: ESLint. Prints `lint ok`. It installs into `tools/.lint` and never touches
  `package-lock`.
- `node tools/check.mjs`: about 10 s. Covers:
  - a new world, run, saved and loaded back;
  - junk sent to every server message type;
  - loading `data/world.json` if it exists.
- `node tools/smoke.cjs [pic.png]`: headless single player on a throwaway world (its own server).
  It builds, races, opens menus and drives a car (`play` in it: add a step for what you change).
  Prints page errors or `smoke ok`. `SHOWROOM=1` checks `/showroom.html` (every block, vehicle,
  person, pet and animal) instead.
- Heavier, needing `npm start` first: `tools/perf-check.cjs` (draw calls per spot) and
  `tools/stutter-check.cjs`.
- **Headless Chromium has no GPU.** It's slow, so frame times mean nothing. Take screenshots with
  CDP `Page.captureScreenshot`, because `page.screenshot` can hang on fonts. Look at small
  screenshots: 900×560 is enough.
- **Debug handles in the page:** `window.buildzone` (`world`, `player`, `cars`, `myCar`, `net`,
  `requestEnter`, `getOut`, `keys`…). In single player, `net.local.room` and `net.local.client`
  are the server side; for example, give a badge with
  `room.wallet(client).badges.push('tunnel'); room.sendWallet(client)`.

## Where things are
- **Blocks:** `shared/blocks.js` `BLOCKS` (id → definition).
  - A block value is `id | meta << 8` (`makeBlock`, `blockMeta`); `stack(item, floor)` puts a
    thing on a floor.
  - Facing meta 0 faces +z.
  - Flat, plant, ladder, rail and picture shapes aren't solid.
- **The world:** x and z run from -640 to 639.
  - y = -1 is the ground layer, which can be dug into holes; they heal after 120 s.
  - The secret tunnels are at y -2 to -9 (`shared/underground.js`). Only Tunnel Diggers see them.
  - Bedrock is below that, and there's snow north of `SNOW_LINE`.
- **Server (`shared/game.js` `GameRoom`):**
  - `handlers = {…}` has one entry per message `t`; the browser sends with `net.send({ t, … })`
    and listens with `net.on(t, …)` in `main.js`.
  - Useful calls: `tick`, `serialize`/`load`, `allow(client, kind, perSec, burst)` for rate
    limits, `perk(client, club)`, `canBuild(claims, name, x, z)`, `broadcast`, `tellDiggers`.
- **Browser drawing:**
  - `world.js` uses one InstancedMesh per block kind per 64×64 chunk.
  - `ground.js` draws the grass, holes and tunnels (32×32 chunks, redrawn by `flush`).
  - `daynight.js` handles the sky and lights; `effects.js` the particles.
  - Settings are kept in localStorage `buildzone`.
- **Places:** each has a builder in `shared/<place>.js`. It's called from `generateWorld`
  (deterministic) and, for saved worlds, from an `upgradeToN` using the same free-land checks.
- **Paradise Island** (x from 1000 to 1319; `ISLE`, `offMap` in `blocks.js`): `shared/isle.js`,
  `airline.js` (`client.region`: `main`, `isle` or `air`), `citycrew.js`; `airlineui.js` in the
  browser. The city builders replace anything there that isn't on claimed land. Test for the edge
  of the world with `offMap(x, z)`, not `WORLD.min`/`max`.
- **Vehicles:**
  - `shared/vehicles.js` holds the specs;
  - `cars.js` builds the models (`buildCarModel`) and handles driving (`drive` → `driveCar`, `fly`, `flyEasy`,
    `flyPlane`, `sail`, `driveSkate`, `driveBorer`);
  - the server takes `car_state`.
  - New vehicles are parked from `shared/farcountry.js` and `worldgen` (cars closer than 5 blocks
    are dropped), plus an upgrade.
- **Updating the Pi:** see README "Updating the game": `git pull`, then restart with `npm start`.

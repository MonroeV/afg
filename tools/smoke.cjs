#!/usr/bin/env node
// Does the game load and run in a browser without errors? Starts its own server on a throwaway
// world (never your data/ folder), opens single player in headless Chromium, plays for a few
// seconds (builds and breaks a block, runs a race, opens the menus, drives a car: see play below),
// and prints the page's errors (or "smoke ok"). Exits 1 on errors, or if any of that didn't work.
//
//   node tools/smoke.cjs                 (SECONDS=20 to play longer)
//   node tools/smoke.cjs shot.png        (also saves a picture)
//   SHOWROOM=1 node tools/smoke.cjs      (the showroom page instead: every object loads)
//
// Needs Playwright with Chromium (already in Claude's cloud sessions; elsewhere:
// npm install --no-save playwright && npx playwright install chromium). A headless browser has
// no graphics chip: it's slow, so only errors mean anything here (for how heavy the game is to
// draw, see tools/perf-check.cjs).
const { spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

let PORT; // (a free one, from the computer: some numbers, like 5061, Chromium won't open)
const SECONDS = Number(process.env.SECONDS) || 8;
const SHOT = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Plays a little, a step at a time. Each step does something in the page, then waits until it has
// worked (a headless browser may draw only a frame or two a second, so nothing goes by the clock).
async function play(page, errors) {
  const step = async (what, act, done, arg) => {
    try {
      await page.evaluate(act, arg);
      await page.waitForFunction(done, arg, { timeout: 15000, polling: 100 });
    } catch (e) {
      const at = await page.evaluate(() => {
        const b = window.buildzone, h = b.hit;
        return JSON.stringify({ pos: b.player.pos.toArray().map(n => +n.toFixed(1)), pitch: b.player.pitch, hit: h && { block: h.block, ground: !!h.ground, value: h.value }, car: b.myCar?.kind });
      });
      errors.push(`play: couldn't ${what} (${e.message.split('\n')[0]}) ${at}`);
    }
  };
  const key = code => page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c })), code);
  const shown = id => `!document.getElementById('${id}').classList.contains('hidden')`;

  // A flat, empty, unclaimed bit of ground, looking down at it a few steps ahead.
  await step('find somewhere to build', () => {
    const b = window.buildzone, w = b.world;
    const free = (x, z) => {
      for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) {
        if (!w.isSolid(x + dx, -1, z + dz)) return false;
        for (let y = 0; y < 5; y++) if (w.get(x + dx, y, z + dz)) return false;
      }
      return !b.claims.some(c => x + 8 > c.x1 && x - 8 < c.x2 && z + 8 > c.z1 && z - 8 < c.z2)
        && ![...b.cars.list.values()].some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 12);
    };
    for (let d = 20; d < 500 && !b.smokeSpot; d += 7) for (const [x, z] of [[d, d], [-d, d], [d, -d], [-d, -d], [d, 0], [-d, 0], [0, d], [0, -d]]) {
      if (free(x, z)) {
        b.smokeSpot = [x, z];
        break;
      }
    }
    b.player.pos.set(b.smokeSpot[0] + 0.5, 0, b.smokeSpot[1] + 0.5);
    b.player.vel.set(0, 0, 0);
    b.player.pitch = -0.6;
  }, () => window.buildzone.hit?.ground);

  const hold = item => page.evaluate(i => (window.buildzone.settings.hotbar[window.buildzone.hud.selected] = i), item);
  await hold(5);
  await step('place a block', () => {
    const b = window.buildzone;
    b.smokeCell = b.hit.place.slice();
    b.useItem();
  }, () => window.buildzone.world.get(...window.buildzone.smokeCell) && window.buildzone.hit && !window.buildzone.hit.ground);
  await hold('brush');
  await step('paint one side of it', () => window.buildzone.useItem(), () => window.buildzone.world.facePaint(window.buildzone.smokeCell.join())?.filter(c => c >= 0).length === 1);
  await hold('hammer');
  await step('break it again', () => {
    for (let i = 0; i < 3; i++) window.buildzone.useItem();
  }, () => !window.buildzone.world.get(...window.buildzone.smokeCell));

  // A race: on to a start line, off it, and over a finish line.
  const line = async (what, kind, done) => {
    await step(what, async k => {
      const b = window.buildzone, { BLOCKS } = await import('./js/shared/blocks.js');
      const id = Number(Object.keys(BLOCKS).find(i => BLOCKS[i].race === k));
      const p = b.player.pos;
      b.world.set(Math.floor(p.x), Math.floor(p.y + 0.05), Math.floor(p.z), id); // (only drawn here: the server isn't told)
    }, done, kind);
  };
  await line('stand on a race\'s start line', 'start', () => window.buildzone.race.running && window.buildzone.race.line?.startsWith('start'));
  await step('start the race', () => (window.buildzone.player.pos.x += 2), () => window.buildzone.race.running && !window.buildzone.race.line);
  await page.waitForTimeout(1100); // (a race under a second doesn't count)
  await line('finish the race', 'finish', () => !window.buildzone.race.running && window.buildzone.race.line?.startsWith('finish'));

  // Bubbles, a photo, and the HUD put away and brought back.
  await hold('bubbles');
  await step('blow bubbles', () => window.buildzone.useItem(), () => window.buildzone.effects.bubbles.count > 0);
  await hold('camera');
  const photo = page.waitForEvent('download', { timeout: 15000 }).catch(() => errors.push("play: couldn't take a photo (nothing was saved)"));
  await page.evaluate(() => window.buildzone.useItem());
  await photo;
  const hudAway = () => document.getElementById('hud').classList.contains('photo-mode');
  await key('KeyH');
  await step('hide the HUD', () => {}, hudAway);
  await key('KeyH');
  await step('bring the HUD back', () => {}, `!(${hudAway})()`);

  // A music block: put one down (the next one's a note higher), step on it, and change its note.
  await step('place a music block', async () => {
    const b = window.buildzone, { BLOCKS } = await import('./js/shared/blocks.js');
    b.notes = 0;
    const note = b.sounds.note;
    b.sounds.note = function (...a) {
      b.notes++;
      return note.apply(this, a);
    };
    b.player.pos.set(b.smokeSpot[0] + 0.5, 0, b.smokeSpot[1] + 0.5);
    b.settings.hotbar[b.hud.selected] = Number(Object.keys(BLOCKS).find(i => BLOCKS[i].music));
    await new Promise(r => setTimeout(r, 1500)); // (a frame or two, to be looking at the ground there)
    b.smokeCell = b.hit.place.slice();
    b.useItem();
  }, () => window.buildzone.notes === 1 && window.buildzone.hit?.block.join() === window.buildzone.smokeCell.join());
  await step('change its note', () => window.buildzone.interact(), () => {
    const b = window.buildzone;
    return b.notes === 2 && b.world.get(...b.smokeCell) >> 8 === 1;
  });
  await step('step on it', () => {
    const b = window.buildzone, [x, y, z] = b.smokeCell;
    b.player.pos.set(x + 0.5, y + 1, z + 0.5);
    b.player.vel.set(0, 0, 0);
  }, () => window.buildzone.notes === 3);

  // A ladder up a wall (three blocks tall, only drawn here), then a railing on the ground behind us.
  await step('put up a ladder', async () => {
    const b = window.buildzone, { LADDER } = await import('./js/items.js'), x = b.smokeSpot[0] + 3, z = b.smokeSpot[1]; // (beside the music block)
    for (let y = 0; y < 3; y++) b.world.set(x, y, z - 3, 3);
    b.smokeLadder = LADDER;
    b.player.pos.set(x + 0.5, 0, z + 0.5);
    b.player.vel.set(0, 0, 0);
    b.player.yaw = b.player.pitch = 0;
    b.settings.hotbar[b.hud.selected] = LADDER;
    for (let i = 0; i < 50 && b.hit?.block[2] !== z - 3; i++) await new Promise(r => setTimeout(r, 100));
    b.useItem();
  }, () => [0, 1, 2].every(y => (window.buildzone.world.get(window.buildzone.smokeSpot[0] + 3, y, window.buildzone.smokeSpot[1] - 2) & 255) === window.buildzone.smokeLadder));
  await step('put up a railing', async () => {
    const b = window.buildzone, { RAILING } = await import('./js/world.js');
    b.player.yaw = Math.PI;
    b.player.pitch = -0.6;
    b.settings.hotbar[b.hud.selected] = b.smokeRail = RAILING;
    for (let i = 0; i < 50 && !(b.hit?.ground && b.hit.block[2] > b.smokeSpot[1]); i++) await new Promise(r => setTimeout(r, 100));
    b.smokeCell = [b.hit.block[0], 0, b.hit.block[2]];
    b.useItem();
  }, () => (window.buildzone.world.get(...window.buildzone.smokeCell) & 255) === window.buildzone.smokeRail);
  await page.evaluate(() => (window.buildzone.player.yaw = 0));

  // Skis, as from the lodge's ski rack: they go on, and come off again.
  await step('put on skis', () => window.buildzone.net.local.client.send({ t: 'gear_found', gear: 'skis', again: false }), () => window.buildzone.hud.wearing('skis'));
  await step('take them off', () => window.buildzone.hud.toggleGear('skis'), () => !window.buildzone.hud.wearing('skis'));

  // Snow falls up north, and not in town.
  const snowing = '!!window.buildzone.scene.children.find(o => o.isPoints && o.visible && o.geometry.attributes.position.count === 700 && o.material.size === 0.14)';
  await step('have no snow in town', () => {}, `!${snowing.slice(2)}`);
  await step('see snow up north', async () => {
    const b = window.buildzone, { SNOW_LINE } = await import('./js/shared/blocks.js');
    b.player.pos.set(b.smokeSpot[0], 40, SNOW_LINE - 30);
  }, snowing);

  // A snowball and a water balloon: up in the air, and gone again once they've landed. Then the sled.
  const use = item => {
    const b = window.buildzone;
    b.settings.hotbar[b.hud.selected] = item;
    b.useItem();
  };
  const inAir = () => window.buildzone.flying.length > 0, landed = () => !window.buildzone.flying.length;
  for (const [what, item] of [['a snowball', 'snowball'], ['a water balloon', 'waterballoon']]) {
    await step(`throw ${what}`, use, inAir, item);
    await step(`see ${what} land`, () => {}, landed);
  }
  await step('land in the snow', () => {}, () => window.buildzone.player.onGround);
  await step('hop on the sled', use, () => window.buildzone.player.sledding, 'sled');
  await step('hop off the sled', use, () => !window.buildzone.player.sledding, 'sled');

  // The menus, by key where there is one: open, and shut again.
  const shut = () => !document.pointerLockElement;
  await step('open the item menu', () => window.buildzone.toggleInventory(true), shown('inventory'));
  await step('close the item menu', () => document.getElementById('inventory-done').click(), `!(${shown('inventory')})`);
  await key('KeyJ');
  await step('open the badge book', shut, () => window.buildzone.book.open);
  await key('Escape');
  await step('close the badge book', shut, () => !window.buildzone.book.open);
  await key('KeyL');
  await step('open the lunchbox', shut, () => window.buildzone.lunchbox.open);
  await key('Escape');
  await step('close the lunchbox', shut, () => !window.buildzone.lunchbox.open);

  // Builders for hire: the big green button says what's next. No land yet: the Land Flag, please.
  const go = text => `document.querySelector('#builders-foot button')?.textContent.includes('${text}')`;
  const press = () => document.querySelector('#builders-foot button').click();
  await step('be told to get land for a house', () => window.buildzone.builderUI.show(), go('Get land · 17 × 17'));
  await step('get the Land Flag for it', press, () => {
    const b = window.buildzone;
    return !b.builderUI.open && b.hud.item === 'claim' && b.builderUI.landHint(null).includes('17 × 17');
  });
  await step('claim land that\'s big enough', () => {
    const b = window.buildzone, [x, z] = b.smokeSpot;
    b.net.send({ t: 'claim', x0: x - 8, z0: z - 8, x1: x + 8, z1: z + 8 });
  }, () => window.buildzone.claims.length && !window.buildzone.builderUI.need);
  await step('be ready to pick the spot', () => window.buildzone.builderUI.show(), go('Pick the spot'));
  const plan = name => [...document.querySelectorAll('.bld-plans button')].find(b => b.textContent.includes(name)).click();
  await step('be told a mansion needs more land', plan, go('More Land · 35 × 32'), 'Mega Mansion');
  await step('be shown the way to the store', press, () => !window.buildzone.builderUI.open && !document.querySelector('[data-row=find]').classList.contains('hidden'));
  await step('pick a house again', async () => {
    window.buildzone.builderUI.show();
    [...document.querySelectorAll('.bld-plans button')].find(b => b.textContent.includes('Family House')).click();
  }, go('Pick the spot'));
  await step('pick its spot', press, () => window.buildzone.builderUI.placing && !window.buildzone.builderUI.open);
  await step('never mind, and open the builders again', () => window.buildzone.builderUI.show(), () => !window.buildzone.builderUI.placing && window.buildzone.builderUI.open);
  await step('close the builders', () => document.getElementById('builders-close').click(), () => !window.buildzone.builderUI.open);

  // Into the nearest car anyone can drive, along a bit, and out.
  await step('get in a car', () => {
    const b = window.buildzone, p = b.player.pos;
    const free = [...b.cars.list.values()].filter(c => !c.price && !c.owner && !c.driver && !c.spec.flying && !c.spec.boat && !c.spec.borer && !c.spec.skate && !c.spec.walkIn);
    const car = free.sort((a, c) => a.pos.distanceTo(p) - c.pos.distanceTo(p))[0];
    p.copy(car.pos);
    p.x += 2;
    b.requestEnter(car);
  }, () => window.buildzone.myCar);
  await step('drive it', () => {
    const b = window.buildzone;
    b.smokeFrom = b.myCar.pos.clone();
    b.keys.add('KeyW');
  }, () => window.buildzone.myCar?.pos.distanceTo(window.buildzone.smokeFrom) > 0.5);
  await step('get out', () => {
    window.buildzone.keys.delete('KeyW');
    window.buildzone.getOut();
  }, () => !window.buildzone.myCar);

  // The gas truck in its spot at the station, and its helper coming out with the hose.
  await step('see the gas truck fill up its station', () => {
    const b = window.buildzone, gas = b.net.local.room.gas, t = gas.trucks[0];
    b.player.pos.set(t.depot.x, 0, t.depot.z - 7);
    gas.jumpHome(t, gas.vehicle(t));
    gas.hookUp(t, gas.vehicle(t), t.depot.fill);
  }, () => window.buildzone.gasPumps.hoses.some(h => h.mesh.visible));
  await step('see the gas truck put its hose away', () => {}, () => !window.buildzone.gasPumps.hoses.some(h => h.truck));
}

const freePort = () => new Promise((ok, fail) => {
  const s = net.createServer().on('error', fail).listen(0, () => {
    const { port } = s.address();
    s.close(() => ok(port));
  });
});

(async () => {
  PORT = await freePort();
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'buildzone-smoke-'));
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), DATA_DIR: data }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  server.stdout.on('data', d => (log += d));
  server.stderr.on('data', d => (log += d));
  const stop = code => {
    server.kill();
    fs.rmSync(data, { recursive: true, force: true });
    process.exit(code);
  };
  for (let i = 0; i < 240 && !/running at/.test(log); i++) await sleep(250);
  if (!/running at/.test(log)) {
    console.log(`server didn't start:\n${log.slice(-1500)}`);
    stop(1);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  const t0 = Date.now();
  if (process.env.SHOWROOM) {
    await page.goto(`http://localhost:${PORT}/showroom.html`);
    await page.waitForFunction(() => window.showroom);
    console.log(`showroom: ${await page.evaluate(() => window.showroom.exhibits.length)} exhibits (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } else {
    await page.addInitScript(() => {
      localStorage.setItem('buildzone', JSON.stringify({ name: 'Smoke', quality: 'lowest', qualityMode: 'manual', fps: 60, look: { pet: 'none' } }));
      sessionStorage.setItem('buildzone-autojoin', 'solo'); // (straight into single player, as "Play again" does)
    });
    await page.goto(`http://localhost:${PORT}/?touch`);
    await page.waitForFunction(() => window.buildzone?.net?.local?.room?.world?.size > 1000 && window.buildzone.player);
    await page.waitForFunction(() => document.getElementById('menu').classList.contains('hidden')); // (joined, and put where we start)
    console.log(`single player loaded (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    await page.evaluate(() => window.buildzone.keys.add('KeyW')); // (walk a little)
    await sleep(2000);
    await page.evaluate(() => window.buildzone.keys.delete('KeyW'));
    const t1 = Date.now();
    await play(page, errors);
    console.log(`played (${((Date.now() - t1) / 1000).toFixed(1)} s)`);
  }
  await sleep(SECONDS * 1000);

  if (SHOT) {
    const cdp = await page.context().newCDPSession(page); // (page.screenshot can hang waiting for fonts)
    const { data: png } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(SHOT, Buffer.from(png, 'base64'));
    console.log(`picture: ${SHOT}`);
  }
  await browser.close();
  if (errors.length) {
    console.log(`ERRORS (${errors.length}):\n  ${[...new Set(errors)].slice(0, 15).join('\n  ')}`);
    stop(1);
  }
  console.log('smoke ok');
  stop(0);
})().catch(e => {
  console.log(`smoke failed: ${e.message}`);
  process.exit(1);
});

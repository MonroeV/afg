#!/usr/bin/env node
// How heavy is the game to draw and run? (Since v0.83.) Joins a running BuildZone server in a
// headless browser, stands at a few busy spots, and measures, per frame:
//   - draw calls and triangles for the town (fewer = easier on integrated graphics),
//   - how long the game's own code takes, in total and for each part (vehicles, townspeople…),
//   - the JavaScript memory in use.
// The frame rate itself isn't meaningful here (a headless browser draws without a graphics chip),
// but these numbers are, and they're comparable from one version to the next.
//
//   npm start                                  (in another terminal)
//   node tools/perf-check.cjs                  (Lowest graphics)
//   QUALITY=high node tools/perf-check.cjs     (or medium, low)
//   URL=http://localhost:5010 node tools/perf-check.cjs
//
// Needs Playwright with Chromium: npm install --no-save playwright && npx playwright install chromium
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const URL = process.env.URL || 'http://localhost:5010';
const QUALITY = process.env.QUALITY || 'lowest';
const SECONDS = Number(process.env.SECONDS) || 8;

// Where to stand: the town square, the airport apron, Fun Land and the car dealership (busy spots:
// lots of vehicles, people, rides). From this server's saved world if it's here.
let places = {};
try {
  const bytes = fs.readFileSync(path.join(__dirname, '..', 'data', 'world.json'));
  places = JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? require('zlib').gunzipSync(bytes) : bytes).toString('utf8')).places || {};
} catch { /* not on this computer: use where they usually are */ }
const at = (key, fallback) => (places[key] ? [places[key].x, places[key].z] : fallback);
const SPOTS = [
  ['town square', at('plaza', [0, 0])],
  ['airport', at('airport', [263, 425])],
  ['Fun Land', at('funland', [-450, 244])],
  ['car dealer', at('dealer', [452, -171])],
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(q => {
    localStorage.setItem('buildzone', JSON.stringify({ name: 'PerfCheck', quality: q, qualityMode: 'manual', fps: 60, look: { pet: 'none' } }));
    // Time everything the game does each frame (it all runs from requestAnimationFrame).
    const raf = window.requestAnimationFrame.bind(window);
    window.__perf = { js: 0, frames: 0 };
    window.requestAnimationFrame = cb => raf(t => {
      const s = performance.now();
      try { cb(t); } finally { window.__perf.js += performance.now() - s; window.__perf.frames++; }
    });
  }, QUALITY);
  await page.goto(`${URL}/?touch`);
  await page.waitForSelector('#join-form:not(.hidden)');
  await page.click('#play');
  await page.waitForFunction(() => !document.getElementById('ask').classList.contains('hidden') || document.getElementById('menu').classList.contains('hidden'), null, { timeout: 120000 });
  await page.evaluate(() => !document.getElementById('ask').classList.contains('hidden') && document.getElementById('ask-no').click());
  await page.waitForFunction(() => window.buildzone?.player && document.getElementById('menu').classList.contains('hidden'));
  await sleep(4000);

  // Time each part of the game separately.
  await page.evaluate(() => {
    const b = window.buildzone, T = (window.__parts = {});
    const wrap = (name, obj, fn = 'update') => {
      if (!obj || typeof obj[fn] !== 'function') return;
      const f = obj[fn].bind(obj);
      obj[fn] = (...a) => {
        const s = performance.now();
        try { return f(...a); } finally { T[name] = (T[name] || 0) + performance.now() - s; }
      };
    };
    wrap('vehicles', b.cars);
    wrap('players', b.avatars);
    for (const n of b.npcs.values()) wrap('townspeople', n);
    wrap('sky & lamps', b.sky);
    wrap('world', b.world);
    wrap('effects', b.effects);
    wrap('fireworks', b.fireworks);
    wrap('seasons', b.seasonLook);
    wrap('weather', b.weather);
    wrap('TVs', b.tvs);
    wrap('train', b.loopExpress);
    wrap('rides', b.funRides);
    wrap('zoo', b.zooAnimals);
    wrap('farm', b.farmAnimals);
    wrap('karts', b.kartUI);
    wrap('rocket', b.rocketUI);
    wrap('stadium', b.stadiumUI);
    wrap('golf', b.golfUI);
    wrap('cinema', b.cinemaUI);
    wrap('airport lights', b.airportLights);
    wrap('hand view', b.view);
    // Drawing: the time to send everything to the graphics card, and how much there was.
    const r = b.renderer, render = r.render.bind(r);
    window.__draw = { calls: 0, tris: 0, n: 0 };
    r.render = (scene, cam) => {
      const s = performance.now();
      render(scene, cam);
      T.drawing = (T.drawing || 0) + performance.now() - s;
      if (scene === b.scene && cam === b.camera) Object.assign(window.__draw, { calls: window.__draw.calls + r.info.render.calls, tris: window.__draw.tris + r.info.render.triangles, n: window.__draw.n + 1 });
    };
  });

  const results = [];
  for (const [name, [x, z]] of SPOTS) {
    // Stand 22 blocks off, up a little, looking at it.
    await page.evaluate(([x, z]) => {
      const p = window.buildzone.player;
      p.flying = true;
      p.vel.set(0, 0, 0);
      p.pos.set(x + 16, 7, z + 16);
      p.yaw = Math.atan2(16, 16);
      p.pitch = -0.25;
      window.buildzone.sky.time = 140;
    }, [x, z]);
    await sleep(5000);
    await page.evaluate(() => {
      window.__perf.js = 0;
      window.__perf.frames = 0;
      for (const k in window.__parts) window.__parts[k] = 0;
      Object.assign(window.__draw, { calls: 0, tris: 0, n: 0 });
    });
    await sleep(SECONDS * 1000);
    const r = await page.evaluate(() => {
      const f = Math.max(1, window.__perf.frames), d = window.__draw, parts = {};
      for (const [k, v] of Object.entries(window.__parts)) if (v / f >= 0.05) parts[k] = +(v / f).toFixed(2);
      return {
        frames: window.__perf.frames,
        jsPerFrame: +(window.__perf.js / f).toFixed(1),
        drawCalls: Math.round(d.calls / Math.max(1, d.n)),
        triangles: Math.round(d.tris / Math.max(1, d.n)),
        heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
        parts,
      };
    });
    results.push([name, r]);
  }

  console.log(`\nBuildZone performance check: ${QUALITY} graphics, ${SECONDS} s at each spot\n`);
  for (const [name, r] of results) {
    console.log(`${name.padEnd(12)} draw calls ${String(r.drawCalls).padStart(5)} | triangles ${String(r.triangles).padStart(8)} | game code ${String(r.jsPerFrame).padStart(5)} ms/frame | memory ${r.heapMB} MB`);
    const top = Object.entries(r.parts).sort((a, b) => b[1] - a[1]).slice(0, 8);
    console.log(`             ${top.map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  }
  if (errors.length) console.log('\nPage errors:', errors.slice(0, 5));
  await browser.close();
})().catch(e => {
  console.error(e);
  process.exit(1);
});

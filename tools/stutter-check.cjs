#!/usr/bin/env node
// Does the game stutter? (Since v0.86.) perf-check.cjs measures the average frame; this looks
// for the odd frame that's much heavier than the rest (that's what a stutter is). It joins a
// running BuildZone server in a headless browser, flies slowly round the town square, and
// counts, for every frame, the draw calls of every picture drawn in it (your view and its
// shadows, the reflections, the BZ Live TV picture) and the game's own time. It also counts the
// shaders compiled during play (each one can freeze a frame on a laptop's graphics).
//
//   npm start                                  (in another terminal)
//   node tools/stutter-check.cjs               (Medium graphics, 25 seconds)
//   QUALITY=high SECONDS=40 node tools/stutter-check.cjs
//   TV=1 QUALITY=low node tools/stutter-check.cjs   (as if a TV nearby were on BZ Live)
//
// A headless browser draws without a graphics chip (a frame or two a second), so the times
// are slow; compare them before and after a change. Draw calls are the same as on a real
// computer. Needs Playwright with Chromium (see perf-check.cjs).
const fs = require('fs');
const { chromium } = require('playwright');

const URL = process.env.URL || 'http://localhost:5010';
const QUALITY = process.env.QUALITY || 'medium';
const SECONDS = Number(process.env.SECONDS) || 25;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(q => {
    localStorage.setItem('buildzone', JSON.stringify({ name: 'StutterCheck', quality: q, qualityMode: 'manual', fps: 60, look: { pet: 'none' } }));
    // Each frame: its draw calls (all pictures drawn in it) and the game's time.
    const raf = window.requestAnimationFrame.bind(window);
    window.__frames = [];
    window.__rec = false;
    window.requestAnimationFrame = cb => raf(t => {
      const r = window.buildzone?.renderer, f = { calls: 0, passes: {}, ms: 0, shaders: 0 };
      if (r) {
        r.info.autoReset = false;
        r.info.reset();
        window.__cur = f;
      }
      const s = performance.now();
      try {
        cb(t);
      } finally {
        f.ms = performance.now() - s;
        if (r) Object.assign(f, { calls: r.info.render.calls, shaders: r.info.programs?.length || 0 });
        if (window.__rec && f.calls) window.__frames.push(f);
      }
    });
  }, QUALITY);
  await page.goto(`${URL}/?touch`);
  await page.waitForSelector('#join-form:not(.hidden)');
  await page.click('#play');
  await page.waitForFunction(() => !document.getElementById('ask').classList.contains('hidden') || document.getElementById('menu').classList.contains('hidden'), null, { timeout: 120000 });
  await page.evaluate(() => !document.getElementById('ask').classList.contains('hidden') && document.getElementById('ask-no').click());
  await page.waitForFunction(() => window.buildzone?.player && document.getElementById('menu').classList.contains('hidden'));
  await page.evaluate(tv => {
    const b = window.buildzone, r = b.renderer, render = r.render.bind(r);
    // Which picture each draw call was for.
    r.render = (scene, cam) => {
      const before = r.info.render.calls, target = r.getRenderTarget();
      render(scene, cam);
      const f = window.__cur;
      if (!f) return;
      const kind = target?.isWebGLCubeRenderTarget ? 'reflections' : cam === b.newsCam ? 'TV' : scene === b.scene ? 'your view (and shadows)' : 'other';
      f.passes[kind] = (f.passes[kind] || 0) + r.info.render.calls - before;
    };
    if (tv) {
      const up = b.tvs.update.bind(b.tvs);
      b.tvs.update = (...a) => {
        const res = up(...a);
        b.tvs.wantsLive = true;
        return res;
      };
    }
    const p = b.player;
    p.flying = true;
    p.vel.set(0, 0, 0);
    p.pos.set(40, 6, 0);
  }, !!process.env.TV);
  await sleep(6000);
  await page.evaluate(() => (window.__rec = true));
  // Round the town square, about 4 blocks a second (the reflections are retaken as you go).
  const t0 = Date.now();
  while (Date.now() - t0 < SECONDS * 1000) {
    await page.evaluate(k => {
      const p = window.buildzone.player, a = k * 0.03;
      p.pos.set(Math.cos(a) * 40, 6, Math.sin(a) * 40);
      p.yaw = -a;
    }, (Date.now() - t0) / 250);
    await sleep(250);
  }
  const frames = await page.evaluate(() => window.__frames);
  await browser.close();
  if (!frames.length) throw new Error('no frames recorded');

  const sorted = key => frames.map(f => f[key]).sort((a, b) => a - b);
  const at = (list, p) => list[Math.min(list.length - 1, Math.floor(list.length * p))];
  const calls = sorted('calls'), ms = sorted('ms');
  console.log(`\nBuildZone stutter check: ${QUALITY} graphics, ${frames.length} frames over ${SECONDS} s${process.env.TV ? ', BZ Live on a TV nearby' : ''}\n`);
  console.log(`draw calls a frame:   usual ${at(calls, 0.5)} | 1 frame in 20 ${at(calls, 0.95)} | worst ${calls.at(-1)}`);
  console.log(`game's time a frame:  usual ${at(ms, 0.5).toFixed(1)} ms | 1 frame in 20 ${at(ms, 0.95).toFixed(1)} ms | worst ${ms.at(-1).toFixed(1)} ms`);
  const heavy = frames.filter(f => f.calls > at(calls, 0.5) * 1.5);
  console.log(`frames half as heavy again as usual: ${heavy.length}`);
  const kinds = {};
  for (const f of frames) for (const [k, v] of Object.entries(f.passes)) (kinds[k] ??= []).push(v);
  for (const [k, v] of Object.entries(kinds)) console.log(`  ${k}: in ${v.length} frames, ${Math.round(v.reduce((a, b) => a + b, 0) / v.length)} draw calls each time`);
  const worst = [...frames].sort((a, b) => b.calls - a.calls)[0];
  console.log(`the worst frame: ${Object.entries(worst.passes).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`shaders compiled during play: ${frames.at(-1).shaders - frames[0].shaders}`);
  if (errors.length) console.log('\nPage errors:', errors.slice(0, 5));
})().catch(e => {
  console.error(e);
  process.exit(1);
});

#!/usr/bin/env node
// Does the game load and run in a browser without errors? Starts its own server on a throwaway
// world (never your data/ folder), opens single player in headless Chromium, plays for a few
// seconds, and prints the page's errors (or "smoke ok"). Exits 1 on errors.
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
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const PORT = 5000 + Math.floor(Math.random() * 900);
const SECONDS = Number(process.env.SECONDS) || 8;
const SHOT = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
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
    console.log(`single player loaded (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    await page.evaluate(() => window.buildzone.keys.add('KeyW')); // (walk a little)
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

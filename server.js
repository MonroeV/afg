// BuildZone server: serves the game files and keeps everyone's world in sync.
// The actual game rules live in public/js/shared/game.js.
import http from 'node:http';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { GameRoom, SAVE_VERSION } from './public/js/shared/game.js';
import { HOLIDAYS } from './public/js/shared/holidays.js';
import { CharacterStore } from './public/js/shared/characters.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5010;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data'); // (DATA_DIR: a different folder, e.g. a throwaway world for tools/smoke.cjs)
const WORLD_FILE = path.join(DATA_DIR, 'world.json');
const CHARACTERS_FILE = path.join(DATA_DIR, 'characters.json');

// ---------- Static file serving ----------

const THREE_VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/three/package.json'), 'utf8')).version;
  } catch {
    return '0';
  }
})();
const STATIC_ROOTS = [
  { prefix: `/vendor/three@${THREE_VERSION}/`, dir: path.join(ROOT, 'node_modules/three'), versioned: true },
  { prefix: '/vendor/three/', dir: path.join(ROOT, 'node_modules/three') },
  { prefix: '/', dir: path.join(ROOT, 'public') },
];
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
};

// The game's text files (scripts, styles) are sent gzipped: under a third of the size, so the
// first visit is quicker. Each is squeezed once, the first time it's asked for, and kept in memory
// (about 1.5 MB in all) until the file changes. Sounds and pictures are already compressed.
const SQUEEZE = new Set(['.html', '.js', '.css', '.json', '.svg']);
const squeezed = new Map(); // file -> { size, mtimeMs, data: a promise of the gzipped bytes }
const takesGzip = req => /\bgzip\b(?!\s*;\s*q=0(\.0*)?\s*(,|$))/i.test(req.headers['accept-encoding'] || '');
const gzip = data => new Promise((ok, fail) => zlib.gzip(data, (err, out) => (err ? fail(err) : ok(out))));
function gzipped(file, st) {
  let g = squeezed.get(file);
  if (!g || g.size !== st.size || g.mtimeMs !== st.mtimeMs) {
    g = { size: st.size, mtimeMs: st.mtimeMs, data: fs.promises.readFile(file).then(gzip) };
    squeezed.set(file, g);
    g.data.catch(() => squeezed.delete(file)); // (try again next time)
  }
  return g.data;
}

// Which version of each game file this server has: a fingerprint of what's in it. The page
// asks for every file with its fingerprint on the end (js/main.js?v=3f2a…), so whenever a file
// changes, browsers fetch the new one straight away (nobody has to clear their cache), and the
// files that haven't changed come from the browser's own copy without even asking.
const PUBLIC_DIR = path.join(ROOT, 'public');
const hashes = new Map(); // file -> { size, mtimeMs, hash }
function fileVersions() {
  const out = {};
  const walk = d => {
    for (const name of fs.readdirSync(d).sort()) {
      const f = path.join(d, name), st = fs.statSync(f);
      if (st.isDirectory()) walk(f);
      else {
        let h = hashes.get(f);
        if (!h || h.size !== st.size || h.mtimeMs !== st.mtimeMs) {
          h = { size: st.size, mtimeMs: st.mtimeMs, hash: crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 10) };
          hashes.set(f, h);
        }
        out[path.relative(PUBLIC_DIR, f).split(path.sep).join('/')] = h.hash;
      }
    }
  };
  walk(PUBLIC_DIR);
  return out;
}

// The whole game's version (browsers are told it, so one still running older files, in a tab
// left open while the game was updated, can notice and reload itself).
const BUILD = (() => {
  const all = fileVersions(), hash = crypto.createHash('sha1');
  for (const [f, h] of Object.entries(all)) hash.update(`${f}:${h}\n`);
  return hash.update(THREE_VERSION).digest('hex').slice(0, 12);
})();

// The page, with every file it loads asked for by version: the stylesheet, the game's script,
// every module it imports (through the import map), three.js, and the sounds (by the list in
// #bz-files, see js/assets.js).
function versionedPage(html) {
  const v = fileVersions();
  const imports = {
    three: `./vendor/three@${THREE_VERSION}/build/three.module.js`,
    'three/addons/': `./vendor/three@${THREE_VERSION}/examples/jsm/`,
  };
  for (const [f, h] of Object.entries(v)) if (f.startsWith('js/') && f.endsWith('.js')) imports[`./${f}`] = `./${f}?v=${h}`;
  // (Not the hundreds of recordings of people talking: those have their own list, see js/voices.js.)
  const assets = Object.fromEntries(Object.entries(v).filter(([f]) => !f.startsWith('js/') && !f.endsWith('.html') && !(f.startsWith('sounds/people/') && f.endsWith('.m4a'))));
  return html
    .replace('%BUILD%', BUILD)
    .replace(/<script type="importmap">[\s\S]*?<\/script>/, () => `<script type="importmap">${JSON.stringify({ imports })}</script>\n  <script type="application/json" id="bz-files">${JSON.stringify(assets)}</script>`)
    .replace('href="style.css"', `href="style.css?v=${v['style.css'] || BUILD}"`)
    .replace(/src="js\/([\w-]+\.js)"/g, (all, f) => `src="js/${f}?v=${v[`js/${f}`] || BUILD}"`); // (the game's script, or the showroom's)
}

// (A strange request, like a mistyped address, gets an error page: it can never stop the server.)
const server = http.createServer((req, res) => {
  try {
    serve(req, res);
  } catch (err) {
    console.error(`Bad request ${JSON.stringify(String(req.url).slice(0, 100))}: ${err.message}`);
    if (!res.headersSent) res.writeHead(400).end('Bad request');
    else res.destroy();
  }
});

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/characters') {
    charactersApi(req, res);
    return;
  }
  if (url.pathname === '/api/preview') {
    previewApi(res);
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (pathname.includes('\0')) {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (pathname === '/') pathname = '/index.html';

  const root = STATIC_ROOTS.find(r => pathname.startsWith(r.prefix));
  const file = path.normalize(path.join(root.dir, pathname.slice(root.prefix.length)));
  if (!file.startsWith(root.dir + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    // A file asked for by its version (?v=… or a three.js with its version in the path) never
    // changes: browsers can keep it for good. Anything else (the page itself, and files asked
    // for without a version) is checked with us every time (unchanged: a quick "304").
    const versioned = root.versioned || (url.searchParams.has('v') && !file.endsWith('.html'));
    // (Someone asking for part of a file gets that part of the file as it is.)
    const squeeze = SQUEEZE.has(path.extname(file)), gz = squeeze && !req.headers.range && takesGzip(req);
    const etag = `"${st.size}-${Math.round(st.mtimeMs)}-${BUILD}${gz ? '-gz' : ''}"`;
    const headers = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': versioned ? 'public, max-age=31536000, immutable' : 'no-cache', ETag: etag };
    if (squeeze) headers.Vary = 'Accept-Encoding';
    // (A page, the game's or the showroom's, is always sent afresh: it's small, and it lists the
    // newest versions.)
    const page = file.endsWith('.html');
    if (page) delete headers.ETag;
    if (!page && req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers).end();
      return;
    }
    const sendGzipped = data => {
      headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = data.length;
      res.writeHead(200, headers).end(data); // (Node leaves the body out for a HEAD)
    };
    if (page) {
      fs.readFile(file, (readErr, data) => {
        if (readErr) {
          res.writeHead(404).end('Not found');
          return;
        }
        const html = versionedPage(data.toString());
        if (gz) gzip(html).then(sendGzipped, () => res.destroy());
        else res.writeHead(200, headers).end(html);
      });
      return;
    }
    if (gz) {
      gzipped(file, st).then(sendGzipped, () => res.destroy());
      return;
    }
    // Everything else is streamed from the disk a piece at a time (never held whole in memory),
    // and a browser can ask for just part of a file ("Range"): that's how it plays a song while
    // it's still arriving, and starts it partway through (someone joining in the middle).
    headers['Accept-Ranges'] = 'bytes';
    let start = 0, end = st.size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(Number(range[2]), st.size - 1);
      } else start = Math.max(0, st.size - Number(range[2])); // (the last N bytes)
      if (start > end || start >= st.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end();
        return;
      }
      status = 206;
      headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
    }
    headers['Content-Length'] = end - start + 1;
    res.writeHead(status, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy()); // (they stopped listening: stop reading)
    stream.pipe(res);
  });
}

// ---------- Saving and loading ----------

let saveTimer = null, saveDue = 0;
// The world is saved a little while after something changes (not after every block, which
// would wear out a Raspberry Pi's SD card), and written in the background so nobody's game
// stutters while the file is being written. Changes that can wait (only someone getting
// hungrier) are saved within 5 minutes; stopping the server always saves first.
const SAVE_DELAY = 30000, SOFT_SAVE_DELAY = 5 * 60000;
function markDirty(soft) {
  const due = Date.now() + (soft ? SOFT_SAVE_DELAY : SAVE_DELAY);
  if (saveTimer && saveDue <= due) return; // (a save already coming soon enough)
  clearTimeout(saveTimer);
  saveDue = due;
  saveTimer = setTimeout(saveWorld, due - Date.now());
}
// The saved world is gzipped (about a fifth of the size, so a fifth of the writing). Older
// plain-JSON saves still load, and so do backups of either kind.
const GZIP = { level: 1 }; // (quick: 1 MB instead of 4.7 MB, in a few hundredths of a second)
function readSave(file) {
  const bytes = fs.readFileSync(file);
  return (bytes[0] === 0x1f && bytes[1] === 0x8b ? zlib.gunzipSync(bytes) : bytes).toString('utf8');
}
const room = new GameRoom({
  // (Players idle this many minutes are sent back to the menu: IDLE_MINUTES=0 turns it off.)
  idleMinutes: process.env.IDLE_MINUTES !== undefined ? Number(process.env.IDLE_MINUTES) : 10,
  onDirty: markDirty,
  log: msg => console.log(msg),
});
// (HOLIDAY=halloween npm start: a holiday any day, to try one out. HOLIDAY=none: no holidays.)
if (process.env.HOLIDAY) room.forceHoliday = HOLIDAYS[process.env.HOLIDAY] ? process.env.HOLIDAY : null;
room.build = BUILD;

let saving = null; // the save being written right now
function saveWorld() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const text = JSON.stringify(room.serialize());
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const write = async () => {
    const packed = await new Promise((ok, fail) => zlib.gzip(text, GZIP, (err, out) => (err ? fail(err) : ok(out))));
    await fs.promises.writeFile(WORLD_FILE + '.tmp', packed);
    await fs.promises.rename(WORLD_FILE + '.tmp', WORLD_FILE);
  };
  // One write at a time (the newest one goes last).
  saving = (saving || Promise.resolve()).then(write).catch(err => console.error('Could not save the world:', err.message));
}

// When the server is stopped: save right away, and wait for it to finish.
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(WORLD_FILE + '.tmp', zlib.gzipSync(JSON.stringify(room.serialize()), GZIP));
  fs.renameSync(WORLD_FILE + '.tmp', WORLD_FILE);
}

function loadWorld() {
  let text = null;
  try {
    if (fs.existsSync(WORLD_FILE)) text = readSave(WORLD_FILE);
  } catch {
    text = ''; // (there, but can't be read: below, the server stops to keep it safe)
  }
  if (text === null) {
    room.generate();
    saveNow();
    console.log(`Generated a new world (${room.world.size} blocks, ${room.vehicles.size} vehicles)`);
    return;
  }

  // There is a saved world. Whatever happens, never replace it with a new one.
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    console.error(`${WORLD_FILE} could not be read, so the server won't start (to keep your world safe).`);
    console.error('Copy the newest backup from data/backups over it (or move it away to start a new world).');
    process.exit(1);
  }
  const version = Array.isArray(data) ? 1 : data.version;
  if (version > SAVE_VERSION) {
    console.error(`${WORLD_FILE} was saved by a newer version of BuildZone. Update the game (git pull) to load it.`);
    process.exit(1);
  }
  if (version < SAVE_VERSION) {
    // Keep a copy of the world exactly as it was before upgrading it.
    const backup = path.join(DATA_DIR, `world-backup-v${version}-${new Date().toISOString().slice(0, 10)}-${Date.now()}.json`);
    fs.copyFileSync(WORLD_FILE, backup);
    console.log(`Upgrading your world. A copy of the old one is saved as ${backup}`);
  }
  if (!room.load(data)) {
    console.error(`${WORLD_FILE} doesn't look like a BuildZone world, so the server won't start (to keep it safe).`);
    process.exit(1);
  }
  console.log(`Loaded saved world (${room.world.size} blocks, ${room.vehicles.size} vehicles)`);
}

// ---------- The town behind the menu ----------
// GET /api/preview: the town as it is, for the main menu's backdrop (since v1.24: before, every
// browser made a whole new town of its own for it, the slowest part of opening the game on a
// cheap laptop). Made at most every 5 minutes, and gzipped (about 1 MB).
const PREVIEW_FRESH = 5 * 60000;
let preview = null; // { at, body }
function previewApi(res) {
  const send = body => res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store' }).end(body);
  if (preview && Date.now() - preview.at < PREVIEW_FRESH) return send(preview.body);
  zlib.gzip(JSON.stringify(room.previewInfo()), GZIP, (err, body) => {
    if (err) return res.writeHead(500).end();
    preview = { at: Date.now(), body };
    send(body);
  });
}

// ---------- Character gallery ----------
// GET /api/characters lists saved characters; POST saves one.

const characters = new CharacterStore(readJson(CHARACTERS_FILE) || [], () => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CHARACTERS_FILE + '.tmp', JSON.stringify(characters.serialize()));
  fs.renameSync(CHARACTERS_FILE + '.tmp', CHARACTERS_FILE);
});

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

const saveCounts = new Map(); // ip -> { count, since } to stop anyone spamming saves

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function charactersApi(req, res) {
  if (req.method === 'GET') {
    sendJson(res, 200, { characters: characters.list() });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'method' });
    return;
  }
  const ip = req.socket.remoteAddress;
  const now = Date.now();
  const count = saveCounts.get(ip);
  if (count && now - count.since < 10 * 60 * 1000 && count.count >= 30) {
    sendJson(res, 429, { error: 'slow down' });
    return;
  }
  let body = '';
  req.on('data', chunk => {
    body += chunk;
    if (body.length > 8192) req.destroy();
  });
  req.on('end', () => {
    let msg;
    try {
      msg = JSON.parse(body);
    } catch {
      msg = null;
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
      sendJson(res, 400, { error: 'bad json' });
      return;
    }
    // (Forget whoever hasn't saved for a while, so this list doesn't grow forever.)
    for (const [who, c] of saveCounts) if (now - c.since > 10 * 60 * 1000) saveCounts.delete(who);
    const result = characters.save({
      name: msg.name,
      look: msg.look,
      replaceId: Number(msg.replaceId) || undefined,
      replaceOldest: msg.replaceOldest === true,
    });
    if (!result.error) {
      saveCounts.set(ip, count && now - count.since < 10 * 60 * 1000 ? { ...count, count: count.count + 1 } : { count: 1, since: now });
      console.log(`Saved character "${result.saved.name}"${result.replaced ? ` (replaced "${result.replaced}")` : ''}`);
    }
    sendJson(res, 200, { ...result, characters: characters.list() });
  });
}

// ---------- Multiplayer ----------

// Big messages (the whole world, when someone joins) go compressed; the little ones (every move)
// don't need it.
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: { threshold: 16384, zlibDeflateOptions: { level: 6 } } });

wss.on('connection', ws => {
  const client = room.connect(msg => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg)), () => ws.terminate());
  if (!client) {
    ws.close();
    return;
  }
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', raw => {
    ws.alive = true;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    room.handle(client, msg);
  });
  ws.on('close', () => room.disconnect(client));
});

// A browser that's closed properly says goodbye, but a tablet put to sleep, a phone that lost
// its wi-fi or a laptop lid snapped shut just goes quiet, and the connection would hang around
// for ages (with their player standing there, and not knowing where they left off). So every
// 15 seconds each connection is asked "still there?"; one that didn't answer the last time is
// hung up. (Browsers answer by themselves, even from a tab in the background.)
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate();
      continue;
    }
    ws.alive = false;
    try {
      ws.ping();
    } catch { /* already closing */ }
  }
}, 15000);

// Nobody connected: the world sleeps. Nothing moves and nothing changes, so nothing needs
// saving, and the Pi rests. Time stands still until someone comes back (the town still mends
// itself then, and stray builds still count their days, by the clock).
// A minute after the last one's gone (it might only be their wi-fi), and when the server starts,
// the town's vehicles go back where they belong.
const TIDY_AFTER = 60000;
let last = Date.now(), asleep = false, emptyAt = 0, tidied = false;
setInterval(() => {
  const now = Date.now();
  if (!room.clients.size) {
    if (!asleep) console.log('Nobody is playing: the world is asleep 💤');
    asleep = true;
    last = now;
    if (!tidied && now - emptyAt > TIDY_AFTER) {
      tidied = true;
      try {
        const n = room.vehiclesHome();
        if (n) console.log(`${n} vehicle${n === 1 ? '' : 's'} went back home 🚗`);
      } catch (err) {
        oops('tidying the vehicles', err);
      }
    }
    return;
  }
  if (asleep) console.log('Someone is here: the world wakes up');
  asleep = tidied = false;
  emptyAt = now;
  try {
    room.tick(Math.max(0, Math.min(2, (now - last) / 1000))); // (the Pi sets its clock when it gets online: that can jump, even backwards)
  } catch (err) {
    oops('the game clock', err);
  }
  last = now;
}, 1000 / 30);

function shutdown() {
  if (saveTimer || saving) saveNow();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// A mistake in the game's code shouldn't stop the server for everyone: it's written down (the
// same one at most once a minute, so the log doesn't fill up), the world is saved straight
// away in case, and the game carries on.
const oopsSeen = new Map(); // what went wrong -> when it was last written down
let oopsSavedAt = 0;
let worldReady = false; // (until the world's loaded, saving could only spoil it: then just stop)
function oops(where, err) {
  if (!worldReady) {
    console.error(`Something went wrong while starting: ${err?.stack || err}`);
    process.exit(1);
  }
  const what = `${where}: ${err?.stack || err}`, now = Date.now();
  if (now - (oopsSeen.get(what) || 0) > 60000) {
    oopsSeen.set(what, now);
    if (oopsSeen.size > 200) oopsSeen.clear();
    console.error(`Something went wrong in ${what}`);
  }
  if (now - oopsSavedAt > 60000) {
    oopsSavedAt = now;
    try {
      saveWorld();
    } catch (saveErr) {
      console.error('Could not save the world:', saveErr.message);
    }
  }
}
room.onError = oops;
process.on('uncaughtException', err => oops('the server', err));
process.on('unhandledRejection', err => oops('the server', err));

// ---------- Daily backups ----------
// Once a day (and each time the server starts) the saved world is copied into data/backups,
// one file per day, and the newest week of them is kept. If world.json is ever spoiled (a
// power cut while saving, a worn-out SD card), copy one of those back as data/world.json.
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const BACKUP_DAYS = 7;
function backupWorld() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const file = path.join(BACKUP_DIR, `world-${today}.json`);
    if (fs.existsSync(file)) return;
    const bytes = fs.readFileSync(WORLD_FILE);
    JSON.parse(readSave(WORLD_FILE)); // (only a world that reads properly is worth keeping)
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.writeFileSync(file + '.tmp', bytes);
    fs.renameSync(file + '.tmp', file);
    // Only this folder's own dated copies are ever tidied away, the oldest first.
    const old = fs.readdirSync(BACKUP_DIR).filter(f => /^world-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().slice(BACKUP_DAYS);
    for (const f of old) fs.unlinkSync(path.join(BACKUP_DIR, f));
    console.log(`Backed up the world to ${file}`);
  } catch (err) {
    console.error('Could not back up the world:', err.message);
  }
}

loadWorld();
worldReady = true;
backupWorld();
setInterval(backupWorld, 60 * 60 * 1000); // (checked every hour: a new copy once the date changes)
server.listen(PORT, () => console.log(`BuildZone running at http://localhost:${PORT}`));

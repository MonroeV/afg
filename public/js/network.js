// Talks to the game room: over a WebSocket when there's a server,
// or to a copy of the room running right here in the browser for offline play.
import { GameRoom, SAVE_VERSION } from './shared/game.js';

const OFFLINE_SAVE = 'buildzone-offline-world';

// The single-player world is kept in the browser's database (IndexedDB). It used to be kept in
// "local storage", but that only holds about 5 MB, and the world is over 4 MB now: a bit bigger
// (or a backup copy beside it) and it quietly stopped saving. The database holds far more.
// (Where there's no database, like some private windows, local storage is still used.)
const savesDb = () => new Promise(resolve => {
  try {
    const req = indexedDB.open('buildzone', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('saves');
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => resolve(null);
  } catch {
    resolve(null);
  }
});
function dbDo(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('saves', mode), req = fn(tx.objectStore('saves'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('not saved'));
  });
}
const dbGet = (db, key) => dbDo(db, 'readonly', st => st.get(key));
const dbPut = (db, key, text) => dbDo(db, 'readwrite', st => st.put(text, key));

// Moves a world (and its backups) from local storage into the database. Each is only taken out
// of local storage once it's been read back from the database, exactly the same.
async function moveToDb(db) {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(OFFLINE_SAVE)) keys.push(localStorage.key(i));
  } catch {
    return; // (no local storage here: nothing to move)
  }
  for (const key of keys) {
    const text = localStorage.getItem(key);
    if ((await dbGet(db, key)) != null && key === OFFLINE_SAVE) continue; // (the database's is newer)
    await dbPut(db, key, text);
    if ((await dbGet(db, key)) === text) localStorage.removeItem(key);
  }
}

export class Network {
  constructor() {
    this.ws = null;
    this.local = null;
    this.handlers = {};
    this.online = false; // true when connected to a real server
    this.connected = false;
  }

  on(type, fn) {
    this.handlers[type] = fn;
  }

  dispatch(msg) {
    if (this.held) this.held.push(msg);
    else this.handlers[msg.t]?.(msg);
  }

  // While the world's being put up (a bit at a time, so the loading bar can move): whatever comes
  // in waits its turn, till release().
  hold() {
    this.held ||= [];
  }
  release() {
    const list = this.held || [];
    this.held = null;
    for (const msg of list) this.dispatch(msg);
  }

  // Resolves with the server's welcome message, or rejects if there is no server. A server that
  // doesn't answer at all within `openMs` isn't there; once it has answered, the world it sends
  // can take a good while to arrive (a big world, from a Raspberry Pi, over wi-fi, to a slow
  // computer), so we wait much longer for that. (onOpen: it's answered, the world's on its way.)
  connect(name, look, { openMs = 8000, welcomeMs = 120000, onOpen = null } = {}) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      let ws;
      try {
        ws = new WebSocket(`${proto}://${location.host}/ws`);
      } catch (err) {
        reject(err);
        return;
      }
      this.ws = ws;
      let welcomed = false;
      const giveUp = ms => setTimeout(() => {
        ws.close();
        reject(new Error('timeout'));
      }, ms);
      let timer = giveUp(openMs);

      ws.onopen = () => {
        clearTimeout(timer);
        timer = giveUp(welcomeMs);
        ws.send(JSON.stringify({ t: 'join', name, look }));
        onOpen?.();
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('connection failed'));
      };
      ws.onclose = e => {
        clearTimeout(timer);
        this.why = `closed (code ${e?.code ?? '?'}${e?.reason ? `: ${e.reason}` : ''})`;
        if (!welcomed) reject(new Error('closed'));
        if (welcomed && this.ws === ws && !this.leaving) {
          this.online = this.connected = false;
          this.dispatch({ t: 'disconnect' });
        }
      };
      ws.onmessage = e => {
        this.heardAt = performance.now();
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.t === 'welcome') {
          clearTimeout(timer);
          welcomed = true;
          this.online = this.connected = true;
          this.hold(); // (till startGame's done)
          this.heartbeat(ws);
          resolve(msg);
        } else if (msg.t === 'full') {
          clearTimeout(timer);
          reject(new Error('full'));
        } else {
          this.dispatch(msg);
        }
      };
    });
  }

  // Single player: run the game room in the browser and save the world in local storage.
  connectOffline(name, look) {
    this.ws = null;
    return new Promise(resolve => this.startOffline(name, look, resolve));
  }

  async startOffline(name, look, resolve) {
    let db = await savesDb();
    if (db) {
      try {
        await moveToDb(db);
      } catch {
        db = null; // (the database isn't working: carry on with local storage)
      }
    }
    const read = async key => {
      if (db) return dbGet(db, key).catch(() => null);
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    };
    const write = async (key, text) => {
      if (db) return dbPut(db, key, text);
      localStorage.setItem(key, text);
    };
    // (A change that can wait, like only getting hungrier, is saved within a minute instead of
    // in 3 seconds: saving the whole world is a real hiccup on a cheap laptop.)
    let saveTimer = null, saveDue = 0, warned = false;
    const dirty = soft => {
      const due = performance.now() + (soft ? 60000 : 3000);
      if (saveTimer && saveDue <= due) return;
      clearTimeout(saveTimer);
      saveDue = due;
      saveTimer = setTimeout(save, due - performance.now());
    };
    const save = () => {
      clearTimeout(saveTimer);
      saveTimer = null;
      const failed = () => {
        // (Said once, so nobody plays on thinking it's all saved when it isn't.)
        if (!warned) this.handlers.save_failed?.();
        warned = true;
      };
      try {
        write(OFFLINE_SAVE, JSON.stringify(room.serialize())).then(() => (warned = false), failed);
      } catch {
        failed();
      }
    };
    const room = new GameRoom({ onDirty: dirty, idleMinutes: 10 }) // (away 10 minutes: back to the menu, as online);
    let saved = null;
    try {
      saved = JSON.parse(await read(OFFLINE_SAVE));
    } catch { /* no saved world */ }
    // Keep a copy of a saved world before upgrading it (or if it can't be loaded at all).
    const version = Array.isArray(saved) ? 1 : saved?.version;
    const loaded = saved && version <= SAVE_VERSION && room.load(saved);
    if (saved && (!loaded || version < SAVE_VERSION)) {
      try {
        await write(`${OFFLINE_SAVE}-backup-v${version ?? 0}`, JSON.stringify(saved));
      } catch { /* storage full or unavailable */ }
    }
    if (!loaded) room.generate();

    const client = room.connect(msg => {
      // Deliver asynchronously, like a real network would.
      queueMicrotask(() => {
        if (msg.t !== 'welcome') return this.dispatch(msg);
        this.hold(); // (till startGame's done)
        resolve(msg);
      });
    });
    this.local = { room, client, save };
    this.connected = true;
    this.online = false;
    let last = performance.now();
    clearInterval(this.ticker);
    this.ticker = setInterval(() => {
      const now = performance.now();
      room.tick((now - last) / 1000);
      last = now;
    }, 1000 / 30);
    room.handle(client, { t: 'join', name, look });
  }

  // Leaving the game: say goodbye to the server, or save the single-player world right away.
  leave() {
    this.leaving = true;
    if (this.local) this.checkpoint();
    else this.ws?.close();
  }

  // Single player: remember where we are and save now (the page may be about to close).
  // (A server hears where we are all the time, and keeps it when we go.)
  checkpoint() {
    if (!this.local) return;
    const { room, client } = this.local;
    if (client.moved) room.rememberSpot(client);
    this.local.save();
  }

  // Stop talking to the server (quietly: no "disconnected"), e.g. before playing by yourself.
  drop() {
    const ws = this.ws;
    this.ws = null;
    this.online = this.connected = false;
    this.held = null;
    try {
      ws?.close();
    } catch { /* already closed */ }
  }

  // The connection's gone quiet: give up on it, and say so.
  lost() {
    if (!this.online) return;
    this.why = `nothing heard for ${Math.round((performance.now() - this.heardAt) / 1000)} s`;
    this.drop();
    this.dispatch({ t: 'disconnect' });
  }

  // Is the server there? (Asks for the page, without waiting long.)
  async reachable(timeoutMs = 3000) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), timeoutMs);
    try {
      const res = await fetch(`./?alive=${Date.now()}`, { method: 'HEAD', cache: 'no-store', signal: stop.signal });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  // Every few seconds, "still there?": the server answers, so even a quiet server (nothing
  // moving, nobody else on) is heard from regularly.
  heartbeat(ws) {
    clearInterval(this.beat);
    this.beat = setInterval(() => {
      if (this.ws !== ws || !this.online) return clearInterval(this.beat);
      if (ws.readyState === WebSocket.OPEN) ws.send('{"t":"ping"}');
    }, 4000);
  }

  // Connected, but nothing heard from the server for a while (wi-fi gone, the server switched
  // off): the connection's as good as lost.
  silent(ms = 20000) {
    return this.online && this.heardAt && performance.now() - this.heardAt > ms;
  }

  // (We were busy, or the tab was put away: whatever the server sent meanwhile is still waiting
  // to be read, so that's no reason to think it's gone. Start counting again from now.)
  stillListening() {
    this.heardAt = performance.now();
  }

  send(msg) {
    if (this.local) this.local.room.handle(this.local.client, JSON.parse(JSON.stringify(msg)));
    else if (this.online && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }
}

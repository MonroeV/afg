#!/usr/bin/env python3
"""Record everything the people in town say (and the movie on the plane) with VoiceStudio, the local
server record-voices.py uses. Which lines, and in whose voice: tools/voice-lines.mjs.

  PY tools/record-people.py                  # every line that has no recording yet (stop it any time: run it again to go on)
  PY tools/record-people.py pip/3 people/w/1abc2de   # (re)record just these
  PY tools/record-people.py --redo FILE      # (re)record the ones listed in FILE
  PY tools/record-people.py --tidy           # delete recordings nobody says any more, and write the list

PY is a Python with numpy and sherpa-onnx (VoiceStudio's own has them), for listening to each take
(see record-mystery.py). Each is made as loud as the rest and saved small: about 4 KB a second. The
list of what there is goes in public/sounds/people/list.json.
"""
import importlib.util, io, json, os, subprocess, sys, tempfile, time, wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('record_mystery', os.path.join(HERE, 'record-mystery.py'))
rm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rm)
rv = rm.rv
SOUNDS = os.path.join(rm.ROOT, 'public/sounds')
REV = 1
path = lambda f: os.path.join(SOUNDS, f + '.m4a')


def level(wav):
    """trimmed of silence, and as loud as all the others"""
    with wave.open(io.BytesIO(wav)) as w:
        rate, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        x = np.frombuffer(w.readframes(n), np.int16).astype(np.float32).reshape(-1, ch).mean(1) / 32768
    step = rate // 100
    e = np.sqrt((x[:len(x) // step * step].reshape(-1, step) ** 2).mean(1) + 1e-12)
    loud = np.nonzero(e > max(e.max() * 0.04, 1e-3))[0]
    if len(loud) < 5: return None, 0
    x = x[max(0, loud[0] - 4) * step:(loud[-1] + 10) * step]
    x = x * (0.11 / np.sqrt((e[loud] ** 2).mean()))
    x = np.tanh(x * 0.9) / 0.9 if np.abs(x).max() > 0.95 else x
    fade = rate // 100
    x[:fade] *= np.linspace(0, 1, fade)
    x[-fade * 4:] *= np.linspace(1, 0, fade * 4)
    out = io.BytesIO()
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    return out.getvalue(), len(x) / rate


def slim(file):
    """without the 3 KB of nothing afconvert leaves in the middle (a quarter of a short one)"""
    d, parts, i, gone = open(file, 'rb').read(), [], 0, 0
    while i < len(d):
        n = int.from_bytes(d[i:i + 4], 'big')
        if n < 8: return
        if d[i + 4:i + 8] == b'free' and parts[-1][4:8] == b'moov': gone += n
        else: parts.append(bytearray(d[i:i + n]))
        i += n
    if not gone: return
    moov = next(p for p in parts if p[4:8] == b'moov')
    at = moov.index(b'stco') + 8  # (where the sound's pieces are in the file: all that much earlier now)
    for k in range(int.from_bytes(moov[at:at + 4], 'big')):
        o = at + 4 + k * 4
        moov[o:o + 4] = (int.from_bytes(moov[o:o + 4], 'big') - gone).to_bytes(4, 'big')
    open(file, 'wb').write(b''.join(parts))


def write_list():
    files = sorted(f'{v}/{c[:-4]}' for v in os.listdir(os.path.join(SOUNDS, 'people')) if os.path.isdir(os.path.join(SOUNDS, 'people', v))
                   for c in os.listdir(os.path.join(SOUNDS, 'people', v)) if c.endswith('.m4a'))
    by = {}
    for f in files: by.setdefault(f[0], []).append(f[2:])
    # (rev: part of each recording's address. Browsers keep them for good, so after recording again
    # something that was there before, make REV one more.)
    json.dump({'rev': REV, 'clips': by}, open(os.path.join(SOUNDS, 'people/list.json'), 'w'), separators=(',', ':'))
    return files


def main(argv):
    lines = json.loads(subprocess.run(['node', os.path.join(HERE, 'voice-lines.mjs')], capture_output=True, text=True, check=True).stdout)
    if '--tidy' in argv:
        want = {l['file'] for l in lines}
        for f in write_list():
            if f'people/{f}' not in want:
                os.unlink(path(f'people/{f}'))
                print('gone:', f)
        return print(len(write_list()), 'recordings')
    rm.check_ready()
    pick = set(open(argv[argv.index('--redo') + 1]).read().split()) if '--redo' in argv else {a for a in argv if '/' in a}
    todo = [l for l in lines if (l['file'] in pick if pick else not os.path.exists(path(l['file'])))]
    mcp = rv.MCP(rv.URL)
    profiles = {p['name']: p['id'] for p in json.loads(mcp.call('list_voices', {})['content'][0]['text'])}
    limit = int(os.environ.get('LIMIT', 0)) or len(todo)
    todo.sort(key=lambda l: (not l['file'].startswith('pip/'), l['voice']))
    t0 = time.time()
    print(f'{len(todo)} to record', flush=True)
    for n, l in enumerate(todo[:limit], 1):
        want, best = rm.words(l['text']), None
        for take in range(3):
            wav, secs = level(rv.wav_bytes(mcp.call('generate_speech', {'text': l['text'], 'profile_id': profiles[l['voice']], 'language': 'English', 'steps': int(os.environ.get('STEPS', 16)), 'trim_engine_silence': True})))
            if not wav: continue
            with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: f.write(wav)
            got = rm.words(rm.heard(f.name))
            os.unlink(f.name)
            match = rm.match_of(l['text'], got)
            runaway = secs > len(want) * 0.7 + 1.5
            if not best or match - runaway > best[0]: best = (match - runaway, wav, secs, ' '.join(got))
            # (A word or two on its own is hard for the listener to make out: not too strict.)
            if not runaway and match >= (0.8 if len(want) > 4 else 0.6 if len(want) > 2 else 0.3): break
        if not best:
            print(f'  NOTHING {l["file"]} {l["text"]}', flush=True)
            continue
        score, wav, secs, got = best
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: f.write(wav)
        os.makedirs(os.path.dirname(path(l['file'])), exist_ok=True)
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac@24000', '-b', '32000', '-c', '1', f.name, path(l['file'])], check=True)
        slim(path(l['file']))
        os.unlink(f.name)
        if score < 0.6 or l['file'].startswith('pip/'): print(f'  {"CHECK" if score < 0.6 else "ok"} {l["file"]} {secs:.2f}s "{l["text"]}" heard "{got}"', flush=True)
        if n % 50 == 0: print(f'{n}/{len(todo)}  {(time.time() - t0) / n:.1f} s each', flush=True)
    if os.path.isdir(os.path.join(SOUNDS, 'people')): write_list()
    print(f'done: {min(limit, len(todo))} in {time.time() - t0:.0f} s', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])

#!/usr/bin/env python3
"""Make the music under Inspector Ivy's mystery scenes (shared/mysteries.js CASE_MUSIC) with ACE-Step,
running on this computer (http://127.0.0.1:8001; ACE_URL to change it).

  python3 tools/make-mystery-music.py            # every cue that isn't made yet
  python3 tools/make-mystery-music.py clue       # (re)make just these
  python3 tools/make-mystery-music.py --all

Each cue is made twice; the steadier take (the one whose loudness wanders least) is kept, faded
in and out a little (it loops under the scenes), and saved as public/sounds/mystery-NAME.m4a.
Needs ffmpeg. ACE and VoiceStudio share the graphics chip: make the music first, stop ACE, then
record the voices (tools/record-mystery.py).
"""
import json, os, re, subprocess, sys, tempfile, time, urllib.request

ACE = os.environ.get('ACE_URL', 'http://127.0.0.1:8001')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public/sounds')
NO = ', instrumental, no vocals'
CUES = {
    'theme': ('sneaky cartoon detective jazz, pizzicato upright bass, brushed drums, muted trumpet, finger snaps, playful mystery for kids' + NO, 40, 96),
    'clue': ('curious discovery, tiptoeing pizzicato strings, celesta, glockenspiel, soft woodblock, wonder and curiosity, gentle cartoon mystery' + NO, 40, 84),
    'lineup': ('comic suspense, cartoon drum roll, timpani, low string tremolo, ticking clock, who did it, playful tension for kids' + NO, 30, 100),
    'solved': ('joyful happy ending, bright brass fanfare, ukulele, hand claps, glockenspiel, celebration, kids cartoon' + NO, 35, 120),
}


def post(path, body):
    req = urllib.request.Request(ACE + path, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def takes(name, prompt, seconds, bpm, lyrics='[Instrumental]'):
    t0 = time.time()
    task = post('/release_task', dict(prompt=prompt, lyrics=lyrics, audio_duration=seconds, bpm=bpm, batch_size=2, thinking=False,
                                      inference_steps=8, audio_format='mp3', vocal_language='en', use_cot_caption=False, use_cot_language=False))['data']['task_id']
    while True:
        time.sleep(4)
        d = post('/query_result', dict(task_id_list=[task]))['data'][0]
        if d['status'] == 1: break
        if d['status'] == 2 or time.time() - t0 > 480: raise RuntimeError(f'{name}: ACE gave up ({str(d)[:200]})')
    files = []
    for i, r in enumerate(json.loads(d['result'])):
        f = os.path.join(tempfile.gettempdir(), f'mystery-{name}-{i}.mp3')
        open(f, 'wb').write(urllib.request.urlopen(ACE + r['file'], timeout=120).read())
        files.append(f)
    print(f'{name}: {len(files)} takes in {int(time.time() - t0)} s', flush=True)
    return files


def wander(f):
    """How much the loudness wanders (lower is steadier), from ffmpeg's ebur128 short-term readings."""
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = [float(x) for x in re.findall(r' S:\s*(-?[\d.]+)', log) if float(x) > -60]
    if len(s) < 5: return 99
    m = sum(s) / len(s)
    return (sum((x - m) ** 2 for x in s) / len(s)) ** 0.5


def save(src, name, seconds):
    dest = os.path.join(OUT, f'mystery-{name}.m4a')
    wav = os.path.join(tempfile.gettempdir(), f'mystery-{name}.wav')
    fade = f'afade=t=in:d=0.6,afade=t=out:st={seconds - 1.6}:d=1.6,loudnorm=I=-18:TP=-2'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-t', str(seconds), '-af', fade, '-ar', '44100', '-ac', '2', wav], check=True)
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', wav, dest], check=True)
    os.unlink(wav)
    print(f'{name}: saved {os.path.relpath(dest, ROOT)}', flush=True)


def main(argv):
    want = [a for a in argv if a in CUES] or [k for k in CUES if '--all' in argv or not os.path.exists(os.path.join(OUT, f'mystery-{k}.m4a'))]
    for name in want:
        prompt, seconds, bpm = CUES[name]
        for attempt in range(3):
            try:
                files = takes(name, prompt, seconds, bpm)
                break
            except Exception as e:  # (ACE busy or restarting: wait, and try again)
                print(f'{name}: try {attempt + 1} failed: {str(e)[:200]}', flush=True)
                time.sleep(20)
        else:
            print(f'{name}: NOT MADE', flush=True)
            continue
        scores = [(wander(f), f) for f in files]
        print(f'{name}: loudness wander {", ".join(f"{s:.2f}" for s, _ in scores)}', flush=True)
        save(min(scores)[1], name, seconds)
    print('music done', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])

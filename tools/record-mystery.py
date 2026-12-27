#!/usr/bin/env python3
"""Record the lines of Inspector Ivy's cases (public/js/shared/mysteries.js) with VoiceStudio
(the local MCP server record-voices.py uses), then write each recording's length into the file.

  python3 tools/record-mystery.py               # every line with no recording yet
  python3 tools/record-mystery.py crown-i1 ...  # (re)record just these lines
  python3 tools/record-mystery.py --case crown  # one case's lines
  python3 tools/record-mystery.py --durations   # only re-measure the recordings
  python3 tools/record-mystery.py --check       # only listen to the recordings already made

Each take is checked: a local Whisper (sherpa-onnx, in tools/.whisper/, see check_ready) writes
down what it hears, and it has to match the line (and not run on far too long). Needs a Python with
sherpa-onnx and numpy. Up to three takes; the best one is kept. Recordings go to
public/sounds/mystery/<id>.m4a. Not while ACE is making music (they share the graphics chip).
"""
import difflib, importlib.util, json, os, re, subprocess, sys, tempfile, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
spec = importlib.util.spec_from_file_location('record_voices', os.path.join(HERE, 'record-voices.py'))
rv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rv)

JS = os.path.join(ROOT, 'public/js/shared/mysteries.js')
OUT = os.path.join(ROOT, 'public/sounds/mystery')
LINE_RE = re.compile(r"""L\('([\w-]+)', '([^']+)', "((?:[^"\\]|\\.)*)"(?:, ([\d.]+))?(?:, '(\w*)')?\)""")
CAST_RE = re.compile(r"""^[ \t]*'?([^':\n]+?)'?: \{ name: '[^']*', emoji: '[^']*', voice: '([^']+)' \},""", re.M)


def read():
    src = open(JS).read()
    lines = {m.group(1): {'who': m.group(2), 'text': m.group(3).replace('\\"', '"')} for m in LINE_RE.finditer(src)}
    voices = dict(CAST_RE.findall(src))
    return lines, voices


def write_durations():
    src = open(JS).read()
    def put(m):
        f = os.path.join(OUT, m.group(1) + '.m4a')
        dur = f'{rv.duration(f):.2f}' if os.path.exists(f) else (m.group(4) or '0')
        act = f", '{m.group(5)}'" if m.group(5) else ''
        return f"L('{m.group(1)}', '{m.group(2)}', \"{m.group(3)}\", {dur}{act})"
    open(JS, 'w').write(LINE_RE.sub(put, src))


def words(t):
    return re.sub(r"[^a-z0-9' ]", ' ', t.lower().replace('-', ' ')).split()


WHISPER = os.path.join(HERE, '.whisper', 'sherpa-onnx-whisper-base.en')
_rec = []


def heard(path):
    """what a local Whisper (sherpa-onnx, base.en) hears in a recording: the takes are checked here,
    not by VoiceStudio's own transcribe (that needs a model licence accepted in its settings)"""
    import numpy as np, sherpa_onnx
    if not _rec:
        m = os.path.join(WHISPER, 'base.en-')
        _rec.append(sherpa_onnx.OfflineRecognizer.from_whisper(encoder=m + 'encoder.int8.onnx', decoder=m + 'decoder.int8.onnx', tokens=m + 'tokens.txt', language='en', task='transcribe', num_threads=2))
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
    st = _rec[0].create_stream()
    st.accept_waveform(16000, np.frombuffer(pcm, np.float32))
    _rec[0].decode_stream(st)
    return st.result.text.strip()


def check_ready():
    try:
        import numpy, sherpa_onnx  # noqa: F401
    except ImportError:
        sys.exit('Checking takes needs sherpa-onnx and numpy: pip install sherpa-onnx numpy (or use a venv that has them).')
    if not os.path.exists(os.path.join(WHISPER, 'base.en-tokens.txt')):
        sys.exit(f'No Whisper model in {WHISPER}: download sherpa-onnx-whisper-base.en.tar.bz2 from the k2-fsa/sherpa-onnx "asr-models" release and unpack the int8 files and tokens there.')


def match_of(text, got):
    return difflib.SequenceMatcher(None, words(text), got).ratio()


def check(lines, ids):
    """only listen to the recordings already made"""
    bad = []
    for k in ids:
        f = os.path.join(OUT, k + '.m4a')
        if not os.path.exists(f): continue
        got = words(heard(f))
        match = match_of(lines[k]['text'], got)
        if match < 0.85: bad.append(k)
        said = ' '.join(got)
        flag = '' if match >= 0.85 else f'   CHECK: heard "{said}"'
        print(f'{k:11} {rv.duration(f):5.2f}s  match {match:.2f}{flag}', flush=True)
    print('to record again:', ' '.join(bad) or 'none')


def main(argv):
    if '-h' in argv or '--help' in argv:
        return print(__doc__)
    if '--durations' in argv:
        return write_durations()
    check_ready()
    lines, voices = read()
    case = argv[argv.index('--case') + 1] if '--case' in argv else None
    if '--check' in argv:
        return check(lines, [a for a in argv if a in lines] or [k for k in lines if not case or k.startswith(case + '-')])
    try:
        urllib.request.urlopen('http://127.0.0.1:8001/health', timeout=2)
        if '--force' not in argv: sys.exit('ACE is running: stop it first (it shares the graphics chip with VoiceStudio).')
    except OSError:
        pass
    mcp = rv.MCP(rv.URL)
    profiles = {p['name']: p['id'] for p in json.loads(mcp.call('list_voices', {})['content'][0]['text'])}
    missing = sorted({voices.get(l['who'], '?') for l in lines.values()} - set(profiles))
    if missing: sys.exit(f'No such VoiceStudio voices: {missing}')
    os.makedirs(OUT, exist_ok=True)
    ids = [a for a in argv if a in lines] or [k for k in lines if (not case or k.startswith(case + '-')) and ('--all' in argv or not os.path.exists(os.path.join(OUT, k + '.m4a')))]
    print(f'{len(ids)} lines to record', flush=True)
    for n, k in enumerate(ids, 1):
        line = lines[k]
        want = words(line['text'])
        best = None
        for take in range(3):
            wav = rv.wav_bytes(mcp.call('generate_speech', {'text': line['text'], 'profile_id': profiles[voices[line['who']]], 'language': 'English', 'steps': 32, 'trim_engine_silence': True}))
            with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
                f.write(wav)
            try:
                got = words(heard(f.name))
                match = match_of(line['text'], got)
                m4a = f.name[:-4] + '.m4a'
                rv.to_m4a(wav, m4a)
                secs = rv.duration(m4a)
            finally:
                os.unlink(f.name)
            runaway = secs > len(want) * 0.75 + 3
            score = match - (1 if runaway else 0)
            if not best or score > best[0]:
                if best: os.unlink(best[1])
                best = (score, m4a, secs, match, ' '.join(got))
            else:
                os.unlink(m4a)
            if match >= 0.85 and not runaway: break
        score, m4a, secs, match, got = best
        os.replace(m4a, os.path.join(OUT, k + '.m4a'))
        flag = '' if match >= 0.85 else f'   CHECK: heard "{got}"'
        print(f'[{n}/{len(ids)}] {k:11} {voices[line["who"]][:14]:14} {secs:5.2f}s  match {match:.2f}{flag}', flush=True)
    write_durations()
    print('voices done', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])

#!/usr/bin/env python3
"""Record the voices for "Now Showing" with VoiceStudio (a local MCP server, by default at
http://localhost:3900/mcp/), then write each recording's length into public/js/nowshowing-lines.js.

  python3 tools/record-voices.py            # every line that has no recording yet
  python3 tools/record-voices.py l05 l07    # (re)record just these lines
  python3 tools/record-voices.py --all      # re-record everything
  python3 tools/record-voices.py --durations  # only re-measure the recordings
  python3 tools/record-voices.py --test     # one test line per voice, into the scratch folder given
  python3 tools/record-voices.py --set guards  # the bodyguards' lines instead (public/js/shared/guardlines.js)

Recordings go to public/sounds/nowshowing/<id>.m4a (AAC, made with macOS's afconvert; afinfo
measures them). No ffmpeg needed.
"""
import base64, json, os, re, subprocess, sys, tempfile, urllib.request

URL = os.environ.get('VOICESTUDIO_URL', 'http://localhost:3900/mcp/')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINES_JS = os.path.join(ROOT, 'public/js/nowshowing-lines.js')
OUT = os.path.join(ROOT, 'public/sounds/nowshowing')
INSTRUCTS = {'whisper', 'high pitch', 'low pitch', 'very high pitch', 'very low pitch', 'moderate pitch'}
LINE_RE = re.compile(r"^(\s*)(l\d+): \{ who: '(\w+)', text: (['\"])(.*?)\4, how: '([^']*)', dur: ([\d.]+) \},$")


class MCP:
    def __init__(self, url):
        self.url, self.session, self.n = url, None, 0
        r = self.rpc('initialize', {'protocolVersion': '2025-03-26', 'capabilities': {}, 'clientInfo': {'name': 'record-voices', 'version': '1'}})
        self.rpc('notifications/initialized', None, notify=True)

    def rpc(self, method, params, notify=False):
        body = {'jsonrpc': '2.0', 'method': method}
        if params is not None: body['params'] = params
        if not notify:
            self.n += 1
            body['id'] = self.n
        req = urllib.request.Request(self.url, json.dumps(body).encode(), {'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream'})
        if self.session: req.add_header('mcp-session-id', self.session)
        with urllib.request.urlopen(req, timeout=600) as res:
            self.session = self.session or res.headers.get('mcp-session-id')
            text = res.read().decode()
        if notify: return None
        for line in text.splitlines():
            if line.startswith('data: '): text = line[6:]
        msg = json.loads(text)
        if 'error' in msg: raise RuntimeError(msg['error'])
        return msg['result']

    def call(self, name, args):
        r = self.rpc('tools/call', {'name': name, 'arguments': args})
        if r.get('isError'): raise RuntimeError(r['content'][0]['text'])
        return r


def wav_bytes(result):
    for c in result['content']:
        if c['type'] == 'audio': return base64.b64decode(c['data'])
        if c['type'] == 'resource' and 'blob' in c.get('resource', {}): return base64.b64decode(c['resource']['blob'])
    for c in result['content']:
        if c['type'] == 'text':
            try: j = json.loads(c['text'])
            except ValueError: continue
            for k in ('audio_base64', 'audio', 'data', 'wav_base64'):
                if isinstance(j.get(k), str): return base64.b64decode(j[k])
            if j.get('file') and os.path.exists(j['file']): return open(j['file'], 'rb').read()
            if j.get('url'):
                u = j['url'] if j['url'].startswith('http') else URL.split('/mcp')[0] + j['url']
                return urllib.request.urlopen(u).read()
    raise RuntimeError('no audio in the reply: ' + json.dumps(result)[:500])


def to_m4a(wav, dest):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        f.write(wav)
    try:
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', '-c', '1', f.name, dest], check=True)
    finally:
        os.unlink(f.name)


def duration(path):
    out = subprocess.run(['afinfo', path], capture_output=True, text=True, check=True).stdout
    return float(re.search(r'estimated duration: ([\d.]+)', out).group(1))


def read_lines():
    lines = {}
    for row in open(LINES_JS).read().splitlines():
        m = LINE_RE.match(row)
        if m: lines[m.group(2)] = {'who': m.group(3), 'text': m.group(5).replace("\\'", "'"), 'how': m.group(6)}
    voices = dict(re.findall(r"(\w+): '([^']+)'", re.search(r'VOICES = \{(.*?)\}', open(LINES_JS).read()).group(1)))
    return lines, voices


def write_durations():
    src = open(LINES_JS).read().splitlines()
    for i, row in enumerate(src):
        m = LINE_RE.match(row)
        f = m and os.path.join(OUT, m.group(2) + '.m4a')
        if m and os.path.exists(f):
            src[i] = row[:m.start(7)] + f'{duration(f):.2f}' + row[m.end(7):]
    open(LINES_JS, 'w').write('\n'.join(src) + '\n')


# Other sets of lines in the same format: --set <name> (their file, and where their recordings go).
SETS = {'guards': ('public/js/shared/guardlines.js', 'public/sounds/guards')}


def main(argv):
    global LINES_JS, OUT
    if '--set' in argv:
        js, out = SETS[argv[argv.index('--set') + 1]]
        LINES_JS, OUT = os.path.join(ROOT, js), os.path.join(ROOT, out)
    lines, voices = read_lines()
    if '--durations' in argv:
        return write_durations()
    mcp = MCP(URL)
    profiles = {p['name']: p['id'] for p in json.loads(mcp.call('list_voices', {})['content'][0]['text'])}
    def say(who, text, how, dest):
        # (VoiceStudio only takes a few style words, like whisper or high pitch: the rest of a line's
        # "how" is a note for people; the delivery comes from the punctuation.)
        instruct = ', '.join(w.strip() for w in how.split(',') if w.strip() in INSTRUCTS) or None
        r = mcp.call('generate_speech', {'text': text, 'profile_id': profiles[voices[who]], 'language': 'English', 'instruct': instruct, 'steps': 32})
        to_m4a(wav_bytes(r), dest)
        print(f'{os.path.basename(dest)}  {voices[who]:9}  {duration(dest):5.2f}s  {text}')
    if '--test' in argv:
        folder = argv[argv.index('--test') + 1]
        os.makedirs(folder, exist_ok=True)
        for who in voices:
            first = next(k for k, l in lines.items() if l['who'] == who)
            say(who, lines[first]['text'], lines[first]['how'], os.path.join(folder, f'test-{who}.m4a'))
        return
    os.makedirs(OUT, exist_ok=True)
    ids = [a for a in argv if a in lines] or [k for k in lines if '--all' in argv or not os.path.exists(os.path.join(OUT, k + '.m4a'))]
    for k in ids:
        say(lines[k]['who'], lines[k]['text'], lines[k]['how'], os.path.join(OUT, k + '.m4a'))
    write_durations()


if __name__ == '__main__':
    main(sys.argv[1:])

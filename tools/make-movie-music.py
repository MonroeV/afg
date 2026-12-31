#!/usr/bin/env python3
"""Make the music of the movie on the plane (public/js/airmovie.js) with ACE-Step, running on this
computer (see make-mystery-music.py, which does the work).

  python3 tools/make-movie-music.py          # every cue that isn't made yet
  python3 tools/make-movie-music.py song     # (re)make just these

Each cue is made twice. Both takes are kept in the folder MUSIC_TAKES says (if it's set), and the
steadier one is saved as public/sounds/pip/NAME.m4a. Stop ACE before recording voices.
"""
import importlib.util, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('mm', os.path.join(HERE, 'make-mystery-music.py'))
mm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mm)
OUT = os.path.join(mm.ROOT, 'public/sounds/pip')
NO = mm.NO
SONG = """[Chorus]
Pip, Pip, hooray! You saved the day!
Little cloud, big rain, hip hip hooray!
Pip, Pip, hooray! Come out and play!
Little cloud, big heart, hip hip hooray!"""
CUES = {  # name: (what it's like, seconds, beats a minute, words)
    'theme': ('bouncy playful cartoon opening theme, ukulele, whistling, pizzicato strings, glockenspiel, tuba, silly and cheerful, animated kids movie' + NO, 24, 126, None),
    'quest': ('fast exciting cartoon adventure, galloping orchestra, brass fanfare, snare drum, soaring strings, flying through the sky, animated kids movie' + NO, 24, 150, None),
    'song': ('happy kids singalong finale, children choir, catchy pop chorus, ukulele, hand claps, brass, drums, joyful animated movie ending song', 20, 128, SONG),
}


def main(argv):
    os.makedirs(OUT, exist_ok=True)
    for name in [a for a in argv if a in CUES] or [k for k in CUES if not os.path.exists(os.path.join(OUT, k + '.m4a'))]:
        prompt, seconds, bpm, words = CUES[name]
        files = mm.takes('pip-' + name, prompt, seconds, bpm, words or '[Instrumental]')
        keep = os.environ.get('MUSIC_TAKES')
        for f in files if keep else []: shutil.copy(f, keep)
        save(min(files, key=mm.wander), name, seconds)


def save(src, name, seconds):
    wav = os.path.join(mm.tempfile.gettempdir(), f'pip-{name}.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-t', str(seconds), '-af', f'afade=t=in:d=0.1,afade=t=out:st={seconds - 1.5}:d=1.5,loudnorm=I=-18:TP=-2', '-ar', '44100', '-ac', '1', wav], check=True)
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '56000', wav, os.path.join(OUT, name + '.m4a')], check=True)
    os.unlink(wav)
    print(f'{name}: saved', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])

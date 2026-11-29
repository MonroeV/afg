// "Now Showing" 🍿 (since v0.82): every spoken line of the episode, with who says it. The voices
// are recordings (sounds/nowshowing/<id>.m4a, made with VoiceStudio by tools/record-voices.py),
// and dur is each recording's length in seconds, written in by that tool, so the speech bubbles
// last exactly as long as the voices. (The script itself, the timing and the drawing, is in
// nowshowing.js.)
//
// how: a style note for the voice ("excited", "whisper"...), passed to VoiceStudio.
export const VOICES = { walt: 'Blaine', dot: 'Rochelle', poppy: 'Austin', reggie: 'Sebastian', rex: 'Daryl' };

export const LINES = {
  l01: { who: 'walt', text: 'Okay, team! Opening night! Everything has to be PERFECT!', how: 'excited, a bit frazzled', dur: 3.21 },
  l02: { who: 'poppy', text: 'The popcorn is perfect! I checked. Forty times!', how: 'cheerful, bubbly', dur: 5.21 },
  l03: { who: 'reggie', text: 'And I, Reginald, shall usher... with DRAMA!', how: 'grand, theatrical', dur: 4.83 },
  l04: { who: 'walt', text: 'Just show people to their seats, Reggie.', how: 'tired sigh', dur: 2.18 },
  l05: { who: 'dot', text: 'Bad news, boss. The projector just went... sproing.', how: 'deadpan, calm', dur: 3.86 },
  l06: { who: 'walt', text: 'Sproing?! Is that a technical word?', how: 'panicked', dur: 2.31 },
  l07: { who: 'dot', text: 'It is now.', how: 'deadpan', dur: 1.46 },
  l08: { who: 'rex', text: 'Ahem. One ticket, please. I am a totally normal guy.', how: 'fake deep voice, sneaky', dur: 4.58 },
  l09: { who: 'poppy', text: 'Cool mustache! Is it on sideways?', how: 'curious, friendly', dur: 3.68 },
  l10: { who: 'rex', text: 'No! ...Yes. Stop looking at it.', how: 'flustered', dur: 2.56 },
  l11: { who: 'dot', text: 'If I fix this belt, the film should run.', how: 'focused, calm', dur: 2.89 },
  l12: { who: 'walt', text: 'SHOULD?! The star of the movie might be here tonight!', how: 'panicked', dur: 3.09 },
  l13: { who: 'dot', text: "Then let's hope he likes surprises.", how: 'deadpan', dur: 2.60 },
  l14: { who: 'poppy', text: "Um, boss? The popcorn machine won't stop!", how: 'worried, shouting', dur: 4.45 },
  l15: { who: 'reggie', text: 'Fear not! I shall rescue... the snacks!', how: 'heroic, theatrical', dur: 4.55 },
  l16: { who: 'rex', text: 'Ha ha! This is the best movie theater ever!', how: 'laughing, delighted', dur: 3.82 },
  l17: { who: 'poppy', text: "Hey! You're Rex Starling! From the movie!", how: 'gasping, amazed', dur: 4.48 },
  l18: { who: 'rex', text: 'Shh! I just wanted to watch my movie, like everybody else.', how: 'whisper', dur: 4.78 },
  l19: { who: 'walt', text: 'But the projector is broken!', how: 'despairing', dur: 1.57 },
  l20: { who: 'reggie', text: "Then we'll ACT it! Live! Tonight only!", how: 'grand, theatrical', dur: 4.44 },
  l21: { who: 'dot', text: 'Or... I fixed it.', how: 'deadpan, a tiny bit proud', dur: 1.69 },
  l22: { who: 'walt', text: 'Everyone, to your seats! The show must go on!', how: 'triumphant', dur: 2.71 },
  l23: { who: 'rex', text: 'Can I have some popcorn?', how: 'hopeful', dur: 2.21 },
  l24: { who: 'poppy', text: "Sir... it's everywhere.", how: 'flat, matter of fact', dur: 2.46 },
};

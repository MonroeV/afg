// Bodyguards catching a teeny-weeny intruder (since v1.34): one picks them up and calls the
// other over (cuteCatch in npcs.js, and guardcatch.js). The voices are recordings
// (sounds/guards/<id>.m4a, made with VoiceStudio: python3 tools/record-voices.py --set guards),
// and dur is each one's length in seconds, written in by that tool.
//
// how: a style note for the voice, passed to VoiceStudio.
export const VOICES = { first: 'Deep Voice (Qwen ref)', second: 'Dad (Qwen ref)' };

export const LINES = {
  l01: { who: 'first', text: 'Awww! So cute! Come and see this!', how: 'delighted, soft', dur: 2.72 },
  l02: { who: 'second', text: 'Cute! Still, you have to ask for permission first before coming here.', how: 'kind but firm', dur: 3.98 },
};

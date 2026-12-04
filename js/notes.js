// notes.js — small helpers about note numbers, shared by the other files.

// MIDI numbers each key. Middle C = 60. Your 88-key piano goes from A0 (21) to C8 (108).
export const LOWEST_NOTE = 21;
export const HIGHEST_NOTE = 108;

// Each black key has two names (C# = Db). We use the flat names, which suit
// flat keys like Obaachan's. Change these to sharps if you mostly play sharp keys.
const NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// 60 -> "C4"
export function noteName(midiNumber) {
  const octave = Math.floor(midiNumber / 12) - 1;
  return NOTE_NAMES[midiNumber % 12] + octave;
}

// Within each octave, positions 1, 3, 6, 8, 10 (C#, D#, F#, G#, A#) are black keys.
export function isBlackKey(midiNumber) {
  return [1, 3, 6, 8, 10].includes(midiNumber % 12);
}

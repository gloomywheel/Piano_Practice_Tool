// keyboard.js — draws the on-screen piano and colours its keys.
// It knows nothing about MIDI: other code just tells it "press 60" or "release 60".
//
// Every key has its letter on it. Two extras are switched on by other code:
//   - a number on the keys to play next: how hard to press, 1 to 127 (see loudness-guide.js)
//   - in lesson drills, a zoomed-in piano where every white key shows its note on the staff
//     (see showRange and staff-picture.js)

import { LOWEST_NOTE, HIGHEST_NOTE, isBlackKey, letterName, octaveOf } from './notes.js';
import { staffPictures } from './staff-picture.js';

const FEWEST_WHITE_KEYS = 12; // when zoomed in, always show at least this many white keys

export function createKeyboard(container) {
  // A Map lets us find a key's element quickly from its note number.
  const keyElements = new Map();
  let firstShown = LOWEST_NOTE; // the part of the piano on screen
  let lastShown = HIGHEST_NOTE;

  for (let note = LOWEST_NOTE; note <= HIGHEST_NOTE; note++) {
    const key = document.createElement('div');
    key.className = isBlackKey(note) ? 'key black' : 'key white';

    // The letter. The Cs also get their octave number (middle C is C4), so you can find your place.
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = letterName(note);
    if (note % 12 === 0) label.innerHTML += `<sub>${octaveOf(note)}</sub>`;
    key.appendChild(label);

    container.appendChild(key);
    keyElements.set(note, key);
  }

  // Put the keys from "first" to "last" (both white) side by side, and hide the rest.
  function layOut(first, last) {
    firstShown = first;
    lastShown = last;

    // Count the white keys, so we know how wide each one is (in percent).
    let whiteKeyCount = 0;
    for (let note = first; note <= last; note++) {
      if (!isBlackKey(note)) whiteKeyCount++;
    }
    const whiteWidth = 100 / whiteKeyCount; // all 88 keys: 52 white ones, each about 1.92% wide

    let whiteKeysSoFar = 0;
    for (const [note, key] of keyElements) {
      key.hidden = note < first || note > last;
      if (key.hidden) continue;
      if (isBlackKey(note)) {
        // A black key sits on the line between the previous white key and the next one.
        // That line is at whiteKeysSoFar * whiteWidth; we centre a narrower key on it.
        const blackWidth = whiteWidth * 0.6;
        key.style.left = `${whiteKeysSoFar * whiteWidth - blackWidth / 2}%`;
        key.style.width = `${blackWidth}%`;
      } else {
        key.style.left = `${whiteKeysSoFar * whiteWidth}%`;
        key.style.width = `${whiteWidth}%`;
        whiteKeysSoFar++;
      }
    }
  }

  function removePictures() {
    for (const picture of container.querySelectorAll('.staff-picture')) picture.remove();
  }

  // The next white key below (step = -1) or above (step = 1), or null at the end of the piano.
  function nextWhite(note, step) {
    do note += step; while (isBlackKey(note));
    return note < LOWEST_NOTE || note > HIGHEST_NOTE ? null : note;
  }

  layOut(LOWEST_NOTE, HIGHEST_NOTE);

  let targets = [];          // the keys to play next
  let targetsTime = null;    // where in the song they are (whole notes from the start)
  let targetsVisible = true; // false = don't colour them (see setTargetsVisible)
  let loudnessFor = null;    // (time, note) => how hard to press it, 1 to 127, or null

  function drawTargets() {
    for (const key of keyElements.values()) {
      key.classList.remove('target');
      key.querySelector('.loudness')?.remove();
    }
    if (!targetsVisible) return;
    for (const note of targets) {
      const key = keyElements.get(note);
      if (!key) continue;
      key.classList.add('target');
      const loudness = loudnessFor?.(targetsTime, note);
      if (loudness == null) continue;
      const badge = document.createElement('span');
      badge.className = 'loudness';
      badge.textContent = loudness;
      key.appendChild(badge);
    }
  }

  // These are the only things the rest of the app can do with the keyboard.
  return {
    press(note) {
      keyElements.get(note)?.classList.add('pressed');
      // Zoomed in, the key you pressed might not be on screen, so say where it is.
      container.classList.toggle('too-low', note < firstShown);
      container.classList.toggle('too-high', note > lastShown);
    },
    release(note) {
      keyElements.get(note)?.classList.remove('pressed', 'correct', 'wrong');
      container.classList.remove('too-low', 'too-high');
    },
    // Colour a key you're holding green ('correct') or red ('wrong').
    // The colour goes away when you let go (see release above).
    markResult(note, result) {
      keyElements.get(note)?.classList.add(result);
    },
    // Highlight the keys to play next. Clears the old highlights first.
    // "time" is where in the song they are; it's used to look up how hard to press them.
    setTargets(notes, time = null) {
      targets = notes;
      targetsTime = time;
      drawTargets();
    },
    // Lessons hide the highlights (they would give the answer away) until you ask for a hint.
    setTargetsVisible(visible) {
      targetsVisible = visible;
      drawTargets();
    },
    // Where the "how hard to press" numbers come from, or null for a song without them.
    setLoudness(lookUp) {
      loudnessFor = lookUp;
      drawTargets();
    },

    // Zoom in on part of the piano, with a picture of the staff on its white keys.
    //   notes: the notes that must be on screen (the lesson's notes)
    //   clef:  'treble', 'bass' or 'grand'
    showRange(notes, clef) {
      let first = Math.min(...notes);
      let last = Math.max(...notes);
      if (isBlackKey(first)) first--;
      if (isBlackKey(last)) last++;
      const pictured = [];
      for (let note = first; note <= last; note++) if (!isBlackKey(note)) pictured.push(note);

      // Add a key on each side in turn until there are enough.
      for (let count = pictured.length, i = 0; count < FEWEST_WHITE_KEYS || i < 2; i++) {
        const wider = i % 2 === 0 ? nextWhite(first, -1) : nextWhite(last, 1);
        if (wider === null) continue;
        if (i % 2 === 0) first = wider; else last = wider;
        count++;
      }
      layOut(first, last);
      removePictures();
      for (const [note, svg] of staffPictures(pictured, clef)) keyElements.get(note).insertAdjacentHTML('beforeend', svg);
      document.body.classList.add('zoomed-piano'); // makes the top part of the page taller
    },

    // Back to the ordinary piano, all 88 keys.
    showAll() {
      removePictures();
      layOut(LOWEST_NOTE, HIGHEST_NOTE);
      document.body.classList.remove('zoomed-piano');
    },
  };
}

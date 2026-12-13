// keyboard.js — draws the on-screen piano and colours its keys.
// It knows nothing about MIDI: other code just tells it "press 60" or "release 60".

import { LOWEST_NOTE, HIGHEST_NOTE, isBlackKey, noteName } from './notes.js';

export function createKeyboard(container) {
  // First count the white keys, so we know how wide each one is (in percent).
  let whiteKeyCount = 0;
  for (let note = LOWEST_NOTE; note <= HIGHEST_NOTE; note++) {
    if (!isBlackKey(note)) whiteKeyCount++;
  }
  const whiteWidth = 100 / whiteKeyCount; // 52 white keys -> each about 1.92% wide

  // A Map lets us find a key's element quickly from its note number.
  const keyElements = new Map();

  let whiteKeysSoFar = 0;
  for (let note = LOWEST_NOTE; note <= HIGHEST_NOTE; note++) {
    const key = document.createElement('div');

    if (isBlackKey(note)) {
      // A black key sits on the line between the previous white key and the next one.
      // That line is at whiteKeysSoFar * whiteWidth; we centre a narrower key on it.
      const blackWidth = whiteWidth * 0.6;
      key.className = 'key black';
      key.style.left = `${whiteKeysSoFar * whiteWidth - blackWidth / 2}%`;
      key.style.width = `${blackWidth}%`;
    } else {
      key.className = 'key white';
      key.style.left = `${whiteKeysSoFar * whiteWidth}%`;
      key.style.width = `${whiteWidth}%`;
      whiteKeysSoFar++;

      // Label every C so you can see where you are.
      if (note % 12 === 0) {
        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = noteName(note);
        key.appendChild(label);
      }
    }

    container.appendChild(key);
    keyElements.set(note, key);
  }

  let targets = [];          // the keys to play next
  let targetsVisible = true; // false = don't colour them (see setTargetsVisible)

  function drawTargets() {
    for (const key of keyElements.values()) key.classList.remove('target');
    if (!targetsVisible) return;
    for (const note of targets) keyElements.get(note)?.classList.add('target');
  }

  // These are the only things the rest of the app can do with the keyboard.
  return {
    press(note) {
      keyElements.get(note)?.classList.add('pressed');
    },
    release(note) {
      keyElements.get(note)?.classList.remove('pressed', 'correct', 'wrong');
    },
    // Colour a key you're holding green ('correct') or red ('wrong').
    // The colour goes away when you let go (see release above).
    markResult(note, result) {
      keyElements.get(note)?.classList.add(result);
    },
    // Highlight the keys to play next. Clears the old highlights first.
    setTargets(notes) {
      targets = notes;
      drawTargets();
    },
    // Lessons hide the highlights (they would give the answer away) until you ask for a hint.
    setTargetsVisible(visible) {
      targetsVisible = visible;
      drawTargets();
    },
  };
}

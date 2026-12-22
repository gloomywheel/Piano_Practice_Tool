// pedal.js — the sustain pedal: when to use it, and whether your foot is doing it.
//
// For the songs listed here there's a file with the times to press and lift: [press, lift], in whole
// notes from the start. Usually one ends exactly where the next begins. That's a pedal "change":
// play the new notes, let the pedal up as they sound, and press it again straight away.
// (Lifting clears the old notes; pressing again catches the new ones.)

// Song file name -> its pedal file. It goes by name, so your own saved copy of a song works too.
const PEDAL_FILES = {
  'obaachan.musicxml': 'songs/obaachan-pedal.json',
};

const EARLY = 400;        // lifting up to this long (in ms) before the new notes still counts
const JUDGE_AFTER = 1 / 8; // look at your foot once the music has moved on this far (whole notes)
const SAME = 1e-3;        // times closer than this are the same moment

export function createPedal(container) {
  let spans = [];      // [[press, lift], …] for this song (empty = no pedal guide)
  let down = false;    // is your foot down right now?
  let seen = false;    // has the piano ever sent a pedal message?
  let lastUp = -Infinity; // when you last lifted it (ms)
  let waiting = null;  // the change being checked: { from, lifted }
  let lastFrom = null; // the last change we started checking, so each one is checked once
  let good = 0;
  let checked = 0;
  let verdict = null;  // how the last change went: true, false or null

  const spanAt = (time) => spans.find(([press, lift]) => time >= press - SAME && time < lift - SAME);

  function advice(time) {
    const span = spanAt(time);
    if (!span) return 'foot off';
    if (Math.abs(time - span[0]) > SAME) return 'keep it down';
    return span[0] === spans[0][0] ? 'press it as you play this' : 'as you play this, lift and press again';
  }

  return {
    async load(songFileName) {
      spans = [];
      const file = PEDAL_FILES[songFileName];
      if (!file) return;
      try {
        const response = await fetch(file, { cache: 'no-store' });
        if (response.ok) spans = (await response.json()).pedal;
      } catch {
        // No pedal guide then; the song still works.
      }
    },

    get spans() { return spans; },

    // The piano says the pedal went down or came up.
    moved(isDown, clockMs) {
      seen = true;
      if (down && !isDown) {
        lastUp = clockMs;
        if (waiting) waiting.lifted = true;
      }
      down = isDown;
    },

    // You played a right note that belongs at "time" in the song.
    notePlayed(time, clockMs) {
      const span = spanAt(time);
      if (waiting && (time >= waiting.from + JUDGE_AFTER - SAME || time < waiting.from - SAME)) {
        // The music has moved on: you should have lifted, and be holding it down again.
        if (seen && time > waiting.from) {
          verdict = waiting.lifted && down;
          checked++;
          if (verdict) good++;
        }
        waiting = null;
      }
      // A new span starts here. (If your foot was already up, there was nothing to lift.)
      if (span && span[0] !== lastFrom && time < span[0] + JUDGE_AFTER) {
        waiting = { from: span[0], lifted: !down || clockMs - lastUp < EARLY };
      }
      lastFrom = span ? span[0] : null;
    },

    // Start counting again (a new run through the song).
    reset() {
      waiting = null;
      lastFrom = null;
      good = 0;
      checked = 0;
      verdict = null;
    },

    // "time": where the cursor is, or null to hide it.
    draw(time) {
      container.hidden = spans.length === 0 || time === null;
      if (container.hidden) return;
      const text = advice(time);
      container.innerHTML =
        `<span class="foot ${down ? 'down' : ''}">${seen ? (down ? '● foot down' : '○ foot up') : '○ no pedal heard yet'}</span>` +
        `<span class="${text.includes('press') ? 'pedal-now' : ''}">Pedal: ${text}</span>` +
        (checked ? `<span class="${verdict ? 'good' : 'bad'}">${verdict ? '✓' : '✗'} ${good} of ${checked} changes</span>` : '');
    },
  };
}

// dynamics.js — shows how loud you play, and how evenly.
//
// The piano sends a "velocity" with every note: how fast the key went down, from
// 1 (barely touched) to 127 (as hard as you can). Faster = louder.
//
// The idea for evenness:
//   - Compare each note with the few notes you played just before it.
//   - Much louder or softer than those: it "stood out".
// Comparing with recent notes (not with the whole song) means getting gradually
// louder is fine; only sudden bumps are pointed out.
// For a song with a loudness guide (loudness-guide.js) we compare with the number you were
// aiming for instead, because there some notes are meant to be louder than others.
//
// Otherwise, we only compare notes that are near each other on the keyboard, because the left hand
// is usually meant to be softer than the right.

const BARS_SHOWN = 16;    // how many of your latest notes are drawn as little bars
const NEARBY = 9;         // notes within this many keys (counting black ones) are compared
const LOOK_BACK = 12;     // how many notes back we look for nearby ones
const COMPARE_WITH = 4;   // compare with this many nearby notes…
const NEED_AT_LEAST = 3;  // …and don't judge until there are at least this many
const JUDGE_AFTER = 8;    // compared notes needed before saying how even you are
const STANDS_OUT = 20;    // velocity difference that counts as standing out
const CLOSE_TO_AIM = 12;  // this close to the number on the key counts as right
const SAME_IN_A_ROW = 12; // this many identical velocities = the piano's touch setting is probably "fixed"

// Rough names for loudness, as written in sheet music. Each one goes up to the number given.
const LEVELS = [
  { upTo: 40, name: 'very soft (pp)' },
  { upTo: 56, name: 'soft (p)' },
  { upTo: 72, name: 'medium soft (mp)' },
  { upTo: 88, name: 'medium loud (mf)' },
  { upTo: 104, name: 'loud (f)' },
  { upTo: 127, name: 'very loud (ff)' },
];

// The middle value. One odd note doesn't pull it up or down, unlike an average.
function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function createDynamics(container) {
  let recent = [];    // your latest notes: { note, velocity, aim, standsOut }
  let judged = 0;     // notes since the last reset that had enough neighbours to compare with
  let stoodOut = 0;   // how many of those stood out
  let aimed = 0;      // notes since the last reset that had a number to aim for
  let onAim = 0;      // how many of those were close to it
  let sameCount = 0;  // identical velocities in a row
  let lastVelocity = null;

  // Is this note a bump? Returns 'louder', 'softer', '' (it fits in) or null (can't tell yet).
  function compare(note, velocity) {
    const neighbours = recent
      .slice(-LOOK_BACK)
      .filter((item) => Math.abs(item.note - note) <= NEARBY)
      .slice(-COMPARE_WITH);
    if (neighbours.length < NEED_AT_LEAST) return null;
    const difference = velocity - median(neighbours.map((item) => item.velocity));
    if (difference >= STANDS_OUT) return 'louder';
    if (difference <= -STANDS_OUT) return 'softer';
    return '';
  }

  function evennessText() {
    if (sameCount >= SAME_IN_A_ROW) {
      return 'Every note has the same loudness: check the touch setting on your piano';
    }
    if (aimed > 0) return `Close to the number: ${onAim} of ${aimed} notes`;
    if (judged < JUDGE_AFTER) return 'Evenness: keep playing…';
    const share = stoodOut / judged;
    const word = share <= 0.05 ? 'very even' : share <= 0.15 ? 'fairly even' : 'uneven';
    return `Evenness: ${word} (${stoodOut} of ${judged} stood out)`;
  }

  function draw() {
    container.hidden = recent.length === 0;
    if (recent.length === 0) return;

    const { velocity, aim, standsOut } = recent[recent.length - 1];
    const level = LEVELS.find((item) => velocity <= item.upTo).name;
    const bars = recent.slice(-BARS_SHOWN).map((item) =>
      `<i class="${item.standsOut ? 'stands-out' : ''}" style="height: ${(100 * item.velocity) / 127}%"></i>`
    ).join('');

    container.innerHTML =
      `<span class="loudness-bars">${bars}</span>` +
      `<span class="loudness-level">${velocity} · ${aim === null
        ? level + (standsOut ? `, <b>${standsOut} than the rest</b>` : '')
        : `aim ${aim}: ${standsOut ? `<b>too ${standsOut === 'louder' ? 'loud' : 'soft'}</b>` : '✓'}`}</span>` +
      `<span class="evenness">${evennessText()}</span>`;
  }

  draw();

  return {
    // Called for every note from the piano. Computer keys have no velocity, so those are skipped.
    // "aim" is how hard you were supposed to press it (1 to 127), or null if the song doesn't say.
    noteOn(note, velocity, aim = null) {
      if (velocity === undefined) return;
      let standsOut;
      if (aim !== null) {
        aimed++;
        standsOut = velocity > aim + CLOSE_TO_AIM ? 'louder' : velocity < aim - CLOSE_TO_AIM ? 'softer' : '';
        if (!standsOut) onAim++;
      } else {
        standsOut = compare(note, velocity);
        if (standsOut !== null) judged++;
        if (standsOut) stoodOut++;
      }

      sameCount = velocity === lastVelocity ? sameCount + 1 : 1;
      lastVelocity = velocity;

      recent.push({ note, velocity, aim, standsOut });
      recent = recent.slice(-Math.max(BARS_SHOWN, LOOK_BACK));
      draw();
    },

    // Start counting again (a new song, or a new run through the same one).
    reset() {
      recent = [];
      judged = 0;
      stoodOut = 0;
      aimed = 0;
      onAim = 0;
      sameCount = 0;
      lastVelocity = null;
      draw();
    },
  };
}

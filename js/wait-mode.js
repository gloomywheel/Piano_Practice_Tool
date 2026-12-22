// wait-mode.js — the cursor waits until you play the right note(s), then moves on.
//
// The idea:
//   - "targets" = the notes under the cursor (one note, or several for a chord).
//   - "hit"     = which of those you have pressed since the cursor got here.
//   - When every target has been hit, move the cursor to the next notes.
// Pressing a key that isn't a target counts as a mistake, but the cursor still waits.

export function createWaitMode(score, keyboard, onChange) {
  let targets = new Set();
  let hit = new Set();
  let stats = { correct: 0, wrong: 0 };
  let segment = null; // { from, to } in whole notes: only practise these bars, over and over
  let laps = 0;       // how many times you've played the whole segment
  let stepFinished = false; // the last note played completed its step (all the notes of a chord)

  const outsideSegment = () =>
    segment && (score.isAtEnd() || score.currentTime() < segment.from - 1e-9 || score.currentTime() >= segment.to - 1e-9);

  // Get the notes at the cursor ready. Some cursor positions have nothing to press
  // (a rest, or the second half of a tied note), so we skip forward past those.
  // With a segment, going past its end (or being outside it) jumps back to its first note.
  function arriveAtCursor(countLap = false) {
    for (let tries = 0; tries < 2; tries++) {
      if (outsideSegment()) {
        if (countLap) laps++;
        countLap = false;
        score.goTo(segment.from);
      }
      while (!score.isAtEnd() && score.notesUnderCursor().length === 0) {
        score.next();
      }
      if (!outsideSegment()) break; // (if the segment had only rests, give up after one more try)
    }
    targets = new Set(score.isAtEnd() ? [] : score.notesUnderCursor());
    hit = new Set();
    keyboard.setTargets([...targets], score.currentTime());
    onChange();
  }

  return {
    // Start (or restart) from the beginning of the song, or of the segment if there is one.
    start() {
      if (segment) score.goTo(segment.from);
      else score.reset();
      stats = { correct: 0, wrong: 0 };
      laps = 0;
      arriveAtCursor();
    },

    // Practise only these bars: { from, to } in whole notes, or null for the whole song.
    setSegment(range) {
      segment = range;
    },

    // Called for every note you play. Returns 'correct', 'wrong',
    // or null if we aren't practising (no song, or the song is finished).
    noteOn(note) {
      stepFinished = false;
      if (targets.size === 0) return null;

      if (!targets.has(note)) {
        stats.wrong++;
        onChange();
        return 'wrong';
      }

      // Pressing the same right key twice in one chord only counts once.
      if (!hit.has(note)) {
        hit.add(note);
        stats.correct++;
      }

      // All notes of this step played? Move on.
      if (hit.size === targets.size) {
        stepFinished = true;
        score.next();
        arriveAtCursor(true);
      } else {
        onChange(); // part of a chord: update the display, keep waiting
      }
      return 'correct';
    },

    // Carry on from wherever the cursor is now (after you clicked somewhere in the music).
    resume() {
      arriveAtCursor();
    },

    // Manual moves with the arrow keys, e.g. to skip a hard bit.
    skipForward() {
      if (score.isAtEnd()) return;
      score.next();
      arriveAtCursor();
    },

    skipBack() {
      // Go back one step, and keep going back past rests and tied notes.
      // If the cursor stops moving we're at the start, so stop there.
      do {
        const before = score.currentTime();
        score.previous();
        if (score.currentTime() === before) break;
      } while (score.notesUnderCursor().length === 0);
      arriveAtCursor();
    },

    // Information for the toolbar.
    get remainingTargets() {
      return [...targets].filter((note) => !hit.has(note));
    },
    // True if the note just played was the last one needed at this step (lesson drills use this).
    get stepFinished() {
      return stepFinished;
    },

    get stats() {
      return stats;
    },
    get finished() {
      return !segment && score.isAtEnd();
    },
    get laps() {
      return laps;
    },
  };
}

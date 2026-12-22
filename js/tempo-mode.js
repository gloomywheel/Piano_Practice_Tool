// tempo-mode.js — the cursor moves on its own at a set speed (BPM),
// and every note you play is checked against the time it was due.
//
// The idea:
//   1. Before starting, walk through the whole song once and write down
//      when every note is due, in seconds. (This is the "timeline".)
//   2. Start a clock. Many times a second (each screen refresh), look at the clock,
//      move the cursor to wherever the music should be, and mark notes as
//      "missed" once their time has passed without you playing them.
//   3. When you play a note, look for a due note with the same pitch close to that moment.
//      Found one: it's a hit. Didn't: it's a wrong (extra) note.

const HIT_WINDOW = 0.15;  // seconds early or late that still counts as "on time"
const COUNT_IN_BEATS = 4; // beats of "get ready" before the music starts (3 when you go again in a segment)
const LEAD_IN = 0.3;      // seconds before the count-in, so the sound has time to start up

export function createTempoMode(score, keyboard, metronome, onChange) {
  let phase = 'idle';  // 'idle' -> 'count-in' -> 'playing' -> 'done'
  let timeline = [];   // every cursor position: { seconds, time, notes, wholeNote }
  let expected = [];   // every note you should play: { note, seconds, time, status }
  let cursorIndex = 0; // which timeline entry the cursor is on
  let songStart = 0;   // clock time (in seconds) when the first note is due
  let beatLength = 0;  // seconds per beat
  let countInBeats = 0; // how many beats this run counts in
  let countdown = 0;
  let stats = { hit: 0, missed: 0, extra: 0, total: 0 };
  let frameRequest = null;
  let holdAtStart = false; // when finished, go back to the first note and wait there (for segments)
  let lastHitTime = null;  // where in the song the last right note was (whole notes from the start)
  let songSteps = null;    // score.buildTimeline(), kept so going again doesn't have to walk the song again

  // Seconds since the first note was due. Negative during the count-in.
  // "clockMs" is a time from performance.now() or from a key/MIDI event, in milliseconds.
  function songTime(clockMs = performance.now()) {
    return clockMs / 1000 - songStart;
  }

  // Runs once per screen refresh (about 60 times a second) while playing.
  function tick() {
    const now = songTime();
    metronome.play(now);

    if (now < 0) {
      // Still counting in: show 4, 3, 2, 1.
      phase = 'count-in';
      countdown = Math.min(Math.ceil(-now / beatLength), countInBeats);
    } else {
      phase = 'playing';

      // Move the cursor forward until it reaches the current moment in the music.
      while (cursorIndex + 1 < timeline.length && timeline[cursorIndex + 1].seconds <= now) {
        cursorIndex++;
        score.next();
        keyboard.setTargets(timeline[cursorIndex].notes, timeline[cursorIndex].time);
      }

      // Any note whose time (plus the window) has passed without being played is missed.
      for (const item of expected) {
        if (item.status === 'waiting' && now > item.seconds + HIT_WINDOW) {
          item.status = 'missed';
          stats.missed++;
        }
      }

      // Every note is either hit or missed: the song is over.
      if (expected.every((item) => item.status !== 'waiting')) {
        phase = 'done';
        metronome.stop();
        if (holdAtStart && timeline.length > 0) {
          // Back to the first note of the segment, ready to go again.
          score.goTo(timeline[0].time);
          keyboard.setTargets(timeline[0].notes, timeline[0].time);
        } else {
          keyboard.setTargets([]);
        }
        onChange();
        return; // don't ask for another tick: this stops the loop
      }
    }

    onChange();
    frameRequest = requestAnimationFrame(tick); // run tick again on the next screen refresh
  }

  // Every click of this run: the count-in, then the beats from "from" up to "to".
  function clicksFor(countIn, from, to) {
    const clicks = [];
    for (let i = countIn; i > 0; i--) clicks.push({ seconds: -i * beatLength, accent: i === countIn });
    let i = 0; // the last cursor position at or before the beat
    for (const { time, accent } of score.beats()) {
      if (timeline.length === 0 || time < from - 1e-9 || time >= to - 1e-9) continue;
      while (i + 1 < timeline.length && timeline[i + 1].time <= time + 1e-9) i++;
      const seconds = timeline[i].seconds + (time - timeline[i].time) * timeline[i].wholeNote;
      if (seconds > -1e-6) clicks.push({ seconds, accent });
    }
    return clicks;
  }

  function stop() {
    metronome.stop();
    if (frameRequest !== null) cancelAnimationFrame(frameRequest);
    frameRequest = null;
  }

  return {
    // Options (all in whole notes from the start of the song):
    //   from: where to begin (0 = the beginning)
    //   to:   where to stop (leave it out to play to the end)
    //   countIn: beats of "get ready" (4 if left out)
    //   hold: when finished, go back to "from" and wait there
    start(bpm, { from = 0, to = Infinity, countIn = COUNT_IN_BEATS, hold = false } = {}) {
      stop();
      holdAtStart = hold;

      // The slider sets the speed of the opening. If the music changes tempo later
      // (say from 115 to 90), it changes by the same proportion at your speed:
      // with the slider on 80, that bar plays at 80 × 90/115 ≈ 63.
      songSteps ??= score.buildTimeline();
      const steps = songSteps;
      const writtenStart = steps[0]?.bpm || bpm;
      const speed = bpm / writtenStart; // 1 = as fast as written, 0.5 = half speed

      // score.buildTimeline() gives times in whole notes. Convert each gap between
      // cursor positions to seconds, using the tempo of the bar the gap is in.
      let seconds = 0;
      timeline = steps.map((step, i) => {
        if (i > 0) {
          const previous = steps[i - 1];
          const barBpm = (previous.bpm || writtenStart) * speed;
          seconds += (step.time - previous.time) * 4 * (60 / barBpm);
        }
        const wholeNote = (4 * 60) / ((step.bpm || writtenStart) * speed); // seconds per whole note here
        return { seconds, time: step.time, notes: step.notes, wholeNote };
      });

      // Playing only part of the song: keep just the steps from "from" up to "to",
      // and count the seconds from there, so the first note is due right after the count-in.
      timeline = timeline.filter((step) => step.time >= from - 1e-9 && step.time < to - 1e-9);
      const offset = timeline[0]?.seconds ?? 0;
      for (const step of timeline) step.seconds -= offset;

      // The count-in goes at the speed of the bar you start in. One beat = a quarter of a whole note.
      beatLength = timeline.length > 0 ? timeline[0].wholeNote / 4 : 60 / bpm;
      score.goTo(timeline[0]?.time ?? 0);

      // A chord adds one entry per note: each note is scored on its own.
      // (If both hands play the same key at once, it's one key press, so it only counts once.)
      expected = [];
      for (const step of timeline) {
        for (const note of new Set(step.notes)) {
          expected.push({ note, seconds: step.seconds, time: step.time, status: 'waiting' });
        }
      }

      stats = { hit: 0, missed: 0, extra: 0, total: expected.length };
      cursorIndex = 0;
      keyboard.setTargets(timeline[0]?.notes ?? [], timeline[0]?.time);

      // The first note is due after the count-in.
      songStart = performance.now() / 1000 + LEAD_IN + countIn * beatLength;
      countInBeats = countIn;
      phase = 'count-in';
      metronome.start(clicksFor(countIn, timeline[0]?.time ?? 0, to), songTime());
      frameRequest = requestAnimationFrame(tick);
    },

    // A new song was loaded: forget the old one's timeline.
    songChanged() {
      songSteps = null;
      stats = { hit: 0, missed: 0, extra: 0, total: 0 }; // the old song's score doesn't apply any more
    },

    stop() {
      stop();
      phase = 'idle';
      keyboard.setTargets([]);
      onChange();
    },

    // Called for every note you play, with the time you played it.
    // Returns 'correct', 'wrong', or null if tempo mode isn't running.
    noteOn(note, clockMs) {
      if (phase !== 'playing' && phase !== 'count-in') return null;
      const playedAt = songTime(clockMs);

      // Find a note of this pitch that is still waiting and due within the window.
      const match = expected.find((item) =>
        item.status === 'waiting' &&
        item.note === note &&
        Math.abs(item.seconds - playedAt) <= HIT_WINDOW
      );

      if (match) {
        match.status = 'hit';
        lastHitTime = match.time;
        stats.hit++;
        onChange();
        return 'correct';
      }
      stats.extra++;
      onChange();
      return 'wrong';
    },

    // Information for the toolbar.
    get phase() { return phase; },
    get countdown() { return countdown; },
    get stats() { return stats; },
    get lastHitTime() { return lastHitTime; },
  };
}

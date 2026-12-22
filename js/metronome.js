// metronome.js — the clicks in tempo mode.
//
// Sounds have to be planned ahead: "play a click in 0.8 seconds" is exact, while "play a click now"
// comes out late and uneven. So tempo mode calls play() on every screen refresh, and each call
// plans the clicks for the next second or so. If the page is briefly busy, the clicks keep going.

const PLAN_AHEAD = 1.2; // seconds
const LENGTH = 0.05;    // how long one click sounds, in seconds

export function createMetronome() {
  let audio = null;    // the browser's sound engine (made when first needed: Chrome wants a click first)
  let output = null;   // everything goes through this volume control
  let setting = 'on';  // 'on', 'count-in' (only before the music starts) or 'off'
  let volume = 0.5;    // 0 to 1
  let clicks = [];     // { seconds, accent }: seconds from the first note, negative in the count-in
  let next = 0;        // the first click that hasn't been planned yet
  let planned = [];    // sounds on their way: { tone, index, when }

  function wakeUp() {
    if (!audio) {
      audio = new AudioContext();
      output = audio.createGain();
      output.gain.value = volume;
      output.connect(audio.destination);
    }
    if (audio.state !== 'running') audio.resume();
  }

  function click(when, accent, index) {
    const tone = audio.createOscillator();
    const fade = audio.createGain();
    tone.frequency.value = accent ? 1600 : 1000; // the first beat of the bar is higher
    fade.gain.setValueAtTime(accent ? 1 : 0.6, when);
    fade.gain.exponentialRampToValueAtTime(0.0001, when + LENGTH); // fade out quickly
    tone.connect(fade).connect(output);
    tone.start(when);
    tone.stop(when + LENGTH);
    planned.push({ tone, index, when });
    tone.onended = () => { planned = planned.filter((p) => p.tone !== tone); };
  }

  // Cancel the clicks that haven't sounded yet, and plan again from the first of them.
  function cancelPlanned() {
    for (const { tone, index, when } of planned) {
      if (when <= audio.currentTime) continue; // already sounding
      tone.stop();
      next = Math.min(next, index);
    }
    planned = [];
  }

  function play(now) {
    if (setting === 'off' || clicks.length === 0) return;
    wakeUp();
    if (audio.state !== 'running') return; // still starting up: try again at the next refresh
    while (next < clicks.length && clicks[next].seconds < now + PLAN_AHEAD) {
      const index = next++;
      const { seconds, accent } = clicks[index];
      if (setting === 'count-in' && seconds > -1e-6) continue;
      if (seconds < now - 0.05) continue; // long past, e.g. after switching to another window
      // Sound takes a moment to reach the speakers, so send it that much earlier.
      const delay = seconds - now - (audio.outputLatency || 0);
      click(audio.currentTime + Math.max(delay, 0), accent, index);
    }
  }

  return {
    set setting(value) {
      setting = value;
      cancelPlanned();
    },
    set volume(value) {
      volume = value;
      if (output) output.gain.value = value;
    },

    // A run is starting. "list" is every click in it, in order.
    start(list, now) {
      this.stop();
      clicks = list;
      play(now);
    },

    // "now": seconds since the first note was due.
    play,

    stop() {
      cancelPlanned();
      clicks = [];
      next = 0;
    },
  };
}

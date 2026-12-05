// main.js — the starting point. It creates the pieces and connects them together.

import { createKeyboard } from './keyboard.js';
import { startMidiInput, startComputerKeyboardInput } from './input.js';
import { createScore } from './score.js';
import { createWaitMode } from './wait-mode.js';
import { createTempoMode } from './tempo-mode.js';
import { noteName } from './notes.js';

const $ = (id) => document.getElementById(id); // short way to write document.getElementById

const keyboard = createKeyboard($('keyboard'));
const score = createScore($('score'));
const waitMode = createWaitMode(score, keyboard, updateToolbar);
const tempoMode = createTempoMode(score, keyboard, updateToolbar);

let songLoaded = false;
let mode = 'wait'; // 'wait' or 'tempo'
let tempoStartTime = 0; // where tempo mode begins (whole notes from the start); set by clicking the music

// Segment: practise only some bars, over and over.
let segment = null;   // { from, to, firstBar, lastBar } ("from"/"to" in whole notes), or null for the whole song
let picking = null;   // while choosing bars: 'first', then the first bar you clicked
let runs = [];        // tempo mode: % of notes on time in each run through the segment
let runRecorded = false;

// ---------- Toolbar ----------

function updateToolbar() {
  // Show only the controls that make sense right now.
  const tempoRunning = mode === 'tempo' && ['count-in', 'playing'].includes(tempoMode.phase);
  $('tempo-controls').hidden = mode !== 'tempo';
  $('stop-button').hidden = !tempoRunning;
  $('start-button').hidden = tempoRunning;
  $('back-button').hidden = mode !== 'wait';
  $('next-button').hidden = mode !== 'wait';
  $('segment-button').textContent = picking ? 'Cancel' : segment ? '✕ Segment off' : 'Segment';
  $('segment-button').classList.toggle('active', Boolean(picking || segment));

  if (!songLoaded) {
    $('target-info').textContent = 'Open a song or pick an example to begin.';
    $('score-info').innerHTML = '';
    $('segment-info').textContent = '';
    return;
  }

  if (picking) {
    $('target-info').textContent = picking === 'first'
      ? 'Segment: click the first bar you want to practise.'
      : `Segment: now click the last bar (starting at bar ${picking.number}).`;
    $('segment-info').textContent = '';
    return;
  }

  $('segment-info').textContent = segment
    ? `Segment: bars ${segment.firstBar}–${segment.lastBar}` +
      (mode === 'wait' ? ` · played through ${waitMode.laps} time${waitMode.laps === 1 ? '' : 's'}` : '')
    : '';

  if (mode === 'wait') {
    const { correct, wrong } = waitMode.stats;
    $('score-info').innerHTML = `<span class="good">✓ ${correct}</span> <span class="bad">✗ ${wrong}</span>`;
    $('target-info').textContent = waitMode.finished
      ? '🎉 Finished! Press Start to play again.'
      : 'Play: ' + waitMode.remainingTargets.map(noteName).join(' + ');
    return;
  }

  // Tempo mode
  const { hit, missed, extra, total } = tempoMode.stats;
  $('score-info').innerHTML =
    `<span class="good">✓ ${hit} on time</span> ` +
    `<span class="bad">✗ ${missed} missed, ${extra} wrong</span>`;

  const percent = Math.round((100 * hit) / Math.max(total, 1));

  // Each time a run through the segment ends, remember how it went.
  if (tempoMode.phase === 'done' && segment && !runRecorded) {
    runs.push(percent);
    runRecorded = true;
  }
  const earlierRuns = runs.length > 1 ? ` Before: ${runs.slice(-6, -1).map((r) => r + '%').join(', ')}.` : '';

  const messages = {
    'idle': `Set the speed, then press Start (from bar ${segment ? segment.firstBar : score.currentBar()}). You get a 4-beat count-in.`,
    'count-in': `Get ready… ${tempoMode.countdown}`,
    'playing': 'Play along!',
    'done': segment
      ? `Run ${runs.length}: ${hit} of ${total} on time (${percent}%).${earlierRuns} Click anywhere to go again.`
      : `🎉 Done! ${hit} of ${total} notes on time (${percent}%)`,
  };
  $('target-info').textContent = messages[tempoMode.phase];
}

// ---------- Notes you play ----------

function handleNoteOn(note, timeStamp) {
  keyboard.press(note);
  $('last-note').textContent = `You played: ${noteName(note)}`;
  if (!songLoaded) return;

  // Ask the current mode whether this note was right. It answers 'correct', 'wrong' or null.
  const result = mode === 'wait'
    ? waitMode.noteOn(note)
    : tempoMode.noteOn(note, timeStamp);
  if (result) keyboard.markResult(note, result);
}

function handleNoteOff(note) {
  keyboard.release(note);
}

startMidiInput(handleNoteOn, handleNoteOff, (message) => {
  $('status').textContent = message;
});

startComputerKeyboardInput(handleNoteOn, handleNoteOff, (baseNote) => {
  $('octave-info').textContent = `Computer keys: A = ${noteName(baseNote)} (Z / X: octave)`;
});

// ---------- Modes ----------

// Get the current mode ready from the start of the song.
// Wait mode begins straight away; tempo mode waits for you to press Start.
function prepareMode() {
  tempoMode.stop();
  tempoStartTime = 0;
  waitMode.setSegment(segment);
  if (!songLoaded) return updateToolbar();
  if (mode === 'wait') {
    waitMode.start();
  } else {
    score.goTo(segment ? segment.from : 0);
    keyboard.setTargets([]);
    updateToolbar();
  }
}

$('mode-select').addEventListener('change', (event) => {
  mode = event.target.value;
  event.target.blur();
  prepareMode();
});

$('bpm-slider').addEventListener('input', (event) => {
  $('bpm-label').textContent = `${event.target.value} BPM`;
});
$('bpm-slider').addEventListener('change', (event) => event.target.blur());

// ---------- Loading songs ----------

async function loadSong(fileOrUrl) {
  tempoMode.stop();
  tempoMode.songChanged();
  segment = null;
  picking = null;
  score.highlight(null);
  $('target-info').textContent = 'Loading…';
  try {
    await score.load(fileOrUrl);
    songLoaded = true;
  } catch (error) {
    songLoaded = false;
    alert(`Could not load that song: ${error.message}`);
  }
  prepareMode();
}

$('file-input').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (file) loadSong(file);
  event.target.value = ''; // so picking the same file again still triggers "change"
});

$('example-select').addEventListener('change', (event) => {
  if (event.target.value) loadSong(event.target.value);
  event.target.value = ''; // go back to showing "Examples…"
  event.target.blur();
});

// ---------- Buttons and arrow keys ----------

// Start tempo mode: from the segment's first bar if there is one, otherwise from where you clicked.
function startTempo(countIn) {
  runRecorded = false;
  tempoMode.start(Number($('bpm-slider').value), {
    from: segment ? segment.from : tempoStartTime,
    to: segment ? segment.to : Infinity,
    countIn,
    hold: Boolean(segment), // with a segment: when it ends, wait at its first note
  });
}

$('start-button').addEventListener('click', () => {
  if (!songLoaded || picking) return;
  if (mode === 'wait') waitMode.start();
  else startTempo(4);
});

// The Segment button: choose bars (click the first, then the last), or turn the segment off.
$('segment-button').addEventListener('click', () => {
  if (!songLoaded) return;
  if (picking || segment) {
    picking = null;
    segment = null;
    score.highlight(null);
    prepareMode();
    return;
  }
  tempoMode.stop();
  picking = 'first';
  updateToolbar();
});

function pickBar(time) {
  const bar = score.barAt(time);
  if (picking === 'first') {
    picking = bar;
    score.highlight({ from: bar.start, to: bar.end });
    updateToolbar();
    return;
  }
  // Clicking the bars in either order works.
  const first = picking.start <= bar.start ? picking : bar;
  const last = picking.start <= bar.start ? bar : picking;
  segment = { from: first.start, to: last.end, firstBar: first.number, lastBar: last.number };
  picking = null;
  runs = [];
  score.highlight(segment);
  prepareMode();
}
$('stop-button').addEventListener('click', () => tempoMode.stop());
$('next-button').addEventListener('click', () => {
  if (songLoaded && mode === 'wait') waitMode.skipForward();
});
$('back-button').addEventListener('click', () => {
  if (songLoaded && mode === 'wait') waitMode.skipBack();
});

// Clicks on the page (but not on the toolbar buttons, which do their own thing):
//   - tempo mode, at the end of a segment run: go again, with a 3-beat count-in
//   - choosing a segment: the bar you clicked
//   - otherwise, a note in the music: move the cursor there. Wait mode carries on from that note;
//     tempo mode starts from there next time you press Start.
document.addEventListener('click', (event) => {
  if (!songLoaded || event.target.closest('.toolbar')) return;

  if (mode === 'tempo' && segment && tempoMode.phase === 'done') {
    startTempo(3);
    return;
  }

  if (!event.target.closest('#score')) return; // the rest only works on the music
  const time = score.timeAt(event.clientX, event.clientY);
  if (time === null) return;

  if (picking) {
    pickBar(time);
    return;
  }
  if (mode === 'tempo' && ['count-in', 'playing'].includes(tempoMode.phase)) return; // not while it's running
  if (mode === 'tempo' && segment) return; // with a segment, tempo mode always starts at its first bar

  score.goTo(time);
  if (mode === 'wait') {
    waitMode.resume();
  } else {
    tempoMode.stop(); // a finished run goes back to "ready"
    tempoStartTime = time;
    updateToolbar();
  }
});

window.addEventListener('keydown', (event) => {
  if (!songLoaded || mode !== 'wait') return;
  if (event.code === 'ArrowRight') waitMode.skipForward();
  if (event.code === 'ArrowLeft') waitMode.skipBack();
});

// Clicking a button leaves it "focused", and then Space/Enter would click it again.
// Moving focus away after each click keeps the computer-piano keys working normally.
for (const button of document.querySelectorAll('button')) {
  button.addEventListener('click', () => button.blur());
}

updateToolbar();

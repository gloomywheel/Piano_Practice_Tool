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

// ---------- Toolbar ----------

function updateToolbar() {
  // Show only the controls that make sense right now.
  const tempoRunning = mode === 'tempo' && ['count-in', 'playing'].includes(tempoMode.phase);
  $('tempo-controls').hidden = mode !== 'tempo';
  $('stop-button').hidden = !tempoRunning;
  $('start-button').hidden = tempoRunning;
  $('back-button').hidden = mode !== 'wait';
  $('next-button').hidden = mode !== 'wait';

  if (!songLoaded) {
    $('target-info').textContent = 'Open a song or pick an example to begin.';
    $('score-info').innerHTML = '';
    return;
  }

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

  const messages = {
    'idle': 'Set the speed, then press Start. You get a 4-beat count-in.',
    'count-in': `Get ready… ${tempoMode.countdown}`,
    'playing': 'Play along!',
    'done': `🎉 Done! ${hit} of ${total} notes on time (${Math.round((100 * hit) / Math.max(total, 1))}%)`,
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
  if (!songLoaded) return updateToolbar();
  if (mode === 'wait') {
    waitMode.start();
  } else {
    score.reset();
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

$('start-button').addEventListener('click', () => {
  if (!songLoaded) return;
  if (mode === 'wait') waitMode.start();
  else tempoMode.start(Number($('bpm-slider').value));
});
$('stop-button').addEventListener('click', () => tempoMode.stop());
$('next-button').addEventListener('click', () => {
  if (songLoaded && mode === 'wait') waitMode.skipForward();
});
$('back-button').addEventListener('click', () => {
  if (songLoaded && mode === 'wait') waitMode.skipBack();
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

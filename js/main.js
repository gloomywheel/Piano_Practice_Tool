// main.js — the starting point. It creates the pieces and connects them together.

import { createKeyboard } from './keyboard.js';
import { startMidiInput, startComputerKeyboardInput } from './input.js';
import { createScore } from './score.js';
import { createWaitMode } from './wait-mode.js';
import { createTempoMode } from './tempo-mode.js';
import { createMetronome } from './metronome.js';
import { noteName } from './notes.js';
import { createEditor } from './edit.js';
import { canSaveFiles, openSongFile, getSaveHandle, saveSongFile } from './song-file.js';
import { createDynamics } from './dynamics.js';
import { createLoudnessGuide } from './loudness-guide.js';
import { createPedal } from './pedal.js';
import { createProgress } from './progress.js';
import { createLearn } from './learn/lesson-panel.js';

const $ = (id) => document.getElementById(id); // short way to write document.getElementById

const keyboard = createKeyboard($('keyboard'));
const score = createScore($('score'));
const waitMode = createWaitMode(score, keyboard, updateToolbar);
const metronome = createMetronome(); // the clicks in tempo mode
const tempoMode = createTempoMode(score, keyboard, metronome, updateToolbar);
const dynamics = createDynamics($('dynamics')); // how loud and how evenly you play
const loudness = createLoudnessGuide(); // how hard to press each note (only some songs have this)
const pedal = createPedal($('pedal-info')); // when to use the sustain pedal (only some songs have this)
const progress = createProgress(); // remembers lessons, best scores and practice time between visits
const learn = createLearn({
  panel: $('learn-panel'),
  progress,
  keyboard,
  openSong: openLessonSong,
  onChange: updateToolbar,
});

let songLoaded = false;
let mode = 'wait'; // 'wait' or 'tempo'
let tempoStartTime = 0; // where tempo mode begins (whole notes from the start); set by clicking the music

// Segment: practise only some bars, over and over.
let segment = null;   // { from, to, firstBar, lastBar } ("from"/"to" in whole notes), or null for the whole song
let picking = null;   // while choosing bars: 'first', then the first bar you clicked
let runs = [];        // tempo mode: % of notes on time in each run through the segment
let runRecorded = false;

// Editing notes (the Edit button): see edit.js and song-file.js.
let editor = null;       // the song's MusicXML, ready to change (null for .mxl files, which are zipped)
let songFileName = '';   // e.g. "obaachan.musicxml", suggested when saving
let fileHandle = null;   // Chrome's ticket for saving into the song's file (null until you allow it)
let editing = false;     // true after pressing Edit: the next key you play changes the music
let editMessage = '';    // what the last edit did, shown in the toolbar
let undoHistory = [];    // the song's text before each edit, newest last

// ---------- Toolbar ----------

function updateToolbar() {
  drawPedalInfo();
  // Show only the controls that make sense right now.
  const tempoRunning = mode === 'tempo' && ['count-in', 'playing'].includes(tempoMode.phase);
  $('tempo-controls').hidden = mode !== 'tempo';
  $('stop-button').hidden = !tempoRunning;
  $('start-button').hidden = tempoRunning;
  $('back-button').hidden = mode !== 'wait';
  $('next-button').hidden = mode !== 'wait';
  $('segment-button').hidden = false; // (lesson drills hide it, below)
  $('segment-button').textContent = picking ? 'Cancel' : segment ? '✕ Segment off' : 'Segment';
  $('segment-button').classList.toggle('active', Boolean(picking || segment));
  $('edit-button').hidden = mode !== 'wait' || learn.song; // lesson songs aren't for editing
  $('edit-button').textContent = editing ? 'Cancel edit' : '✎ Edit note';
  $('edit-button').classList.toggle('active', editing);
  $('undo-button').hidden = mode !== 'wait' || undoHistory.length === 0;
  $('edit-info').textContent = editMessage;
  // Drills have a Hint button; song lessons have a Show keys / Hide keys switch in the same place.
  $('hint-button').hidden = learn.touch || (!learn.active && !learn.song);
  $('pictures-button').hidden = !learn.canShowPictures;
  $('pictures-button').textContent = learn.picturesShown ? '🎼 Hide notes on keys' : '🎼 Show notes on keys';
  $('hint-button').textContent = learn.active ? '💡 Hint' : learn.keysShown ? '🙈 Hide keys' : '👁 Show keys';

  // During a lesson drill, hide the buttons that would jump around or change the music.
  if (learn.active) {
    for (const id of ['back-button', 'next-button', 'segment-button', 'edit-button', 'undo-button']) $(id).hidden = true;
    $('target-info').textContent = learn.message;
    $('score-info').innerHTML = learn.scoreHtml;
    $('segment-info').textContent = '';
    return;
  }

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

  if (editing) {
    $('target-info').textContent =
      'Edit: press a key. If it\'s in this step it gets removed; if not, it gets added.';
    return;
  }

  if (mode === 'wait') {
    const { correct, wrong } = waitMode.stats;
    $('score-info').innerHTML = `<span class="good">✓ ${correct}</span> <span class="bad">✗ ${wrong}</span>`;
    $('target-info').textContent = waitMode.finished
      ? '🎉 Finished! Press Start to play again.'
      : learn.answersHidden
        ? learn.songInfo + aimText() // song lessons: read it from the music, not from here
        : 'Play: ' + waitMode.remainingTargets.map(noteName).join(' + ');
    learn.waitUpdate(waitMode.finished, waitMode.stats, { segment: Boolean(segment), laps: waitMode.laps });
    return;
  }

  // Tempo mode
  const { hit, missed, extra, total } = tempoMode.stats;
  $('score-info').innerHTML =
    `<span class="good">✓ ${hit} on time</span> ` +
    `<span class="bad">✗ ${missed} missed, ${extra} wrong</span>`;

  const percent = Math.round((100 * hit) / Math.max(total, 1));

  // Rhythm lessons: a reminder of what to do, and the result when a run ends.
  if (learn.rhythm) {
    $('segment-button').hidden = true;
    $('segment-info').textContent = learn.rhythmInfo;
  }
  if (learn.song && !segment) $('segment-info').textContent = learn.songTempoInfo;
  if (learn.rhythm || learn.song) {
    learn.tempoUpdate(tempoMode.phase, tempoMode.stats, {
      bpm: Number($('bpm-slider').value),
      segment: Boolean(segment),
    });
  }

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

// What to do with the pedal where the cursor is now, and what your foot is doing.
function drawPedalInfo() {
  pedal.draw(songLoaded && !learn.active && !score.isAtEnd() ? score.currentTime() : null);
}

// With the keys hidden you can't see the numbers on them, so say roughly how hard to press this step.
function aimText() {
  const numbers = waitMode.remainingTargets
    .map((note) => loudness.at(score.currentTime(), note))
    .filter((number) => number !== null);
  if (numbers.length === 0) return '';
  const softest = Math.min(...numbers);
  const loudest = Math.max(...numbers);
  return ` · how hard: ${softest === loudest ? softest : `${softest} to ${loudest}`}`;
}

// ---------- Notes you play ----------

// "velocity" is how hard you played (1 to 127); it's missing for computer keys.
function handleNoteOn(note, timeStamp, velocity) {
  keyboard.press(note);
  progress.notePlayed(); // counts towards today's practice time
  // In a lesson drill, the note you played isn't shown (seeing "You played: E4" would tell you the answer).
  $('last-note').textContent = learn.answersHidden ? '' : `You played: ${noteName(note)}`;
  if (!songLoaded) {
    dynamics.noteOn(note, velocity); // free playing
    return;
  }

  // After pressing Edit, this key changes the music instead of being checked.
  if (editing) {
    editing = false;
    editNote(note);
    return;
  }

  // Where the cursor is now. (A right note moves it on, so look before asking.)
  const timeBefore = score.currentTime();

  // Ask the current mode whether this note was right. It answers 'correct', 'wrong' or null.
  const result = mode === 'wait'
    ? waitMode.noteOn(note)
    : tempoMode.noteOn(note, timeStamp);
  if (result) keyboard.markResult(note, result);
  if (result === 'correct') {
    pedal.notePlayed(mode === 'wait' ? timeBefore : tempoMode.lastHitTime, timeStamp);
    drawPedalInfo();
  }
  // Wrong notes are often just brushed by accident, so they don't count for evenness.
  // Loud-and-soft lessons have their own display.
  if (result !== 'wrong' && !learn.touch) {
    const time = mode === 'wait' ? timeBefore : tempoMode.lastHitTime;
    dynamics.noteOn(note, velocity, result === 'correct' ? loudness.at(time, note) : null);
  }
  learn.noteResult(result, mode === 'wait' && waitMode.stepFinished, note, velocity); // only does anything during a lesson drill
}

function handleNoteOff(note) {
  keyboard.release(note);
}

startMidiInput(handleNoteOn, handleNoteOff, (message) => {
  $('status').textContent = message;
}, (isDown, timeStamp) => {
  pedal.moved(isDown, timeStamp);
  drawPedalInfo();
});

startComputerKeyboardInput(handleNoteOn, handleNoteOff, (baseNote) => {
  $('octave-info').textContent = `Computer keys: A = ${noteName(baseNote)} (Z / X: octave)`;
});

// ---------- Modes ----------

// Get the current mode ready from the start of the song.
// Wait mode begins straight away; tempo mode waits for you to press Start.
function prepareMode() {
  editing = false;
  dynamics.reset();
  pedal.reset();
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
  if (!learn.song) learn.stop(); // a song lesson carries on in the other mode
  mode = event.target.value;
  event.target.blur();
  prepareMode();
});

$('bpm-slider').addEventListener('input', (event) => {
  $('bpm-label').textContent = `${event.target.value} BPM`;
});
$('bpm-slider').addEventListener('change', (event) => event.target.blur());

// The metronome's setting and volume, remembered in this browser between visits.
for (const [id, name] of [['metronome-select', 'setting'], ['metronome-volume', 'volume']]) {
  const control = $(id);
  const saved = localStorage.getItem(`piano-${id}`);
  if (saved !== null) control.value = saved;
  const apply = () => {
    metronome[name] = name === 'volume' ? Number(control.value) / 100 : control.value;
    $('metronome-volume').hidden = $('metronome-select').value === 'off';
  };
  apply();
  control.addEventListener('input', () => {
    apply();
    localStorage.setItem(`piano-${id}`, control.value);
  });
  control.addEventListener('change', () => control.blur());
}

// ---------- Loading songs ----------

// Get a song's contents from a File or a URL. For a .musicxml file we read the text
// ourselves (instead of letting OSMD do it), because the editor needs the text too.
// .mxl files are zipped, so those go to OSMD as they are and can't be edited.
async function readSong(fileOrUrl) {
  // A song made by the app itself (a lesson drill): { name, text }.
  // (A File also has a "text", but it's a method, so check it's an actual string.)
  if (typeof fileOrUrl?.text === 'string') {
    return { name: fileOrUrl.name, data: fileOrUrl.text, text: fileOrUrl.text };
  }
  const name = fileOrUrl instanceof File ? fileOrUrl.name : fileOrUrl.split('/').pop();
  if (name.toLowerCase().endsWith('.mxl')) return { name, data: fileOrUrl, text: null };
  if (fileOrUrl instanceof File) {
    const text = await fileOrUrl.text();
    return { name, data: text, text };
  }
  // cache: 'no-store' = always fetch the file again, so you see your latest edits.
  const response = await fetch(fileOrUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const text = await response.text();
  return { name, data: text, text };
}

// "handle" is only given when the song was opened with Chrome's file picker (see song-file.js).
// "fromLesson" = the Learn menu is opening one of its own lessons (so don't end the lesson).
async function loadSong(fileOrUrl, handle = null, { fromLesson = false } = {}) {
  if (!fromLesson) learn.stop();
  tempoMode.stop();
  tempoMode.songChanged();
  segment = null;
  picking = null;
  editing = false;
  editMessage = '';
  undoHistory = [];
  score.highlight(null);
  $('target-info').textContent = 'Loading…';
  try {
    const song = await readSong(fileOrUrl);
    await pedal.load(song.name);
    score.setPedal(pedal.spans);
    await score.load(song.data);
    songLoaded = true;
    songFileName = song.name;
    await loudness.load(song.name);
    keyboard.setLoudness(loudness.available ? loudness.at : null);
    fileHandle = handle;
    try {
      editor = song.text ? createEditor(song.text) : null;
    } catch {
      editor = null; // the song still plays; it just can't be edited
    }
  } catch (error) {
    songLoaded = false;
    alert(`Could not load that song: ${error.message}`);
  }
  prepareMode();
}

// In Chrome, "Open song…" uses Chrome's own file picker, which lets us save edits back
// into the file later. Other browsers use the ordinary picker below.
$('open-button').addEventListener('click', async (event) => {
  if (!canSaveFiles) return;
  event.preventDefault(); // don't open the ordinary picker as well
  try {
    const picked = await openSongFile();
    if (picked) loadSong(picked.file, picked.handle);
  } catch (error) {
    alert(`Could not open that file: ${error.message}`);
  }
});

$('file-input').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (file) loadSong(file);
  event.target.value = ''; // so picking the same file again still triggers "change"
});

// The Learn menu opens its lessons through this.
// Drills use wait mode; rhythm lessons use tempo mode at the lesson's speed.
// "bars" ([first, last], optional) sets those bars as a segment, for lessons on one section of a song.
async function openLessonSong(source, { mode: lessonMode = 'wait', bpm = null, bars = null } = {}) {
  mode = lessonMode;
  $('mode-select').value = lessonMode;
  if (bpm) {
    $('bpm-slider').value = bpm;
    $('bpm-label').textContent = `${bpm} BPM`;
  }
  await loadSong(source, null, { fromLesson: true });
  if (bars && songLoaded) {
    const first = score.barByNumber(bars[0]);
    const last = score.barByNumber(bars[1]);
    if (first && last) {
      segment = { from: first.start, to: last.end, firstBar: bars[0], lastBar: bars[1] };
      runs = [];
      score.highlight(segment);
      prepareMode();
    }
  }
}

$('learn-button').addEventListener('click', () => learn.showMenu());
$('pictures-button').addEventListener('click', () => learn.togglePictures());
$('hint-button').addEventListener('click', () => (learn.active ? learn.hint() : learn.toggleKeys()));

// ---------- Editing notes ----------

// Draw the edited music, and put the cursor (and segment) back where they were.
async function showEditedSong(time) {
  await score.load(editor.text);
  tempoMode.songChanged(); // tempo mode's list of notes is out of date now
  score.highlight(segment);
  score.goTo(time);
  waitMode.resume();
}

async function saveEdits() {
  if (!fileHandle) {
    editMessage += ' (not saved to the file)';
    return;
  }
  try {
    await saveSongFile(fileHandle, editor.text);
    editMessage += ` · saved to ${fileHandle.name}`;
  } catch (error) {
    editMessage += ` (couldn't save to the file: ${error.message})`;
  }
}

// The key you pressed after Edit: remove it from this step if it's there, otherwise add it.
async function editNote(note) {
  const time = score.currentTime();
  const bar = score.currentBar();
  const textBefore = editor.text;
  const result = editor.toggle(time, note, score.measureStarts(), score.notesUnderCursor());
  editMessage = result.message + (result.ok ? ` in bar ${bar}` : '');
  if (result.ok) {
    undoHistory.push(textBefore);
    await showEditedSong(time);
    await saveEdits();
  }
  updateToolbar();
}

$('edit-button').addEventListener('click', async () => {
  if (!songLoaded || picking || mode !== 'wait') return;
  if (editing) {
    editing = false; // Cancel
    updateToolbar();
    return;
  }
  if (!editor) {
    editMessage = 'Only .musicxml songs can be edited (.mxl files are zipped).';
    updateToolbar();
    return;
  }
  // The first time, ask Chrome for permission to save into the file. Chrome only
  // allows that question right after a click, which is why it happens here.
  if (canSaveFiles) {
    try {
      const handle = await getSaveHandle(fileHandle, songFileName);
      if (!handle) return; // you said no, so don't start editing
      fileHandle = handle;
    } catch (error) {
      editMessage = `Can't save to that file: ${error.message}`;
      updateToolbar();
      return;
    }
  }
  editing = true;
  updateToolbar();
});

$('undo-button').addEventListener('click', async () => {
  if (undoHistory.length === 0) return;
  editing = false;
  const time = score.currentTime();
  editor = createEditor(undoHistory.pop());
  editMessage = 'Undid the last edit';
  await showEditedSong(time);
  await saveEdits();
  updateToolbar();
});

$('example-select').addEventListener('change', (event) => {
  if (event.target.value) loadSong(event.target.value);
  event.target.value = ''; // go back to showing "Examples…"
  event.target.blur();
});

// ---------- Buttons and arrow keys ----------

// Start tempo mode: from the segment's first bar if there is one, otherwise from where you clicked.
function startTempo(countIn) {
  dynamics.reset();
  pedal.reset();
  runRecorded = false;
  tempoMode.start(Number($('bpm-slider').value), {
    from: segment ? segment.from : tempoStartTime,
    to: segment ? segment.to : Infinity,
    countIn,
    hold: Boolean(segment), // with a segment: when it ends, wait at its first note
  });
}

$('start-button').addEventListener('click', () => {
  if (learn.active) return learn.retry(); // in a drill, Start = start again with new notes
  if (!songLoaded || picking) return;
  if (mode === 'wait') {
    dynamics.reset();
    pedal.reset();
    waitMode.start();
  } else {
    startTempo(4);
  }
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
  if (!songLoaded || event.target.closest('.toolbar') || event.target.closest('#learn-panel')) return;
  if (learn.active) return; // no jumping around during a drill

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
  if (!songLoaded || mode !== 'wait' || learn.active) return;
  if (event.code === 'ArrowRight') waitMode.skipForward();
  if (event.code === 'ArrowLeft') waitMode.skipBack();
});

// Clicking a button leaves it "focused", and then Space/Enter would click it again.
// Moving focus away after each click keeps the computer-piano keys working normally.
for (const button of document.querySelectorAll('button')) {
  button.addEventListener('click', () => button.blur());
}

updateToolbar();

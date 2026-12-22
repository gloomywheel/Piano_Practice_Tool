// lesson-panel.js — the Learn menu, and running a lesson.
//
// There are five kinds of lesson (see curriculum.js):
//   - 'card':   a short explanation with a small example drawn underneath. "Got it" ticks it.
//   - 'drill':  name-the-note practice. A short random "song" played in wait mode, with the answers
//               hidden: no yellow keys and no "Play: C4" text. For each note we note down whether
//               you got it right first time without a hint, and how long it took.
//   - 'rhythm': one note played in different rhythms, in tempo mode. The score is how many
//               notes you played on time.
//   - 'touch':  a short tune where how hard you press is what counts (see touch.js). The keys are shown.
//   - 'song':   a real piece, opened like any song. The keys aren't highlighted (you read the music),
//               unless you press "Show keys". A full play-through in wait mode with enough notes right
//               ticks the lesson; tempo-mode runs save your best speed.
//               A song lesson with "bars" is one section: those bars are set as a segment that loops,
//               and each time round (a "lap") is scored on its own.
//               A song lesson with mode: 'tempo' (the "Song in time" lessons) opens in tempo mode instead,
//               and a run with enough notes on time ticks it.
// Results are saved in your progress (progress.js).

import { UNITS, ALL_LESSONS } from './curriculum.js';
import { drillXml, pickNotes, parseNote } from './drill-xml.js';
import { rhythmXml } from './rhythm-xml.js';
import { touchXml, createTouchRun } from './touch.js';

export function createLearn({ panel, progress, keyboard, openSong, onChange }) {
  let lesson = null;    // the lesson running (or just finished), or null

  // Drill state
  let active = false;   // true while a drill is waiting for notes
  let sequence = [];    // the drill's notes, e.g. ['E4', 'B4', ...]
  let index = 0;        // which of them you're on
  let clean = 0;        // notes right first time without a hint
  let wrongPresses = 0; // every wrong key pressed
  let missed = false;   // a wrong key was pressed on this note
  let hinted = false;   // Hint was used on this note
  let stepStart = 0;    // when this note appeared (performance.now(), in ms)
  let times = [];       // seconds taken for each note

  // Drills: "notes on keys" draws each key's place on the staff on a zoomed-in piano.
  // It starts on for a lesson you haven't passed yet, and off once you have (you can always switch it).
  let picturesShown = false;

  let touch = null;     // the loud-and-soft exercise running (from touch.js), or null

  let shownCard = null; // the explanation card on screen (cards don't change the lesson running)

  // Rhythm and song state
  let tempoRunning = false;  // a tempo-mode run has started and not finished yet
  let waitRunning = false;   // a wait-mode play-through of a song has started and not finished yet
  let keysShown = false;     // song lessons: "Show keys" is on
  let keysShownUsed = false; // song lessons: keys were shown at some point during this run
  let lapMark = { laps: 0, correct: 0, wrong: 0 }; // section lessons: wait mode's counts when this lap began
  let lastWait = { correct: 0, wrong: 0 };         // wait mode's counts, the last time we heard

  // ----- Drawing the panel -----

  const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const KIND_ICONS = { card: '📖', drill: '🎯', rhythm: '🥁', touch: '🎚️', song: '🎵' };

  function statsLine() {
    return `🔥 ${progress.streak()}-day streak · ${progress.minutesToday()} min today · ` +
      `${progress.lessonsDone()} of ${ALL_LESSONS.length} lessons done`;
  }

  function header(title) {
    return `<header><h2>${title}</h2><button data-action="close" title="Close (Esc)">✕</button></header>`;
  }

  // "message" (optional) is shown at the bottom, e.g. after loading a progress file.
  function showMenu(message = '') {
    const units = UNITS.map((unit) => {
      const items = unit.lessons.map((l) => {
        const saved = progress.lesson(l.id);
        const mark = saved?.done ? '<span class="tick">✓</span>' : '<span class="todo">○</span>';
        const bestTempo = progress.song(l.id)?.bestTempo;
        const best = (saved?.best != null ? `best ${saved.best}%` : '') +
          (bestTempo ? ` · ♩ ${bestTempo} BPM` : '');
        const bestHtml = best ? `<span class="best">${best}</span>` : '';
        return `<button class="lesson" data-action="start" data-id="${l.id}">
            ${mark}<span class="lesson-title">${KIND_ICONS[l.kind]} ${escapeHtml(l.title)}</span>${bestHtml}
            <span class="lesson-tip">${escapeHtml(l.tip)}</span>
          </button>`;
      }).join('');
      const done = unit.lessons.filter((l) => progress.lesson(l.id)?.done).length;
      return `<h3>${escapeHtml(unit.title)} <small>${done} of ${unit.lessons.length} done</small></h3>
        <p class="learn-help">${escapeHtml(unit.about)}</p>${items}`;
    }).join('');

    // The first lesson you haven't passed yet, so you don't have to hunt for it.
    const next = ALL_LESSONS.find((l) => !progress.lesson(l.id)?.done);
    const carryOn = next
      ? `<button class="carry-on" data-action="start" data-id="${next.id}">▶ Carry on: ${KIND_ICONS[next.kind]} ${escapeHtml(next.title)}</button>`
      : '';

    panel.innerHTML = `<div class="learn-box">
        ${header('🎓 Learn piano')}
        <p class="learn-stats">${statsLine()}</p>
        ${carryOn}
        <p class="learn-help">📖 read a short explanation · 🎯 name-the-note drill: play each note you see
          (the keys aren't highlighted, so you have to read it) · 🥁 rhythm: play in time with the count-in ·
          🎚️ touch: practise loud and soft (needs the real piano) ·
          🎵 song: read and play a real piece, first in wait mode, then in tempo mode.
          Every stage mixes a bit of each. Work down the list; each lesson ticks when you pass it.</p>
        ${units}
        <footer class="learn-footer">
          <p>Your progress is saved in this browser on this computer. To carry it to another computer,
            save it to a file here and load that file there (loading keeps the best of both).</p>
          ${message ? `<p class="learn-message">${escapeHtml(message)}</p>` : ''}
          <button data-action="export">💾 Save progress to a file</button>
          <button data-action="import">📂 Load progress from a file</button>
        </footer>
      </div>`;
    panel.hidden = false;
  }

  function nextLessonButton(after = lesson) {
    const next = ALL_LESSONS[ALL_LESSONS.indexOf(after) + 1];
    return next
      ? `<button data-action="start" data-id="${next.id}">Next: ${KIND_ICONS[next.kind]} ${escapeHtml(next.title)} ▶</button>`
      : '';
  }

  // The results screen after a drill or a rhythm run.
  // "verdict" (optional) replaces the usual passed / not passed line.
  // "again" (optional) changes the first button, e.g. { label: 'Keep practising', action: 'close' }.
  function showResults({ headline, detail, passed, newBest, verdict, again = { label: '↻ Try again', action: 'retry' } }) {
    verdict ??= passed
      ? '<p class="pass">✓ Passed! Lesson ticked.</p>'
      : `<p class="fail">You need ${lesson.passMark}% to pass. Have another go: it gets easier every time.</p>`;
    panel.innerHTML = `<div class="learn-box results">
        ${header(escapeHtml(lesson.title))}
        <p class="big">${headline}${newBest ? ' · <span class="new-best">new best!</span>' : ''}</p>
        <p>${detail}</p>
        ${verdict}
        <p class="learn-stats">${statsLine()}</p>
        <div class="learn-buttons">
          <button data-action="${again.action}">${again.label}</button>
          ${nextLessonButton()}
          <button data-action="menu">Lesson menu</button>
        </div>
      </div>`;
    panel.hidden = false;
  }

  // An explanation card: text, then a small example drawn by its own copy of OSMD.
  async function showCard(card) {
    shownCard = card;
    panel.innerHTML = `<div class="learn-box card">
        ${header(`📖 ${escapeHtml(card.title)}`)}
        ${card.body.map((paragraph) => `<p>${paragraph}</p>`).join('')}
        <div class="card-example"></div>
        ${card.after ? card.after.map((paragraph) => `<p>${paragraph}</p>`).join('') : ''}
        <div class="learn-buttons">
          <button data-action="got-it">✓ Got it</button>
          <button data-action="menu">Lesson menu</button>
        </div>
      </div>`;
    panel.hidden = false;

    if (!card.example) return;
    const example = card.example;
    const xml = example.rhythm
      ? rhythmXml({ title: '', pattern: example.rhythm, time: example.time, counts: true })
      : drillXml({ title: '', clef: example.clef, sequence: example.notes, labels: example.labels, fifths: example.fifths, symbols: example.symbols ?? null });
    const osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(panel.querySelector('.card-example'), {
      backend: 'svg', autoResize: false, drawTitle: false, drawPartNames: false, drawMeasureNumbers: false,
    });
    await osmd.load(xml);
    osmd.Zoom = 0.85;
    osmd.render();
  }

  function close() {
    panel.hidden = true;
  }

  // ----- Running lessons -----

  async function startLesson(l) {
    if (l.kind === 'card') {
      showCard(l);
      return;
    }
    close();
    lesson = l;
    active = false;
    touch = null;
    drawPictures();
    tempoRunning = false;
    waitRunning = false;
    keysShown = false;
    keysShownUsed = false;
    lapMark = { laps: 0, correct: 0, wrong: 0 };
    lastWait = { correct: 0, wrong: 0 };

    if (l.kind === 'song') {
      await openSong(l.file, { mode: l.mode ?? 'wait', bpm: l.bpm ?? null, bars: l.bars ?? null });
      keyboard.setTargetsVisible(false);
      waitRunning = true;
      onChange();
      return;
    }

    if (l.kind === 'rhythm') {
      const text = rhythmXml({ title: l.title, pattern: l.pattern, time: l.time, note: l.note, counts: l.counts });
      await openSong({ name: `${l.id}.musicxml`, text }, { mode: 'tempo', bpm: l.bpm });
      onChange();
      return;
    }

    if (l.kind === 'touch') {
      await openSong({ name: `${l.id}.musicxml`, text: touchXml(l.title, l) }, { mode: 'wait' });
      touch = createTouchRun(l);
      active = true;
      keyboard.setTargetsVisible(true);
      keyboard.setLoudness(touch.aimAt);
      onChange();
      return;
    }

    // Chord drills: "chords" maps each chord's notes to its name, e.g. { 'C4+E4+G4': 'C' }.
    // With fromNames, only the names are shown and you work out the notes.
    sequence = pickNotes(l.chords ? Object.keys(l.chords) : l.notes, l.count);
    const text = drillXml({
      title: l.title, clef: l.clef, sequence,
      symbols: l.fromNames ? sequence.map((chord) => l.chords[chord]) : null,
      hideNotes: Boolean(l.fromNames),
    });
    await openSong({ name: `${l.id}.musicxml`, text }, { mode: 'wait' });
    index = 0;
    clean = 0;
    wrongPresses = 0;
    missed = false;
    hinted = false;
    times = [];
    active = true;
    picturesShown = !progress.lesson(l.id)?.done;
    drawPictures();
    keyboard.setTargetsVisible(false);
    stepStart = performance.now();
    onChange();
  }

  // Notes on keys makes no sense when the drill hides its notes (chords from their names).
  const canShowPictures = () => active && !touch && !lesson.fromNames;

  function drawPictures() {
    if (!canShowPictures() || !picturesShown) return keyboard.showAll();
    const names = lesson.chords ? Object.keys(lesson.chords).flatMap((chord) => chord.split('+')) : lesson.notes;
    keyboard.showRange(names.map((name) => parseNote(name).midi), lesson.clef);
  }

  function finishDrill() {
    active = false;
    drawPictures(); // back to the whole piano
    keyboard.setTargetsVisible(true);
    const accuracy = Math.round((100 * clean) / sequence.length);
    const secondsPerNote = (times.reduce((a, b) => a + b, 0) / times.length).toFixed(1);
    const result = progress.recordLesson(lesson.id, {
      accuracy, secondsPerNote: Number(secondsPerNote), passMark: lesson.passMark,
    });
    showResults({
      headline: `${clean} of ${sequence.length} right first time (${accuracy}%)`,
      detail: `${secondsPerNote} seconds per note` +
        (wrongPresses ? ` · ${wrongPresses} wrong key${wrongPresses === 1 ? '' : 's'} pressed` : ''),
      ...result,
    });
    onChange();
  }

  function finishTouch() {
    const run = touch;
    active = false;
    touch = null;
    if (run.judged === 0) {
      showResults({
        headline: 'I couldn\'t tell how hard you pressed',
        detail: 'This lesson needs the real piano: computer keys are always the same loudness.',
        verdict: '',
      });
    } else {
      const accuracy = Math.round((100 * run.good) / run.judged);
      const result = progress.recordLesson(lesson.id, { accuracy, secondsPerNote: null, passMark: lesson.passMark });
      showResults({
        headline: `${run.good} of ${run.judged} beats at the right loudness (${accuracy}%)`,
        detail: run.summary,
        ...result,
      });
    }
    onChange();
  }

  function finishRhythm({ hit, missed: notesMissed, extra, total }) {
    const accuracy = Math.round((100 * hit) / Math.max(total, 1));
    const result = progress.recordLesson(lesson.id, { accuracy, secondsPerNote: null, passMark: lesson.passMark });
    showResults({
      headline: `${hit} of ${total} notes on time (${accuracy}%)`,
      detail: `${notesMissed} missed or too early/late` + (extra ? ` · ${extra} extra note${extra === 1 ? '' : 's'}` : '') +
        `. Tip: count out loud with the numbers under the notes.`,
      ...result,
    });
  }

  function finishSongWait({ correct, wrong }) {
    const accuracy = Math.round((100 * correct) / Math.max(correct + wrong, 1));
    const headline = `Played through: ${correct} notes right, ${wrong} wrong (${accuracy}%)`;
    if (keysShownUsed) {
      showResults({
        headline, detail: 'You used Show keys this time, so this run isn\'t saved.',
        verdict: '<p class="fail">To tick the lesson, play it through once with the keys hidden.</p>',
      });
      return;
    }
    const result = progress.recordLesson(lesson.id, { accuracy, secondsPerNote: null, passMark: lesson.passMark });
    showResults({
      headline,
      detail: result.passed
        ? 'Next step: switch to Tempo mode and play it in time. Start slow, then speed up.'
        : 'Tip: use Segment to practise the bars you got wrong, then play it all again.',
      ...result,
    });
  }

  // One time round a section (section lessons loop their bars).
  function finishSectionLap({ correct, wrong }) {
    const accuracy = Math.round((100 * correct) / Math.max(correct + wrong, 1));
    const headline = `${correct} notes right, ${wrong} wrong (${accuracy}%)`;
    const again = { label: '↻ Keep practising', action: 'close' };
    const detail = 'The section has started again from the top. Close this to keep going, or move on.';
    if (keysShownUsed) {
      showResults({
        headline, detail, again,
        verdict: '<p class="fail">You used Show keys, so this time round isn\'t saved. Try once with the keys hidden.</p>',
      });
      return;
    }
    const result = progress.recordLesson(lesson.id, { accuracy, secondsPerNote: null, passMark: lesson.passMark });
    showResults({ headline, detail, again, ...result });
  }

  function finishSongTempo({ hit, total }, bpm) {
    const accuracy = Math.round((100 * hit) / Math.max(total, 1));
    const headline = `At ${bpm} BPM: ${hit} of ${total} notes on time (${accuracy}%)`;
    if (keysShownUsed) {
      showResults({ headline, detail: 'You used Show keys this time, so this run isn\'t saved.', verdict: '' });
      return;
    }
    const { newBest } = progress.recordTempo(lesson.id, { bpm, accuracy, passMark: lesson.passMark });
    const best = progress.song(lesson.id)?.bestTempo;
    if (lesson.mode === 'tempo') {
      // "Song in time" lessons are ticked by playing them in time.
      const result = progress.recordLesson(lesson.id, { accuracy, secondsPerNote: null, passMark: lesson.passMark });
      showResults({
        headline,
        detail: result.passed
          ? 'Well played! Try it faster: move the speed slider up a little and press Start.'
          : 'Count along with the clicks, and try it a little slower if you need to (the speed slider).',
        passed: result.passed,
        newBest: result.newBest || newBest,
      });
      return;
    }
    showResults({
      headline,
      detail: (best ? `Your best speed with ${lesson.passMark}% on time: ${best} BPM.` : '') +
        (accuracy >= lesson.passMark ? ' Try it a little faster next time.' : ' Try it a little slower, then build up.'),
      newBest,
      verdict: '',
    });
  }

  // ----- Saving progress to a file, and loading it -----

  function exportProgress() {
    const blob = new Blob([progress.exportText()], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    link.download = `piano-progress-${today}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = '.json,application/json';
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0];
    importInput.value = ''; // so picking the same file again still works
    if (!file) return;
    try {
      progress.importText(await file.text());
      showMenu(`✓ Loaded progress from ${file.name}.`);
    } catch (error) {
      showMenu(`✗ ${error.message}`);
    }
    onChange();
  });

  // Clicks inside the panel: every button says what it does in data-action.
  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) {
      if (event.target === panel) close(); // clicked the dark area around the box
      return;
    }
    button.blur();
    const action = button.dataset.action;
    if (action === 'close') close();
    if (action === 'menu') showMenu();
    if (action === 'export') exportProgress();
    if (action === 'import') importInput.click();
    if (action === 'retry') startLesson(lesson);
    if (action === 'start') startLesson(ALL_LESSONS.find((l) => l.id === button.dataset.id));
    if (action === 'got-it') {
      progress.markDone(shownCard.id);
      const next = ALL_LESSONS[ALL_LESSONS.indexOf(shownCard) + 1];
      if (next) startLesson(next);
      else showMenu();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && !panel.hidden) close();
  });

  return {
    showMenu,
    get menuOpen() { return !panel.hidden; },

    // True while a drill is running: main.js then hides the answers and some buttons.
    get active() { return active; },
    // True while a loud-and-soft exercise is running (it shows its own loudness display).
    get touch() { return touch !== null; },
    // True while a rhythm lesson is open (in tempo mode).
    get rhythm() { return lesson?.kind === 'rhythm'; },
    // True while a song lesson is open (wait or tempo mode).
    get song() { return lesson?.kind === 'song'; },
    get keysShown() { return keysShown; },
    // Song lessons hide the "Play: …" text and the yellow keys, unless you pressed Show keys.
    get answersHidden() { return active || (lesson?.kind === 'song' && !keysShown); },
    get songInfo() {
      return `🎵 ${lesson.title}: read the music and play it` + (keysShown ? '' : ' (stuck? press 👁 Show keys)');
    },
    // Shown under the toolbar for a song lesson in tempo mode.
    get songTempoInfo() {
      return `🎵 ${lesson.title}: count along with the clicks and play in time · ` +
        `${lesson.passMark}% on time to pass` + (keysShown ? '' : ' · stuck? press 👁 Show keys');
    },

    // What to show in the toolbar during a drill.
    get message() {
      if (touch) return `${lesson.title}: ${touch.goal} (${touch.position})`;
      const what = lesson.fromNames ? 'play the chord named above the staff, root from middle C up'
        : lesson.chords ? 'play the chord you see (all its notes)' : 'play the note you see';
      const position = `${lesson.title}: ${what} (${index + 1} of ${sequence.length}).`;
      const answer = lesson.chords
        ? `${lesson.chords[sequence[index]]}: ${sequence[index].split('+').join(' + ')}`
        : sequence[index];
      return hinted ? `${position} Hint: it's ${answer}.` : `${position} Stuck? Press Hint.`;
    },
    get scoreHtml() {
      if (touch) return touch.meterHtml;
      return `<span class="good">✓ ${clean}</span> <span class="bad">✗ ${wrongPresses}</span>`;
    },
    // A reminder in the toolbar during a rhythm lesson.
    get rhythmInfo() {
      return `🥁 ${lesson.title}: play ${lesson.note ?? 'G4'} for every note · ${lesson.bpm} BPM · pass at ${lesson.passMark}%`;
    },

    // main.js tells us how each note you played went in wait mode: 'correct' or 'wrong',
    // and whether it finished the step (for a chord, the last of its notes).
    // Loud-and-soft exercises also need the key and how hard you pressed it.
    noteResult(result, stepFinished = true, note = null, velocity = undefined) {
      if (!active) return;
      if (touch) {
        if (result !== 'correct') return;
        touch.noteOn(note, velocity, stepFinished);
        if (touch.finished) finishTouch();
        else onChange();
        return;
      }
      if (result === 'wrong') {
        missed = true;
        wrongPresses++;
        return;
      }
      if (result !== 'correct' || !stepFinished) return;
      times.push((performance.now() - stepStart) / 1000);
      if (!missed && !hinted) clean++;
      index++;
      missed = false;
      hinted = false;
      keyboard.setTargetsVisible(false);
      stepStart = performance.now();
      if (index >= sequence.length) finishDrill();
    },

    // main.js tells us tempo mode's phase whenever the toolbar updates.
    // When a run of a rhythm lesson finishes, show and save the result (once per run).
    // For songs, "bpm" is the speed you played at, and runs over a segment aren't scored.
    tempoUpdate(phase, stats, { bpm = null, segment = false } = {}) {
      if (lesson?.kind !== 'rhythm' && lesson?.kind !== 'song') return;
      // Whole-song lessons only score whole runs; section lessons only score runs of their section.
      if (segment !== Boolean(lesson.bars)) {
        tempoRunning = false;
        return;
      }
      if (phase === 'count-in' || phase === 'playing') {
        if (!tempoRunning) keysShownUsed = keysShown; // a new run starts
        tempoRunning = true;
      } else if (phase === 'idle') {
        tempoRunning = false; // stopped part-way: no result
      } else if (phase === 'done' && tempoRunning) {
        tempoRunning = false;
        if (lesson.kind === 'rhythm') finishRhythm(stats);
        else if (lesson.bars) {
          // Sections: the toolbar already shows how the run went, so just save the best speed quietly.
          const accuracy = Math.round((100 * stats.hit) / Math.max(stats.total, 1));
          if (!keysShownUsed) progress.recordTempo(lesson.id, { bpm, accuracy, passMark: lesson.passMark });
        } else finishSongTempo(stats, bpm);
      }
    },

    // main.js tells us about wait mode whenever the toolbar updates (songs only).
    waitUpdate(finished, stats, { segment = false, laps = 0 } = {}) {
      if (lesson?.kind !== 'song') return;
      lastWait = { correct: stats.correct, wrong: stats.wrong };

      // Section lessons: score each lap of the segment.
      if (lesson.bars) {
        if (!segment) return;
        if (laps < lapMark.laps || stats.correct < lapMark.correct) {
          lapMark = { laps, correct: stats.correct, wrong: stats.wrong }; // wait mode started again
        } else if (laps > lapMark.laps) {
          const lap = { correct: stats.correct - lapMark.correct, wrong: stats.wrong - lapMark.wrong };
          lapMark = { laps, correct: stats.correct, wrong: stats.wrong };
          finishSectionLap(lap);
          keysShownUsed = keysShown; // the next lap starts
        }
        return;
      }

      if (segment) return;
      if (!finished) {
        if (!waitRunning) keysShownUsed = keysShown; // a new run starts
        waitRunning = true;
      } else if (waitRunning) {
        waitRunning = false;
        finishSongWait(stats);
      }
    },

    // The Show keys button in song lessons.
    toggleKeys() {
      if (lesson?.kind !== 'song') return;
      keysShown = !keysShown;
      if (keysShown) keysShownUsed = true;
      else if (!tempoRunning) {
        // Hiding the keys before playing any notes of a new run (or lap) means that run counts.
        const start = lesson.bars ? lapMark : { correct: 0, wrong: 0 };
        if (lastWait.correct === start.correct && lastWait.wrong === start.wrong) keysShownUsed = false;
      }
      keyboard.setTargetsVisible(keysShown);
      onChange();
    },

    get canShowPictures() { return canShowPictures(); },
    get picturesShown() { return picturesShown; },
    togglePictures() {
      picturesShown = !picturesShown;
      drawPictures();
      onChange();
    },

    hint() {
      if (!active || touch) return;
      hinted = true;
      keyboard.setTargetsVisible(true);
      onChange();
    },

    // Try the same lesson again (a drill gets new random notes).
    retry() {
      if (lesson) startLesson(lesson);
    },

    // Leave the lesson (you opened another song, or changed mode).
    stop() {
      if (!active && !lesson) return;
      active = false;
      touch = null;
      drawPictures();
      tempoRunning = false;
      waitRunning = false;
      keysShown = false;
      lesson = null;
      keyboard.setTargetsVisible(true);
    },
  };
}

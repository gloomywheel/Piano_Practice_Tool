// score.js — shows the sheet music with OpenSheetMusicDisplay (OSMD) and moves its cursor.
// OSMD is loaded by a <script> tag in index.html, which creates a global
// variable called "opensheetmusicdisplay". That's why there is no import for it here.

export function createScore(container) {
  const osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(container, {
    backend: 'svg',       // draw the music as SVG (sharp at any size)
    autoResize: false,    // we redraw ourselves when the window size changes (see below)
    drawTitle: true,
    followCursor: true,   // scroll the music so the cursor stays visible
    autoBeam: true,       // join eighth and sixteenth notes with beams, as printed music does
  });

  // A MusicXML file is plain text. An .mxl file is a zip file with the XML inside.
  // OSMD can unzip it, but only if we hand it the raw bytes as a "binary string".
  function readFile(file) {
    if (!file.name.toLowerCase().endsWith('.mxl')) {
      return file.text();
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsBinaryString(file);
    });
  }

  // OSMD gives us note objects; we want MIDI numbers (60 = middle C) like the piano sends.
  function midiNumbersUnderCursor() {
    const midiNumbers = [];
    for (const note of osmd.cursor.NotesUnderCursor()) {
      if (note.isRest()) continue;

      // A tie joins two notes into one longer note. You only press the key once,
      // so skip every tied note except the first one.
      if (note.NoteTie && note.NoteTie.StartNote !== note) continue;

      // OSMD counts half-steps from a different starting point than MIDI does,
      // so we add 12 to line it up (C4 = 60).
      midiNumbers.push(note.halfTone + 12);
    }
    return midiNumbers;
  }

  // ----- Clicking in the music -----
  // To know which note you clicked, we walk the cursor through the whole song once
  // and write down where it was drawn at every stop:
  // [{ time: 0, left: 178, top: 160, width: 30, height: 200 }, ...]
  // (left/top are measured from the top-left corner of the drawn music.)
  // The list is kept until the music is drawn again (a new song, or the window resized).
  let positions = null;

  // Run "action" without the music scrolling to follow the cursor.
  function withoutScrolling(action) {
    osmd.FollowCursor = false;
    try { action(); } finally { osmd.FollowCursor = true; }
  }

  function measurePositions() {
    const list = [];
    const startTime = osmd.cursor.Iterator.currentTimeStamp.RealValue;
    withoutScrolling(() => {
      osmd.cursor.reset();
      while (!osmd.cursor.Iterator.EndReached) {
        const cursorBox = osmd.cursor.cursorElement.getBoundingClientRect();
        const pageBox = osmd.cursor.cursorElement.parentElement.getBoundingClientRect();
        list.push({
          time: osmd.cursor.Iterator.currentTimeStamp.RealValue,
          left: cursorBox.left - pageBox.left,
          top: cursorBox.top - pageBox.top,
          width: cursorBox.width,
          height: cursorBox.height,
        });
        osmd.cursor.next();
      }
    });
    goTo(startTime, false); // put the cursor back where it was
    return list;
  }

  // Move the cursor straight to a time (in whole notes from the start).
  // Stepping OSMD's "iterator" without redrawing each step is much faster than cursor.next().
  function goTo(time, scroll = true) {
    withoutScrolling(() => {
      osmd.cursor.reset();
      const iterator = osmd.cursor.Iterator;
      while (!iterator.EndReached && iterator.currentTimeStamp.RealValue < time - 1e-9) {
        iterator.moveToNext();
      }
    });
    if (scroll) osmd.cursor.update();       // draw it there (and scroll to it)
    else withoutScrolling(() => osmd.cursor.update());
  }

  // ----- Highlighting a segment -----
  // A pale blue box over the chosen bars, one box per line of music.
  let highlighted = null; // { from, to } in whole notes, or null
  let highlightBoxes = [];

  function drawHighlight() {
    for (const box of highlightBoxes) box.remove();
    highlightBoxes = [];
    if (!highlighted || !positions) return;
    const page = osmd.cursor.cursorElement.parentElement;
    if (getComputedStyle(page).position === 'static') page.style.position = 'relative';

    // Group the cursor stops inside the segment by line of music (same "top").
    const lines = new Map();
    positions.forEach((p, i) => {
      if (p.time < highlighted.from - 1e-9 || p.time >= highlighted.to - 1e-9) return;
      // The box reaches to the next stop on the same line, or a little past this one at a line end.
      const next = positions[i + 1];
      const right = next && Math.abs(next.top - p.top) < 1 ? next.left : p.left + p.width + 20;
      const key = Math.round(p.top);
      const line = lines.get(key) ?? { left: p.left, right, top: p.top, height: p.height };
      line.left = Math.min(line.left, p.left);
      line.right = Math.max(line.right, right);
      lines.set(key, line);
    });

    for (const line of lines.values()) {
      const box = document.createElement('div');
      box.className = 'segment-highlight';
      box.style.left = `${line.left - 6}px`;
      box.style.top = `${line.top}px`;
      box.style.width = `${line.right - line.left}px`;
      box.style.height = `${line.height}px`;
      page.appendChild(box);
      highlightBoxes.push(box);
    }
  }

  // ----- The sustain pedal -----
  // A line under the music for as long as the pedal is down, with a gap at every change.
  let pedalSpans = []; // [[press, lift], …] in whole notes
  let pedalLines = [];

  function drawPedal() {
    for (const line of pedalLines) line.remove();
    pedalLines = [];
    if (pedalSpans.length === 0 || !positions) return;
    const page = osmd.cursor.cursorElement.parentElement;
    if (getComputedStyle(page).position === 'static') page.style.position = 'relative';

    for (const [press, lift] of pedalSpans) {
      // The cursor stops while it's down, split up by line of music.
      const lines = new Map();
      positions.forEach((p, i) => {
        if (p.time < press - 1e-3 || p.time >= lift - 1e-3) return;
        const next = positions[i + 1];
        const right = next && Math.abs(next.top - p.top) < 1 ? next.left : p.left + p.width + 20;
        const line = lines.get(Math.round(p.top)) ?? { left: p.left, right, bottom: p.top + p.height };
        line.right = Math.max(line.right, right);
        lines.set(Math.round(p.top), line);
      });
      let first = true;
      for (const line of lines.values()) {
        const element = document.createElement('div');
        // The little upright at the start shows where to press; a carried-on line has none.
        element.className = first ? 'pedal-line press' : 'pedal-line';
        first = false;
        element.style.left = `${line.left + 8}px`;
        element.style.top = `${line.bottom + 22}px`;
        element.style.width = `${Math.max(line.right - line.left - 6, 4)}px`;
        page.appendChild(element);
        pedalLines.push(element);
      }
    }
  }

  // When the window size changes, draw the music again to fit, then re-measure everything.
  // (Waiting until you stop resizing for a moment, so it doesn't redraw dozens of times.)
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!osmd.Sheet) return; // no song loaded yet
      const time = osmd.cursor.Iterator.currentTimeStamp.RealValue;
      osmd.render();
      goTo(time, false);
      positions = measurePositions();
      drawHighlight();
      drawPedal();
    }, 300);
  });

  return {
    // "content" can be a File (from the file picker), a URL like "songs/ode-to-joy.musicxml",
    // or the MusicXML text itself (after an edit).
    async load(content) {
      const data = content instanceof File ? await readFile(content) : content;
      container.querySelector('.placeholder')?.remove();
      positions = null;
      highlighted = null;
      await osmd.load(data);   // read and understand the music
      osmd.render();           // draw it
      osmd.cursor.show();
      osmd.cursor.reset();     // put the cursor on the first note
      positions = measurePositions(); // takes about a second for a long song, so do it while "Loading…" shows
      drawPedal();
    },

    goTo,

    // Which time in the music is at this point on the screen? (clientX/clientY come from a mouse click.)
    // Returns null if the click wasn't on the music.
    timeAt(clientX, clientY) {
      if (!positions) positions = measurePositions();
      if (positions.length === 0) return null;
      const pageBox = osmd.cursor.cursorElement.parentElement.getBoundingClientRect();
      const x = clientX - pageBox.left;
      const y = clientY - pageBox.top;

      // How far is the click from the cursor stop? Being on the right line of music matters most,
      // so vertical distance counts much more than sideways distance.
      function distance(p) {
        const outsideVertically = Math.max(p.top - y, y - (p.top + p.height), 0);
        const sideways = Math.abs(p.left + p.width / 2 - x);
        return outsideVertically * 1000 + sideways;
      }
      let best = positions[0];
      for (const p of positions) {
        if (distance(p) < distance(best)) best = p;
      }
      return best.time;
    },

    // The bar that contains this time: its printed number, and where it starts and ends (in whole notes).
    barAt(time) {
      const bars = osmd.Sheet.SourceMeasures;
      let bar = bars[0];
      for (const b of bars) {
        if (b.AbsoluteTimestamp.RealValue <= time + 1e-9) bar = b;
      }
      const start = bar.AbsoluteTimestamp.RealValue;
      return { number: bar.MeasureNumber, start, end: start + bar.Duration.RealValue };
    },

    // Show a pale box over the music from "from" to "to" (whole notes), or remove it with highlight(null).
    highlight(range) {
      highlighted = range;
      drawHighlight();
    },

    // Draw when to hold the pedal: [[press, lift], …] in whole notes. It's drawn when the song loads.
    setPedal(spans) {
      pedalSpans = spans;
    },

    // When each bar starts, in whole notes from the start: [0, 1, 2, …] in 4/4.
    // (edit.js uses this to line up the notes in the file with the cursor.)
    measureStarts() {
      return osmd.Sheet.SourceMeasures.map((bar) => bar.AbsoluteTimestamp.RealValue);
    },

    // Every beat in the song, for the metronome: [{ time, accent }, …], time in whole notes.
    // "accent" = the first beat of a bar. In 3/4 there are three to a bar, in 6/8 six.
    beats() {
      const list = [];
      osmd.Sheet.SourceMeasures.forEach((bar, i) => {
        const signature = bar.ActiveTimeSignature;
        const beat = 1 / (signature?.Denominator || 4);
        const start = bar.AbsoluteTimestamp.RealValue;
        const length = bar.Duration.RealValue;
        // A short first bar (a pickup) is the END of a bar, so its first beat isn't "one".
        const pickup = i === 0 && signature && length < signature.RealValue - 1e-6;
        const count = Math.round(length / beat);
        for (let b = 0; b < count; b++) list.push({ time: start + b * beat, accent: b === 0 && !pickup });
      });
      return list;
    },

    // A bar found by its printed number: { number, start, end } (in whole notes), or null.
    barByNumber(number) {
      const bar = osmd.Sheet.SourceMeasures.find((b) => b.MeasureNumber === number);
      if (!bar) return null;
      const start = bar.AbsoluteTimestamp.RealValue;
      return { number, start, end: start + bar.Duration.RealValue };
    },

    // The bar number the cursor is in, as printed in the music.
    currentBar() {
      return osmd.cursor.Iterator.CurrentMeasure?.MeasureNumber ?? 1;
    },

    next() {
      osmd.cursor.next();
    },

    previous() {
      osmd.cursor.previous();
    },

    reset() {
      osmd.cursor.reset();
    },

    isAtEnd() {
      return osmd.cursor.Iterator.EndReached;
    },

    // Where the cursor is in the music, counted in whole notes from the start
    // (0 = start, 1 = one whole note later, 0.25 = one quarter note later).
    currentTime() {
      return osmd.cursor.Iterator.currentTimeStamp.RealValue;
    },

    notesUnderCursor: midiNumbersUnderCursor,

    // Walk the cursor through the whole song and list every position:
    // [{ time: 0, notes: [64], bpm: 115 }, { time: 0.25, notes: [64], bpm: 115 }, ...]
    // "bpm" is the tempo written in the music for that bar (it can change partway through a song).
    // Rests are included with an empty notes list, so the cursor still stops on them.
    // Afterwards the cursor goes back to the start.
    buildTimeline() {
      const timeline = [];
      osmd.cursor.reset();
      while (!osmd.cursor.Iterator.EndReached) {
        timeline.push({
          time: osmd.cursor.Iterator.currentTimeStamp.RealValue,
          notes: midiNumbersUnderCursor(),
          bpm: osmd.cursor.Iterator.CurrentMeasure?.TempoInBPM || null,
        });
        osmd.cursor.next();
      }
      osmd.cursor.reset();
      return timeline;
    },
  };
}

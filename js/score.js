// score.js — shows the sheet music with OpenSheetMusicDisplay (OSMD) and moves its cursor.
// OSMD is loaded by a <script> tag in index.html, which creates a global
// variable called "opensheetmusicdisplay". That's why there is no import for it here.

export function createScore(container) {
  const osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(container, {
    backend: 'svg',       // draw the music as SVG (sharp at any size)
    autoResize: true,     // redraw when the window size changes
    drawTitle: true,
    followCursor: true,   // scroll the music so the cursor stays visible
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

  return {
    // "content" can be a File (from the file picker) or a URL like "songs/ode-to-joy.musicxml".
    async load(content) {
      const data = content instanceof File ? await readFile(content) : content;
      container.querySelector('.placeholder')?.remove();
      await osmd.load(data);   // read and understand the music
      osmd.render();           // draw it
      osmd.cursor.show();
      osmd.cursor.reset();     // put the cursor on the first note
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

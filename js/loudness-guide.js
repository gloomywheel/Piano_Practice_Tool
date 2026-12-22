// loudness-guide.js — how hard to press each note of a song, from 1 (barely touching) to 127.
//
// Sheet music only says "p" or "f" now and then. For the songs listed here there's a file with
// a number for every note: [when (whole notes from the start), which key, how hard].
// Obaachan's was worked out from a recording: see songs/source/README.md.

// Song file name -> its loudness file. It goes by name, so your own saved copy of a song works too.
const GUIDES = {
  'obaachan.musicxml': 'songs/obaachan-loudness.json',
};

export function createLoudnessGuide() {
  let numbers = null; // Map: "time and key" -> how hard, or null if this song has no guide

  // Times are compared to the nearest thousandth of a whole note
  // (so that a triplet's 0.33333 and 0.33334 count as the same moment).
  const nameFor = (thousandths, note) => `${thousandths}/${note}`;

  return {
    // Get the guide for a song ready. Songs without one just show no numbers.
    async load(songFileName) {
      numbers = null;
      const file = GUIDES[songFileName];
      if (!file) return;
      try {
        const response = await fetch(file, { cache: 'no-store' });
        if (!response.ok) return;
        const { notes } = await response.json();
        numbers = new Map(notes.map(([time, note, loudness]) => [nameFor(Math.round(time * 1000), note), loudness]));
      } catch {
        // No numbers then; the song still works.
      }
    },

    get available() { return numbers !== null; },

    // How hard to press this key at this moment in the song, or null if we don't know.
    at(time, note) {
      if (!numbers || time === null) return null;
      const thousandths = Math.round(time * 1000);
      for (const t of [thousandths, thousandths - 1, thousandths + 1]) {
        const loudness = numbers.get(nameFor(t, note));
        if (loudness !== undefined) return loudness;
      }
      return null;
    },
  };
}

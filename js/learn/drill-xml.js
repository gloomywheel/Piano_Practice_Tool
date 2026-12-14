// drill-xml.js — makes the music for a note-reading drill: a few random notes (or chords),
// one per bar, written as MusicXML so the app can show it like any other song.
// A chord is written with "+" between its notes, bottom note first: 'C4+E4+G4'.

const STEP_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// "C4" -> { step: 'C', octave: 4, midi: 60 }. Drills use only white keys (no sharps or flats).
export function parseNote(name) {
  const match = /^([A-G])(\d)$/.exec(name);
  if (!match) throw new Error(`Not a note name: ${name}`);
  const step = match[1];
  const octave = Number(match[2]);
  return { step, octave, midi: (octave + 1) * 12 + STEP_SEMITONES[step] };
}

// Pick "count" notes from "notes" at random, never the same note twice in a row
// (two identical notes in a row are too easy). "random" can be swapped for testing.
export function pickNotes(notes, count, random = Math.random) {
  const picked = [];
  while (picked.length < count) {
    const choices = notes.length > 1 ? notes.filter((n) => n !== picked.at(-1)) : notes;
    picked.push(choices[Math.floor(random() * choices.length)]);
  }
  return picked;
}

const CLEF_XML = {
  treble: '<sign>G</sign><line>2</line>',
  bass: '<sign>F</sign><line>4</line>',
};

function escapeXml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Which letters a key signature makes sharp (+1) or flat (-1). 1 sharp = F, 2 sharps = F and C, …
function keyAlter(step, fifths) {
  if (fifths > 0) return 'FCGDAEB'.slice(0, fifths).includes(step) ? 1 : 0;
  if (fifths < 0) return 'BEADGCF'.slice(0, -fifths).includes(step) ? -1 : 0;
  return 0;
}

// The lowest note of a note or chord, e.g. 'C4+E4+G4' -> its C4.
export function lowestNote(entry) {
  return parseNote(entry.split('+')[0]);
}

// One note, or a chord ('C4+E4+G4': the 2nd and 3rd notes get <chord/>, meaning "at the same time").
// "label" (optional) is written under it like a song word, e.g. "C" or "middle C".
// Notes follow the key signature ("fifths"), so an F in the key of G is played as F sharp.
// "hidden": the notes are there to be played but aren't drawn (for "play it from its name" drills).
function noteXml(entry, staff, label = '', fifths = 0, hidden = false) {
  return entry.split('+').map((note, i) => {
    const { step, octave } = parseNote(note);
    const alter = keyAlter(step, fifths);
    // (Hidden notes are drawn see-through: notes with print-object="no" would be skipped by the cursor.)
    return `<note${hidden ? ' color="#FFFFFF00"' : ''}>${i > 0 ? '<chord/>' : ''}` +
      `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${octave}</octave></pitch>` +
      `<duration>4</duration><voice>${staff === 2 ? 5 : 1}</voice><type>whole</type>` +
      (hidden ? '<notehead color="#FFFFFF00">normal</notehead>' : '') + `<staff>${staff}</staff>` +
      (label && i === 0 ? `<lyric><text>${escapeXml(label)}</text></lyric>` : '') + '</note>';
  }).join('');
}

// A chord name written above the staff, like in a songbook: "C", "Am", "G7".
const CHORD_KINDS = { '': 'major', m: 'minor', 7: 'dominant', m7: 'minor-seventh', maj7: 'major-seventh' };
function symbolXml(name) {
  const match = /^([A-G])([#b]?)(m7|maj7|m|7)?$/.exec(name);
  if (!match) throw new Error(`Not a chord name: ${name}`);
  const [, step, accidental, kind = ''] = match;
  const alter = accidental === '#' ? '<root-alter>1</root-alter>' : accidental === 'b' ? '<root-alter>-1</root-alter>' : '';
  return `<harmony><root><root-step>${step}</root-step>${alter}</root><kind text="${kind}">${CHORD_KINDS[kind]}</kind></harmony>`;
}

// An invisible rest fills the other staff (so the only thing to look at is the note).
function restXml(staff) {
  return `<note print-object="no"><rest measure="yes"/><duration>4</duration><voice>${staff === 2 ? 5 : 1}</voice><staff>${staff}</staff></note>`;
}

// Build the MusicXML text.
//   clef: 'treble', 'bass', or 'grand' (both staves: middle C and up on top, lower notes below)
//   sequence: the notes in order, e.g. ['E4', 'B4', 'G4']
//   labels:   (optional) words to write under each note, for the examples on explanation cards
//   fifths:   (optional) key signature: 1 = one sharp, -1 = one flat, and so on.
//             (The notes are still white keys; the key signature makes them sharp or flat.)
//   symbols:  (optional) a chord name for each bar, written above the staff ("C", "Am", "G7")
//   hideNotes: (optional) don't draw the notes, so only the chord names show
export function drillXml({ title, clef, sequence, labels = [], fifths = 0, symbols = null, hideNotes = false }) {
  const grand = clef === 'grand';
  const clefs = grand
    ? `<staves>2</staves><clef number="1">${CLEF_XML.treble}</clef><clef number="2">${CLEF_XML.bass}</clef>`
    : `<clef>${CLEF_XML[clef]}</clef>`;

  const measures = sequence.map((note, i) => {
    let body = '';
    if (i === 0) {
      // The time signature is hidden: drills aren't about rhythm, just "which note is this?"
      body += `<attributes><divisions>1</divisions><key><fifths>${fifths}</fifths></key>` +
        `<time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>${clefs}</attributes>`;
    }
    if (symbols) body += symbolXml(symbols[i]);
    if (grand) {
      const staff = lowestNote(note).midi >= 60 ? 1 : 2;
      body += staff === 1
        ? noteXml(note, 1, labels[i], fifths, hideNotes) + '<backup><duration>4</duration></backup>' + restXml(2)
        : restXml(1) + '<backup><duration>4</duration></backup>' + noteXml(note, 2, labels[i], fifths, hideNotes);
    } else {
      body += noteXml(note, 1, labels[i], fifths, hideNotes);
    }
    if (i === sequence.length - 1) {
      body += '<barline location="right"><bar-style>light-heavy</bar-style></barline>';
    }
    return `<measure number="${i + 1}">${body}</measure>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
<work><work-title>${escapeXml(title)}</work-title></work>
<part-list><score-part id="P1"><part-name print-object="no">Piano</part-name></score-part></part-list>
<part id="P1">
${measures.join('\n')}
</part>
</score-partwise>
`;
}

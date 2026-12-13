// rhythm-xml.js — makes the music for a rhythm exercise: one note, played in different rhythms,
// with the counting ("1 2 3 4", "1 & 2 &") written underneath like song words.
//
// A pattern is written as lengths separated by spaces, with "|" between bars:
//   "q q h | h. q | e e q q q | w"
//   w whole · h half · q quarter · e eighth · s sixteenth · add "." for dotted
//   put "r" in front for a rest: "rq" is a quarter rest

const SIXTEENTHS = { w: 16, h: 8, q: 4, e: 2, s: 1 };
const TYPE_NAMES = { w: 'whole', h: 'half', q: 'quarter', e: 'eighth', s: '16th' };
const SUBDIVISION_NAMES = ['', 'e', '&', 'a']; // how musicians count between beats: 1 e & a 2 e & a…

// "&" and "<" have special meanings in XML, so they must be written as "&amp;" and "&lt;".
const escapeXml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// "h." -> { rest: false, letter: 'h', dotted: true, length: 12 } (length in sixteenths)
function parseToken(token) {
  const match = /^(r?)([whqes])(\.?)$/.exec(token);
  if (!match) throw new Error(`Not a rhythm: "${token}"`);
  const [, rest, letter, dot] = match;
  const length = SIXTEENTHS[letter] * (dot ? 1.5 : 1);
  if (!Number.isInteger(length)) throw new Error(`Too short to dot: "${token}"`);
  return { rest: Boolean(rest), letter, dotted: Boolean(dot), length };
}

// The counting for a note starting at "position" (sixteenths from the start of the bar) and
// lasting "length": every beat it covers. A half note on beat 1 -> "1 2"; an eighth after beat 2 -> "&".
export function countLabel(position, length) {
  const parts = [];
  if (position % 4 !== 0) parts.push(SUBDIVISION_NAMES[position % 4]);
  for (let p = Math.ceil(position / 4) * 4; p < position + length; p += 4) parts.push(String(p / 4 + 1));
  return parts.join(' ');
}

// Turn the pattern into bars of notes, checking that every bar adds up to the time signature.
export function parsePattern(pattern, [beats, beatType]) {
  const barLength = (beats * 16) / beatType;
  return pattern.split('|').map((bar, i) => {
    const notes = bar.trim().split(/\s+/).map(parseToken);
    const total = notes.reduce((sum, n) => sum + n.length, 0);
    if (total !== barLength) {
      throw new Error(`Bar ${i + 1} of "${pattern}" adds up to ${total} sixteenths, not ${barLength}`);
    }
    return notes;
  });
}

// Build the MusicXML text.
//   pattern: see the top of this file
//   time:    [beats, beatType], e.g. [4, 4] or [3, 4]
//   note:    the pitch to play, e.g. 'G4' (white keys only)
//   counts:  write the counting under the notes (true), or leave it off so you count yourself
export function rhythmXml({ title, pattern, time = [4, 4], note = 'G4', counts = true }) {
  const step = note[0];
  const octave = note.slice(1);
  const bars = parsePattern(pattern, time);

  const measures = bars.map((notes, i) => {
    let body = '';
    if (i === 0) {
      body += `<attributes><divisions>4</divisions><key><fifths>0</fifths></key>` +
        `<time><beats>${time[0]}</beats><beat-type>${time[1]}</beat-type></time>` +
        `<clef><sign>G</sign><line>2</line></clef></attributes>`;
    }
    let position = 0;
    notes.forEach((n, j) => {
      // Join two eighths in the same beat with a beam, the way they're normally printed.
      let beam = '';
      const next = notes[j + 1];
      const previous = notes[j - 1];
      if (n.letter === 'e' && !n.rest && !n.dotted) {
        if (position % 4 === 0 && next?.letter === 'e' && !next.rest && !next.dotted) beam = 'begin';
        else if (position % 4 === 2 && previous?.letter === 'e' && !previous.rest && !previous.dotted) beam = 'end';
      }
      const label = counts ? countLabel(position, n.length) : '';
      body += '<note>' +
        (n.rest ? '<rest/>' : `<pitch><step>${step}</step><octave>${octave}</octave></pitch>`) +
        `<duration>${n.length}</duration><voice>1</voice><type>${TYPE_NAMES[n.letter]}</type>` +
        (n.dotted ? '<dot/>' : '') +
        (beam ? `<beam number="1">${beam}</beam>` : '') +
        // Rests can't carry words, so their counting is left off.
        (label && !n.rest ? `<lyric><text>${escapeXml(label)}</text></lyric>` : '') +
        '</note>';
      position += n.length;
    });
    if (i === bars.length - 1) {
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

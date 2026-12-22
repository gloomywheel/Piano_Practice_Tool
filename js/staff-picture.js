// staff-picture.js — little drawings of where a note sits on the staff, one for each white key.
//
// Every picture uses the same scale and the staff lines go right across the key, so side by side
// on the piano they join up into one long staff, with the notes climbing it as the keys go up.
//
// Positions on the staff are counted in steps (line, space, line, …) from the bottom line:
//   0 = bottom line, 1 = the space above it, 2 = second line, … 8 = top line.
// Each white key is one step.

const STEP = 5;      // height of one step in the drawing (so the lines are 10 apart)
const WIDTH = 60;    // width of one picture
const WHITE_KEY_NUMBER = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 }; // C D E F G A B

// The note on the bottom line: E4 in the treble clef, G2 in the bass clef.
const BOTTOM_LINE = { treble: 64, bass: 43 };

const whiteKeyNumber = (note) => Math.floor(note / 12) * 7 + WHITE_KEY_NUMBER[note % 12];

// Which clef a note is drawn in. With both staves, middle C and up is on the treble staff.
const clefFor = (note, clef) => (clef === 'grand' ? (note >= 60 ? 'treble' : 'bass') : clef);

// e.g. staffPosition(64, 'treble') = 0 (E4 is on the bottom line), staffPosition(60, 'treble') = -2
export function staffPosition(note, clef) {
  return whiteKeyNumber(note) - whiteKeyNumber(BOTTOM_LINE[clefFor(note, clef)]);
}

// Pictures for these white keys: [[note, '<svg …>'], …]
export function staffPictures(notes, clef) {
  const positions = notes.map((note) => staffPosition(note, clef));
  const highest = Math.max(9, ...positions.map((p) => p + 1)); // room for the notes and the whole staff
  const lowest = Math.min(-1, ...positions.map((p) => p - 1));
  const height = (highest - lowest) * STEP;
  const y = (position) => (highest - position) * STEP;
  const line = (position, x1, x2) =>
    `<line x1="${x1}" x2="${x2}" y1="${y(position)}" y2="${y(position)}" vector-effect="non-scaling-stroke"/>`;

  return notes.map((note, i) => {
    const position = positions[i];
    let lines = '';
    for (let p = 0; p <= 8; p += 2) lines += line(p, 0, WIDTH); // the five lines of the staff

    // Ledger lines: the short extra lines for notes below or above the staff (middle C has one).
    let ledgers = '';
    for (let p = -2; p >= position; p -= 2) ledgers += line(p, WIDTH / 2 - 13, WIDTH / 2 + 13);
    for (let p = 10; p <= position; p += 2) ledgers += line(p, WIDTH / 2 - 13, WIDTH / 2 + 13);

    // Two parts: the staff is stretched to the key's full width; the note keeps its shape.
    const box = `viewBox="0 0 ${WIDTH} ${height}"`;
    return [note, `<div class="staff-picture">
      <svg ${box} preserveAspectRatio="none"><g class="staff-lines">${lines}</g></svg>
      <svg ${box}><g class="staff-lines">${ledgers}</g>
        <ellipse cx="${WIDTH / 2}" cy="${y(position)}" rx="7" ry="4.8" transform="rotate(-18 ${WIDTH / 2} ${y(position)})"/></svg>
    </div>`];
  });
}

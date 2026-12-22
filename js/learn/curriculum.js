// curriculum.js — all the lessons in the Learn menu, written down topic by topic.
// The order you take them in is a different one, with the topics mixed: see stages.js.
// A new lesson has to be added to a stage there too.
//
// Every lesson has:
//   id:    a fixed name, used to remember your progress (don't change it once you've used it)
//   kind:  'card' (an explanation), 'drill' (name-the-note practice) or 'rhythm' (play in time)
//   title: shown in the menu
//   tip:   one line under the title in the menu
//
// Cards also have:
//   body:    paragraphs of text (simple HTML: <b> for bold)
//   example: music drawn under the text, either
//              { clef, notes, labels }  (whole notes with words under them), or
//              { rhythm, time }          (a rhythm, see rhythm-xml.js, with the counting under it)
//   after:   (optional) paragraphs under the example
//
// Drills also have:
//   clef:     'treble', 'bass' or 'grand' (both staves)
//   notes:    the notes the drill can pick from
//   count:    how many notes in one go
//   passMark: % of notes you need right first time (without a hint) to tick the lesson
//
// Song lessons also have:
//   file:     the song (made from songs/source/learn/*.notes with tools/notes_to_musicxml.py)
//   passMark: % of notes right in a wait-mode play-through (keys hidden) to tick the lesson,
//             and % on time for a tempo-mode run to count as your best speed
//   bars:     (optional) [first, last]: just these bars, looped as a segment
//   mode:     (optional) 'tempo' to open it in tempo mode, where a run with passMark % on time ticks it
//   bpm:      (optional) the speed to start at
//
// Rhythm lessons also have:
//   pattern:  the rhythm (see rhythm-xml.js), e.g. "q q h | w"
//   time:     time signature, [4, 4] if left out
//   bpm:      the speed (beats per minute) the lesson starts at
//   counts:   write the counting under the notes
//   note:     the key to play for every note
//   passMark: % of notes on time to tick the lesson
//
// Touch lessons (loud and soft, see touch.js) also have:
//   right, left: the tune for each hand, one note per beat ("-" = rest)
//   aim:         one hand: how hard to press, 1 to 127 (one number, or a list with one per beat)
//   louder:      two hands: which hand is the loud one ('right', 'left', or a list with one per bar)
//   passMark:    % of beats at the right loudness to tick the lesson

import { STAGES } from './stages.js';

const DRILL = { kind: 'drill', count: 12, passMark: 90 };
const SONG = { kind: 'song', passMark: 90 };
const RHYTHM = { kind: 'rhythm', time: [4, 4], bpm: 60, counts: true, note: 'G4', passMark: 80 };

const TOUCH = { kind: 'touch', passMark: 80 };

const TOPICS = [
  {
    id: 'treble',
    title: 'Treble clef refresher',
    lessons: [
      {
        kind: 'card', id: 'card-staff',
        title: 'How the staff works',
        tip: 'Five lines, four spaces, and notes that climb like the keys do.',
        body: [
          'Music is written on a <b>staff</b>: five lines with four spaces between them. ' +
            'The higher a note sits on the staff, the higher it is on the piano (further to the right).',
          'Notes take turns: <b>line, space, line, space</b>. Each step up the staff is the next <b>white key</b> up. ' +
            'The letters go A B C D E F G, then start again at A.',
          'The swirly sign at the start is the <b>treble clef</b> (also called the G clef). ' +
            'It\'s used for higher notes, usually played by your <b>right hand</b>.',
        ],
        example: {
          clef: 'treble',
          notes: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'],
          labels: ['middle C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'],
        },
        after: ['Middle C needs a little line of its own below the staff. You\'ll practise these first five (C to G) in the next lesson.'],
      },
      {
        ...DRILL, id: 'treble-c-position', clef: 'treble',
        title: 'Middle C to G',
        tip: 'Middle C sits on its own little line just below the staff. Each step up is the next line or space.',
        notes: ['C4', 'D4', 'E4', 'F4', 'G4'],
      },
      {
        ...SONG, id: 'song-ode-rh', file: 'songs/learn/ode-rh.musicxml',
        title: 'Song: Ode to Joy (right hand)',
        tip: 'Beethoven. Almost all in the five notes you just learned, plus one low G.',
      },
      {
        ...SONG, id: 'song-twinkle-rh', file: 'songs/learn/twinkle-rh.musicxml',
        title: 'Song: Twinkle Twinkle Little Star',
        tip: 'Middle C up to A. Watch for the jump from C to G.',
      },
      {
        ...DRILL, id: 'treble-lines', clef: 'treble',
        title: 'The five lines: E G B D F',
        tip: 'Bottom to top: Every Good Boy Does Fine.',
        notes: ['E4', 'G4', 'B4', 'D5', 'F5'],
      },
      {
        ...DRILL, id: 'treble-spaces', clef: 'treble',
        title: 'The four spaces: F A C E',
        tip: 'Bottom to top, the spaces spell FACE.',
        notes: ['F4', 'A4', 'C5', 'E5'],
      },
      {
        ...SONG, id: 'song-swan-lake-rh', file: 'songs/learn/swan-lake-rh.musicxml',
        title: 'Song: Swan Lake (Tchaikovsky)',
        tip: 'The ballet\'s famous sad theme, all on the lines and spaces you just learned.',
      },
      {
        kind: 'card',
        id: 'card-chords',
        title: 'Chords: three notes at once',
        tip: 'C, F and G: the three most useful chords.',
        body: [
          'A <b>chord</b> is several notes played at the same time. The most common kind, a <b>triad</b>, has three: start on a note (the <b>root</b>), skip a white key, play the next one, skip one, play the next. Starting on C that gives <b>C E G</b>: the C chord.',
          'On the staff a triad looks like a little <b>snowman</b>: three lines in a row, or three spaces in a row. The chord is named after its bottom note, the root.',
          'Play all three notes together. In the app, a chord waits until you\'ve pressed every one of its notes.',
        ],
        example: { 'clef': 'treble', 'notes': ['C4+E4+G4', 'F4+A4+C5', 'G4+B4+D5'], 'labels': ['C (C E G)', 'F (F A C)', 'G (G B D)'] },
        after: [
          'C, F and G are the three main chords in the key of C. With just these three you can play the 12-bar blues, and simple versions of hundreds of songs.',
        ],
      },
      {
        ...DRILL,
        id: 'chords-cfg',
        title: 'Chords: C, F and G',
        tip: 'Read each snowman and play all three notes.',
        clef: 'treble',
        chords: { 'C4+E4+G4': 'C', 'F4+A4+C5': 'F', 'G4+B4+D5': 'G' },
        count: 8,
      },
      {
        ...SONG,
        id: 'song-blues-chords-rh',
        file: 'songs/learn/blues-chords-rh.musicxml',
        title: 'Song: 12-bar blues in C (chords)',
        tip: 'C, F and G in the order the blues uses them: 12 bars, then round again.',
      },
      {
        kind: 'card', id: 'card-treble-landmarks',
        title: 'Landmark notes',
        tip: "Don't count from the bottom every time: jump to a landmark and step from there.",
        body: [
          'Good readers don\'t count up every line. They know a few <b>landmark notes</b> by heart, ' +
            'and work out the rest by stepping up or down from the nearest one.',
          'Treble landmarks: <b>middle C</b> (one line below the staff), <b>G</b> (the 2nd line, where the clef curls round), ' +
            '<b>C</b> (the 3rd space) and <b>high C</b> (two lines above the staff).',
        ],
        example: {
          clef: 'treble',
          notes: ['C4', 'G4', 'C5', 'C6'],
          labels: ['middle C', 'G', 'C', 'high C'],
        },
        after: ['Example: a note one step above the 3rd space is on the 4th line, so it\'s one letter after C: <b>D</b>.'],
      },
      {
        ...DRILL, id: 'treble-staff', clef: 'treble',
        title: 'The whole treble staff',
        tip: 'Find a landmark first (G on the second line, where the clef curls), then count from it.',
        notes: ['D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'],
      },
      {
        ...SONG, id: 'song-scarborough-rh', file: 'songs/learn/scarborough-rh.musicxml',
        title: 'Song: Scarborough Fair',
        tip: 'An old English folk song: haunting, in 3/4. From C below the staff up to D on top.',
      },
      {
        kind: 'card',
        id: 'card-major-minor',
        title: 'Major and minor chords',
        tip: 'Happy and sad: one note makes the difference.',
        body: [
          'Chords come in two main flavours. <b>Major</b> chords (C, F, G) sound bright. <b>Minor</b> chords sound darker and sadder, like Swan Lake or Scarborough Fair.',
          'The difference is the <b>middle note</b>: in a minor chord it is one key lower. C major is C E G; C minor is C E♭ G.',
          'Using only white keys, the snowmen starting on D, E and A come out minor: <b>Dm</b> (D F A), <b>Em</b> (E G B) and <b>Am</b> (A C E). The small "m" means minor.',
        ],
        example: { 'clef': 'treble', 'notes': ['C4+E4+G4', 'D4+F4+A4', 'E4+G4+B4', 'F4+A4+C5', 'G4+B4+D5', 'A4+C5+E5'], 'labels': ['C', 'Dm', 'Em', 'F', 'G', 'Am'] },
        after: [
          'C, G, Am and F, in that order, are the "four chords of pop": the pattern behind songs like Let It Be, With or Without You and Someone Like You (in other keys).',
        ],
      },
      {
        ...DRILL,
        id: 'chords-white',
        title: 'Chords: all six white-key chords',
        tip: 'C, Dm, Em, F, G and Am: the same snowman every time.',
        clef: 'treble',
        chords: { 'C4+E4+G4': 'C', 'D4+F4+A4': 'Dm', 'E4+G4+B4': 'Em', 'F4+A4+C5': 'F', 'G4+B4+D5': 'G', 'A4+C5+E5': 'Am' },
        count: 10,
      },
      {
        ...SONG,
        id: 'song-four-chords-rh',
        file: 'songs/learn/four-chords-rh.musicxml',
        title: 'Song: The four chords of pop',
        tip: 'C, G, Am, F: the chord pattern behind countless pop songs.',
      },
      {
        kind: 'card', id: 'card-ledger',
        title: 'Ledger lines: notes above the staff',
        tip: 'Extra short lines for notes that go off the top (or bottom) of the staff.',
        body: [
          'When notes go higher than the staff, short extra lines are drawn just for them. ' +
            'These are <b>ledger lines</b>. Count them exactly like staff lines: line, space, line, space.',
          'Above the treble staff: <b>G</b> sits on top of the staff, <b>A</b> is on the first ledger line, ' +
            '<b>B</b> sits above it, and <b>high C</b> is on the second ledger line.',
        ],
        example: {
          clef: 'treble',
          notes: ['F5', 'G5', 'A5', 'B5', 'C6', 'D6', 'E6'],
          labels: ['F', 'G', 'A', 'B', 'high C', 'D', 'E'],
        },
        after: ['Tip: count the ledger lines. One line = A, two lines = C, three lines = E.'],
      },
      {
        ...DRILL, id: 'treble-high', clef: 'treble',
        title: 'High notes above the staff',
        tip: 'G sits just above the top line. Then A on the first ledger line, B above it, C on the second ledger line.',
        notes: ['F5', 'G5', 'A5', 'B5', 'C6'],
      },
      {
        ...SONG, id: 'song-morning-mood-rh', file: 'songs/learn/morning-mood-rh.musicxml',
        title: 'Song: Morning Mood (Grieg)',
        tip: 'A sunrise tune that sits on the top half of the staff, up to A above it.',
      },
      {
        ...DRILL, id: 'treble-higher', clef: 'treble',
        title: 'Higher still: up to E6',
        tip: 'High C is two ledger lines up. Count lines and spaces from there: D above it, E on the third line.',
        notes: ['A5', 'B5', 'C6', 'D6', 'E6'],
      },
      {
        ...SONG, id: 'song-korobeiniki-rh', file: 'songs/learn/korobeiniki-rh.musicxml',
        title: 'Song: Korobeiniki, the Tetris theme (right hand)',
        tip: 'A Russian folk song, famous from Tetris. Climbs up to high A.',
      },
      {
        ...SONG, id: 'song-nachtmusik-rh', file: 'songs/learn/nachtmusik-rh.musicxml',
        title: 'Song: Eine kleine Nachtmusik (Mozart)',
        tip: 'Jumps up to D two ledger lines above the staff. Key of G: the F is F sharp.',
      },
      {
        ...DRILL, id: 'treble-mixed', clef: 'treble',
        title: 'Treble review: middle C to high C',
        tip: 'Landmarks: middle C (one line below), G (second line), C (third space), high C (two lines above).',
        notes: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'],
      },
      {
        kind: 'card', id: 'card-key-signatures',
        title: 'Sharps, flats and key signatures',
        tip: 'The sharps or flats after the clef apply to the whole piece.',
        body: [
          'A <b>sharp</b> (♯) means: play the very next key up, usually the black key just to the right. ' +
            'A <b>flat</b> (♭) means the next key down. A <b>natural</b> (♮) cancels them.',
          'A sharp or flat written next to a note lasts until the end of that bar.',
          'A <b>key signature</b> is a group of sharps or flats right after the clef, at the start of every line. ' +
            'They apply to <b>every</b> note with that letter, in every octave, all the way through, ' +
            'so you have to remember them. Below is the key of <b>G</b>: one sharp, on the F line, so every F is F♯.',
        ],
        example: {
          clef: 'treble', fifths: 1,
          notes: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'],
          labels: ['G', 'A', 'B', 'C', 'D', 'E', 'F♯', 'G'],
        },
        after: ['Obaachan has five flats (B, E, A, D and G), which is why so many of its notes are black keys.'],
      },
      {
        ...SONG, id: 'song-minuet-rh', file: 'songs/learn/minuet-rh.musicxml',
        title: 'Song: Minuet in G (right hand)',
        tip: 'In 3/4 time and the key of G: remember every F is F sharp.',
      },
      {
        kind: 'card',
        id: 'card-chord-names',
        title: 'Chord names in songbooks',
        tip: 'Letters above the staff tell you which chord to play.',
        body: [
          'Many songbooks and "lead sheets" only write the tune, with <b>chord names</b> above it: C, Am, F, G7. You read the name and play the chord yourself, usually with the left hand.',
          'Reading a name: the letter is the <b>root</b>, the bottom note of the snowman. A letter on its own means major (<b>G</b> = G B D). A small <b>m</b> means minor (<b>Am</b> = A C E). A <b>7</b> adds a fourth note (you met G7 in the left-hand chord shapes).',
          'In the next drill the notes are hidden: you only see the names. Build each chord from its root, with the root in the octave that starts at <b>middle C</b> (C4 up to B4).',
        ],
        example: { 'clef': 'treble', 'notes': ['C4+E4+G4', 'D4+F4+A4', 'A4+C5+E5', 'G4+B4+D5'], 'symbols': ['C', 'Dm', 'Am', 'G'], 'labels': ['C E G', 'D F A', 'A C E', 'G B D'] },
      },
      {
        ...DRILL,
        id: 'chord-names',
        title: 'Chords from their names',
        tip: 'Only the names show. Work out the notes and play them.',
        clef: 'treble',
        fromNames: true,
        chords: { 'C4+E4+G4': 'C', 'D4+F4+A4': 'Dm', 'E4+G4+B4': 'Em', 'F4+A4+C5': 'F', 'G4+B4+D5': 'G', 'A4+C5+E5': 'Am' },
        count: 10,
      },
    ],
  },
  {
    id: 'bass',
    title: 'Bass clef from scratch',
    lessons: [
      {
        kind: 'card', id: 'card-bass-clef',
        title: 'Meet the bass clef',
        tip: 'The F clef: its two dots hug the F line.',
        body: [
          'The <b>bass clef</b> (also called the F clef) is for lower notes, usually played by your <b>left hand</b>. ' +
            'Its two dots sit either side of the 4th line from the bottom. That line is <b>F</b>, the F just below middle C.',
          '<b>Middle C</b> is the same key on the piano, but in the bass clef it\'s drawn on its own little line just ' +
            '<b>above</b> the staff.',
          '<b>Careful:</b> the lines and spaces mean different notes from the treble clef. ' +
            'A note on the bottom line is E in the treble clef, but <b>G</b> in the bass clef. Always check the clef first!',
        ],
        example: {
          clef: 'bass',
          notes: ['C4', 'B3', 'A3', 'G3', 'F3'],
          labels: ['middle C', 'B', 'A', 'G', 'F'],
        },
        after: ['These five notes, from middle C stepping down to F, are your first bass clef lesson.'],
      },
      {
        ...DRILL, id: 'bass-middle-c-down', clef: 'bass',
        title: 'Middle C down to F',
        tip: 'In the bass clef, middle C is on its own little line just ABOVE the staff. Go down a step at a time.',
        notes: ['F3', 'G3', 'A3', 'B3', 'C4'],
      },
      {
        ...DRILL, id: 'bass-c-position', clef: 'bass',
        title: 'Left-hand C position: C to G',
        tip: 'Bass C is in the second space from the bottom. Your left-hand thumb plays G, the top note here.',
        notes: ['C3', 'D3', 'E3', 'F3', 'G3'],
      },
      {
        ...SONG, id: 'song-au-clair-lh', file: 'songs/learn/au-clair-lh.musicxml',
        title: 'Song: Au Clair de la Lune (left hand)',
        tip: 'A French folk song in the bass clef: F, G and A, then down to C in the middle part.',
      },
      {
        ...SONG, id: 'song-ode-lh', file: 'songs/learn/ode-lh.musicxml',
        title: 'Song: Ode to Joy in the bass (left hand)',
        tip: 'The tune you know, an octave lower, read in the bass clef.',
      },
      {
        ...DRILL, id: 'bass-landmarks', clef: 'bass',
        title: 'Landmarks: F, C and middle C',
        tip: 'The two dots of the bass clef sit either side of the F line (4th line). C is in the 2nd space.',
        notes: ['F3', 'C3', 'C4', 'G2'],
      },
      {
        ...SONG, id: 'song-frere-jacques-lh', file: 'songs/learn/frere-jacques-lh.musicxml',
        title: 'Song: Frère Jacques (left hand)',
        tip: 'C position plus the low G landmark at the end of each line.',
      },
      {
        ...DRILL, id: 'bass-lines', clef: 'bass',
        title: 'The five lines: G B D F A',
        tip: 'Bottom to top: Good Boys Do Fine Always.',
        notes: ['G2', 'B2', 'D3', 'F3', 'A3'],
      },
      {
        ...DRILL, id: 'bass-spaces', clef: 'bass',
        title: 'The four spaces: A C E G',
        tip: 'Bottom to top: All Cows Eat Grass.',
        notes: ['A2', 'C3', 'E3', 'G3'],
      },
      {
        ...SONG, id: 'song-saints-lh', file: 'songs/learn/saints-lh.musicxml',
        title: 'Song: When the Saints Go Marching In (left hand)',
        tip: 'Lines and spaces in the bass clef, with long notes to read ahead on.',
      },
      {
        ...DRILL, id: 'bass-staff', clef: 'bass',
        title: 'The whole bass staff',
        tip: 'Find F (the line between the dots) or C (2nd space), then count steps from it.',
        notes: ['F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3'],
      },
      {
        ...SONG, id: 'song-mountain-king-lh', file: 'songs/learn/mountain-king-lh.musicxml',
        title: 'Song: In the Hall of the Mountain King (left hand)',
        tip: 'Grieg: creepy and sneaky, all low notes. Watch the D sharp, B flat and D natural in bar 2.',
      },
      {
        kind: 'card',
        id: 'card-bass-chords',
        title: 'Chords in the bass clef',
        tip: 'Left-hand chords: the same snowmen, lower down.',
        body: [
          'Most of the time the <b>left hand plays the chords</b> while the right hand plays the tune, so you read chords in the bass clef too.',
          'The snowman shape is the same: three lines in a row or three spaces in a row, named after the bottom note. The bottom line of the bass clef is G, so the snowman on the bottom three lines is G B D: a <b>G</b> chord.',
        ],
        example: { 'clef': 'bass', 'notes': ['C3+E3+G3', 'F2+A2+C3', 'G2+B2+D3', 'A2+C3+E3'], 'labels': ['C', 'F', 'G', 'Am'] },
      },
      {
        ...DRILL,
        id: 'bass-chords',
        title: 'Bass clef chords',
        tip: 'C, Dm, Em, F, G and Am, read in the bass clef.',
        clef: 'bass',
        chords: { 'C3+E3+G3': 'C', 'D3+F3+A3': 'Dm', 'E3+G3+B3': 'Em', 'F2+A2+C3': 'F', 'G2+B2+D3': 'G', 'A2+C3+E3': 'Am' },
        count: 10,
      },
      {
        ...SONG,
        id: 'song-canon-chords-lh',
        file: 'songs/learn/canon-chords-lh.musicxml',
        title: 'Song: Pachelbel\'s Canon, the chords (left hand)',
        tip: 'C G Am Em F C F G: one of the most famous chord patterns ever. Down to low E.',
      },
      {
        ...DRILL, id: 'bass-low', clef: 'bass',
        title: 'Low notes below the staff',
        tip: 'F sits just under the bottom line, E on the first ledger line below, D under it, C on the second.',
        notes: ['C2', 'D2', 'E2', 'F2', 'G2'],
      },
      {
        ...SONG, id: 'song-canon-bass', file: 'songs/learn/canon-bass.musicxml',
        title: "Song: Pachelbel's Canon, the bass line (left hand)",
        tip: 'Eight notes that repeat, going down to low C. The base of the most famous wedding piece.',
      },
      {
        kind: 'card', id: 'card-grand-staff',
        title: 'The grand staff',
        tip: 'Treble on top, bass below, middle C in between.',
        body: [
          'Piano music joins a treble staff and a bass staff with a curly brace: the <b>grand staff</b>. ' +
            'Your right hand usually reads the top staff and your left hand the bottom one.',
          '<b>Middle C</b> is right between them: one ledger line below the treble staff, or one above the bass staff. ' +
            'It\'s the same key either way.',
        ],
        example: {
          clef: 'grand',
          notes: ['C3', 'G3', 'C4', 'G4', 'C5'],
          labels: ['C', 'G', 'middle C', 'G', 'C'],
        },
        after: ['Notice how the two staves mirror each other around middle C: the G and C above it are as far away as the G and C below it.'],
      },
      {
        ...DRILL, id: 'grand-mixed', clef: 'grand',
        title: 'Both staves together',
        tip: 'Look at which staff the note is on first, then find it. Middle C is the bridge between them.',
        notes: ['C2', 'E2', 'G2', 'B2', 'D3', 'F3', 'A3', 'C4', 'E4', 'G4', 'B4', 'D5', 'F5', 'A5', 'C6'],
      },
      {
        kind: 'card',
        id: 'card-inversions',
        title: 'Inversions: the same chord, rearranged',
        tip: 'Move the bottom note to the top: still the same chord.',
        body: [
          'A chord\'s notes can go in any order and it is still the same chord. Take C (C E G) and move the C up to the top: <b>E G C</b>. Move the E up as well: <b>G C E</b>. These are the <b>inversions</b> of C.',
          'Inversions don\'t look like snowmen: two of the notes are further apart than the others. The trick: of the two notes that are <b>further apart</b>, the upper one is the root.',
          'Why bother? Changing chords, your hand can stay in one place and move a finger or two instead of jumping. In chord names a slash shows the bottom note: <b>C/E</b> means "a C chord with E at the bottom".',
        ],
        example: { 'clef': 'treble', 'notes': ['C4+E4+G4', 'E4+G4+C5', 'G4+C5+E5'], 'labels': ['C', 'C/E', 'C/G'] },
      },
      {
        ...DRILL,
        id: 'inversions',
        title: 'Inversions of C, F and G',
        tip: 'Find the root: the upper note of the wider gap.',
        clef: 'treble',
        chords: { 'C4+E4+G4': 'C', 'E4+G4+C5': 'C/E', 'G4+C5+E5': 'C/G', 'F4+A4+C5': 'F', 'A4+C5+F5': 'F/A', 'C4+F4+A4': 'F/C', 'G4+B4+D5': 'G', 'B3+D4+G4': 'G/B', 'D4+G4+B4': 'G/D' },
        count: 10,
      },
      {
        kind: 'card',
        id: 'card-c-position-chords',
        title: 'Three left-hand chords for hundreds of songs',
        tip: 'C, F and G7, with hardly any movement.',
        body: [
          'Lots of simple songs need only three chords: <b>C</b>, <b>F</b> and <b>G7</b>.',
          '<b>G7</b> is a G chord (G B D) with one more note, F, on top: a <b>seventh chord</b>. The extra note makes it pull back towards C.',
          'As plain snowmen your hand would jump between them. Using inversions they sit right next to each other: <b>C</b> = C E G; <b>F</b> = C F A (keep the C, move the other two up); <b>G7</b> = B F G (G7 without its D, to make it easy).',
          'Next: a drill on these three shapes, then your first pieces with both hands: the tune in the right hand, these chords in the left.',
        ],
        example: { 'clef': 'bass', 'notes': ['C3+E3+G3', 'C3+F3+A3', 'B2+F3+G3', 'C3+E3+G3'], 'labels': ['C', 'F', 'G7', 'C'] },
      },
      {
        ...DRILL,
        id: 'c-position-chords',
        title: 'Left hand: C, F and G7',
        tip: 'The three shapes from the card, in the bass clef.',
        clef: 'bass',
        chords: { 'C3+E3+G3': 'C', 'C3+F3+A3': 'F (F/C)', 'B2+F3+G3': 'G7 (G7/B)' },
        count: 8,
      },
      {
        ...SONG,
        id: 'song-ode-chords',
        file: 'songs/learn/ode-chords.musicxml',
        title: 'Song: Ode to Joy with chords (both hands)',
        tip: 'The tune you know, now with C and G7 chords underneath. Keep them soft.',
      },
      {
        ...SONG,
        id: 'song-saints-chords',
        file: 'songs/learn/saints-chords.musicxml',
        title: 'Song: When the Saints with chords (both hands)',
        tip: 'Tune in the right hand; C, F and G7 in the left. The chords change on the long notes.',
      },
    ],
  },
];

TOPICS.push({
  id: 'rhythm',
  title: 'Rhythm: counting and playing in time',
  lessons: [
    {
      kind: 'card', id: 'card-note-lengths',
      title: 'Note lengths and counting',
      tip: 'Quarter = 1 beat, half = 2, whole = 4. Count steadily, like a clock.',
      body: [
        '<b>Rhythm</b> is how long each note lasts. The <b>4/4</b> at the start (the time signature) means every bar has ' +
          '<b>4 beats</b>. Count <b>1 2 3 4</b> steadily, like a clock ticking, and start again at 1 in each bar.',
        'A <b>quarter note</b> (filled in, with a stem) lasts 1 beat. A <b>half note</b> (hollow, with a stem) lasts 2. ' +
          'A <b>whole note</b> (hollow, no stem) lasts all 4. Keep the key held down for the whole length.',
      ],
      example: { rhythm: 'w | h h | q q q q', time: [4, 4] },
      after: [
        'In rhythm lessons you play the same key (<b>G above middle C</b>) for every note, so you can think only about timing. ' +
          'Press Start, listen to the 4-beat count-in, and count out loud with the numbers under the notes.',
      ],
    },
    {
      ...RHYTHM, id: 'rhythm-quarters-halves',
      title: 'Quarter, half and whole notes',
      tip: 'Play on the first number of each note, hold through the rest.',
      pattern: 'q q q q | h h | q q h | h q q | w',
    },
    {
      ...SONG, id: 'song-jingle-bells-rh', file: 'songs/learn/jingle-bells-rh.musicxml', mode: 'tempo', passMark: 80, bpm: 70,
      title: 'Song in time: Jingle Bells',
      tip: 'Quarter, half and whole notes, played in time. Count "1 2 3 4" along with the clicks.',
    },
    {
      kind: 'card', id: 'card-rests',
      title: 'Rests: counted silence',
      tip: "A rest means don't play, but keep counting.",
      body: [
        'A <b>rest</b> means: don\'t play, but <b>keep counting</b>. Each note length has a matching rest.',
        'A <b>quarter rest</b> is a squiggle (1 beat). A <b>half rest</b> is a small block sitting on the middle line (2 beats). ' +
          'A <b>whole rest</b> is a block hanging under the 4th line (a whole bar of silence).',
      ],
      example: { rhythm: 'q rq q rq | h rh | rw', time: [4, 4] },
      after: ['The counting isn\'t written under rests, but you still count them in your head: "1 (2) 3 (4)".'],
    },
    {
      ...RHYTHM, id: 'rhythm-rests',
      title: 'Rests',
      tip: 'Count through the gaps; come back in exactly on time.',
      pattern: 'q rq q q | h rh | rq q rq q | q q h | rh h | w',
    },
    {
      ...SONG, id: 'song-old-macdonald-rh', file: 'songs/learn/old-macdonald-rh.musicxml', mode: 'tempo', passMark: 80, bpm: 70,
      title: 'Song in time: Old MacDonald',
      tip: 'Rests at the end of the lines: keep counting through them.',
    },
    {
      kind: 'card', id: 'card-dots-eighths',
      title: 'Dotted notes and eighth notes',
      tip: 'A dot adds half again. Two eighths share one beat: "1 &".',
      body: [
        'A <b>dot</b> after a note makes it half as long again. A <b>dotted half</b> lasts 3 beats (2 + 1). ' +
          'A <b>dotted quarter</b> lasts 1½ beats.',
        'An <b>eighth note</b> lasts half a beat. Two eighths fill one beat and are joined by a <b>beam</b>. ' +
          'Count them <b>"1 & 2 &"</b>: the number lands on the beat, "&" lands halfway to the next one.',
      ],
      example: { rhythm: 'h. q | e e e e q q | q. e h', time: [4, 4] },
      after: ['The dotted quarter + eighth pair ("1 2 &") feels like a skip: long, short. It\'s everywhere in real music.'],
    },
    {
      ...RHYTHM, id: 'rhythm-dotted-half',
      title: 'Dotted half notes',
      tip: 'Hold for 3: "1 2 3".',
      pattern: 'h. q | q h. | h. q | w',
    },
    {
      ...RHYTHM, id: 'rhythm-eighths',
      title: 'Eighth notes',
      tip: 'Two notes per beat: "1 & 2 &". Keep the beat steady, the eighths go twice as fast.',
      pattern: 'q q e e q | e e e e h | q e e q q | e e q h | w',
    },
    {
      ...SONG, id: 'song-hot-cross-buns-rh', file: 'songs/learn/hot-cross-buns-rh.musicxml', mode: 'tempo', passMark: 80, bpm: 70,
      title: 'Song in time: Hot Cross Buns',
      tip: 'Quarters, halves, and a bar of eighths: "1 & 2 & 3 & 4 &".',
    },
    {
      ...RHYTHM, id: 'rhythm-dotted-quarter',
      title: 'Dotted quarter and eighth',
      tip: 'Long-short: play on "1", hold through "2", then quickly on "&".',
      pattern: 'q. e h | q. e q q | h q. e | w',
    },
    {
      ...SONG, id: 'song-auld-lang-syne-rh', file: 'songs/learn/auld-lang-syne-rh.musicxml', mode: 'tempo', passMark: 80, bpm: 66,
      title: 'Song in time: Auld Lang Syne',
      tip: 'Dotted quarter + eighth, again and again: "long, short".',
    },
    {
      kind: 'card', id: 'card-three-four',
      title: '3/4: waltz time',
      tip: 'Three beats in a bar: "1 2 3, 1 2 3".',
      body: [
        'The <b>top number</b> of the time signature says how many beats are in each bar. ' +
          '<b>3/4</b> means 3 beats: count <b>1 2 3, 1 2 3</b>, with a little lean on the 1.',
        'Dances like the <b>minuet</b> and the <b>waltz</b> are in 3/4. A dotted half note fills a whole bar of 3/4.',
      ],
      example: { rhythm: 'h q | q q q | h.', time: [3, 4] },
    },
    {
      ...RHYTHM, id: 'rhythm-three-four',
      title: 'Waltz time: 3/4',
      tip: 'Count "1 2 3" and lean on the 1.',
      time: [3, 4], bpm: 70,
      pattern: 'h q | q q q | h. | q h | e e q q | h.',
    },
    {
      ...SONG, id: 'song-amazing-grace-rh', file: 'songs/learn/amazing-grace-rh.musicxml', mode: 'tempo', passMark: 80, bpm: 72,
      title: 'Song in time: Amazing Grace',
      tip: 'In 3/4: count "1 2 3". The curved tie in bars 8–9 means hold the note, don\'t play it again.',
    },
    {
      ...RHYTHM, id: 'rhythm-review',
      title: 'Rhythm review: count it yourself',
      tip: 'No numbers under the notes this time. Count in your head (or out loud!).',
      counts: false, bpm: 66,
      pattern: 'q q. e q | h e e q | rq q h | q. e q rq | e e e e h | w',
    },
    {
      ...SONG,
      id: 'song-amazing-grace-chords',
      file: 'songs/learn/amazing-grace-chords.musicxml',
      mode: 'tempo',
      bpm: 60,
      passMark: 80,
      title: 'Song in time: Amazing Grace with chords',
      tip: 'Both hands in 3/4: one left-hand chord per bar, held for all three beats.',
    },
  ],
});

TOPICS.push({
  id: 'both-hands',
  title: 'Both hands: real pieces',
  lessons: [
    {
      kind: 'card', id: 'card-both-hands',
      title: 'Playing with both hands',
      tip: 'Hands alone first, then together, slowly.',
      body: [
        'Your right hand reads the <b>top staff</b> and your left hand the <b>bottom staff</b>. ' +
          'Notes lined up one above the other are played <b>at the same time</b>.',
        'How pianists learn a new piece: read it through slowly in <b>wait mode</b> (the music waits for you). ' +
          'If a few bars are hard, use <b>Segment</b> to loop just those. Then switch to <b>tempo mode</b>, ' +
          'start slow, and raise the speed a little each time you get 90% on time. Your best speed is saved.',
        'Stuck on a note? <b>👁 Show keys</b> lights up the keys, but a run where you used it isn\'t saved, ' +
          'so try again without it.',
      ],
    },
    {
      ...SONG, id: 'song-ode-both', file: 'songs/learn/ode-both.musicxml',
      title: 'Ode to Joy (both hands)',
      tip: 'The left hand just plays C or G under the tune.',
    },
    {
      ...SONG, id: 'song-canon-both', file: 'songs/learn/canon-both.musicxml',
      title: "Pachelbel's Canon (simplified)",
      tip: 'The bass line you learned, with three different tunes on top.',
    },
    {
      ...SONG,
      id: 'song-canon-chords-both',
      file: 'songs/learn/canon-chords-both.musicxml',
      title: 'Pachelbel\'s Canon (chords and bass)',
      tip: 'Smooth right-hand chords (inversions) over the bass line you know.',
    },
    {
      ...SONG, id: 'song-minuet-both', file: 'songs/learn/minuet-both.musicxml',
      title: 'Minuet in G (both hands)',
      tip: 'The left hand holds one note per bar. F is sharp!',
    },
    {
      ...SONG, id: 'song-korobeiniki-both', file: 'songs/learn/korobeiniki-both.musicxml',
      title: 'Korobeiniki, the Tetris theme (both hands)',
      tip: 'The left hand bounces: low note, then the same note an octave up.',
    },
    {
      ...SONG, id: 'song-greensleeves-both', file: 'songs/learn/greensleeves-both.musicxml',
      title: 'Greensleeves',
      tip: 'An old English tune in 3/4. Look out for the G sharps.',
    },
    {
      ...SONG, id: 'song-gymnopedie-both', file: 'songs/learn/gymnopedie-both.musicxml',
      title: 'Gymnopédie No. 1 (opening)',
      tip: 'Satie: slow and dreamy. Key of D (F and C are sharp). The left hand plays chords.',
    },
    {
      ...SONG, id: 'song-fur-elise-both', file: 'songs/learn/fur-elise-both.musicxml',
      title: 'Für Elise (opening)',
      tip: 'Beethoven. The hands take turns. D sharp, then D natural: read carefully!',
    },
  ],
});

TOPICS.push({
  id: 'loud-soft',
  title: 'Loud and soft',
  lessons: [
    {
      kind: 'card', id: 'card-touch',
      title: 'How to play loud and soft',
      tip: 'It\'s how fast the key goes down, not how hard you push at the bottom.',
      body: [
        'A piano gets louder when the key goes down <b>faster</b>. Pushing harder once it\'s at the bottom does nothing.',
        '<b>Soft:</b> start with your fingertip already touching the key, and let it sink slowly, all the way down. ' +
          '<b>Loud:</b> keep your wrist loose and let the <b>weight of your arm</b> drop into the key. Don\'t hit it from high up.',
        'In sheet music, <b>p</b> (piano) means soft, <b>f</b> (forte) means loud, and <b>mf</b> is in between.',
        'In the next lessons each key shows a number from 1 (barely touching) to 127 (as hard as you can). ' +
          'Within 15 of it counts. There\'s no hurry: the music waits for you, so get ready before every note.',
      ],
    },
    {
      ...TOUCH, id: 'touch-soft', aim: 45,
      title: 'Soft: right hand',
      tip: 'Fingertips on the keys, and let them sink slowly.',
      right: 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 E4 D4 F4 | E4 D4 C4 -',
    },
    {
      ...TOUCH, id: 'touch-loud', aim: 90,
      title: 'Loud: right hand',
      tip: 'Loose wrist, and let the weight of your arm drop in.',
      right: 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 E4 D4 F4 | E4 D4 C4 -',
    },
    {
      ...TOUCH, id: 'touch-left-soft', aim: 45,
      title: 'Soft: left hand',
      tip: 'The left hand is usually the quiet one, so this is worth getting really comfortable.',
      left: 'C3 D3 E3 F3 | G3 F3 E3 D3 | C3 G3 E3 G3 | C3 G3 C3 -',
    },
    {
      ...TOUCH, id: 'touch-switch',
      title: 'Switching: soft, then loud',
      tip: 'Four soft, four loud, then two and two. Get ready before each change.',
      right: 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 D4 E4 F4 | G4 F4 E4 C4',
      aim: [45, 45, 45, 45, 90, 90, 90, 90, 45, 45, 90, 90, 45, 45, 90, 90],
    },
    {
      ...TOUCH, id: 'touch-swell',
      title: 'Growing and fading',
      tip: 'A little louder with every note, then a little softer. Musicians say crescendo and diminuendo.',
      right: 'C4 D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4',
      aim: [40, 48, 56, 64, 72, 80, 88, 96, 96, 88, 80, 72, 64, 56, 48, 40],
    },
    {
      kind: 'card', id: 'card-two-volumes',
      title: 'One loud hand, one soft hand',
      tip: 'Why it feels impossible at first, and the tricks that fix it.',
      body: [
        'Your hands like to copy each other: when one plays loud, the other wants to as well. ' +
          'Almost everybody struggles with this, and it gets better with slow practice.',
        '<b>1. Ghost the soft hand.</b> Play the loud hand properly while the other only <b>touches</b> its keys, ' +
          'without making a sound. Then let it press just enough to be heard.',
        '<b>2. Lean.</b> Tip your weight slightly towards the loud hand, and let the soft arm feel light, as if it\'s floating.',
        '<b>3. Overdo it.</b> Aim for far too loud and far too soft. What feels exaggerated to you usually sounds just right.',
        '<b>4. Go very slowly.</b> Before each beat, think "this hand heavy, that hand light", then play.',
        'In these lessons <b>only the difference between your hands counts</b>: the loud one needs to be at least 20 louder. ' +
          'You\'ll see a bar for each hand, so you can watch them pull apart.',
      ],
    },
    {
      ...TOUCH, id: 'touch-turns', louder: 'right',
      title: 'Taking turns: right loud, left soft',
      tip: 'One hand at a time, so you can feel the difference before playing together.',
      right: 'C4 - E4 - | G4 - E4 - | F4 - D4 - | E4 - C4 -',
      left: '- C3 - C3 | - G3 - G3 | - F3 - G3 | - C3 - C3',
    },
    {
      ...TOUCH, id: 'touch-right-over', louder: 'right',
      title: 'Together: right loud, left soft',
      tip: 'Both hands play the same notes. Try ghosting the left hand first.',
      right: 'C4 C4 D4 D4 | E4 E4 F4 F4 | G4 F4 E4 D4 | C4 E4 C4 -',
      left: 'C3 C3 D3 D3 | E3 E3 F3 F3 | G3 F3 E3 D3 | C3 E3 C3 -',
    },
    {
      ...TOUCH, id: 'touch-left-over', louder: 'left',
      title: 'Together: left loud, right soft',
      tip: 'The other way round. Useful when the tune is in the left hand.',
      right: 'C4 C4 D4 D4 | E4 E4 F4 F4 | G4 F4 E4 D4 | C4 E4 C4 -',
      left: 'C3 C3 D3 D3 | E3 E3 F3 F3 | G3 F3 E3 D3 | C3 E3 C3 -',
    },
    {
      ...TOUCH, id: 'touch-ode', louder: 'right',
      title: 'Ode to Joy: the tune sings, the left hand whispers',
      tip: 'A real tune over a quiet left hand.',
      right: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4 -',
      left: 'C3 - G3 - | C3 - G3 - | C3 - G3 - | G3 - C3 -',
    },
    {
      ...TOUCH, id: 'touch-chords', louder: 'right',
      title: 'Twinkle Twinkle over soft chords',
      tip: 'Three notes at once want to be loud. Keep the chords light.',
      right: 'C4 C4 G4 G4 | A4 A4 G4 - | F4 F4 E4 E4 | D4 D4 C4 -',
      left: 'C3+E3+G3 - C3+E3+G3 - | F3+A3 - C3+E3+G3 - | F3+A3 - C3+E3+G3 - | G3+B3 - C3+E3+G3 -',
    },
    {
      ...TOUCH, id: 'touch-swap', louder: ['right', 'right', 'left', 'left', 'right', 'left'],
      title: 'Swapping: which hand is loud?',
      tip: 'The loud hand changes as you go. Watch the p and f, and the numbers on the keys. If you can do this, you\'ve got it.',
      right: 'C4 D4 E4 F4 | G4 F4 E4 D4 | C4 D4 E4 F4 | G4 F4 E4 D4 | C4 E4 G4 E4 | C4 E4 C4 -',
      left: 'C3 D3 E3 F3 | G3 F3 E3 D3 | C3 D3 E3 F3 | G3 F3 E3 D3 | C3 E3 G3 E3 | C3 E3 C3 -',
    },
  ],
});

TOPICS.push({
  id: 'your-music',
  title: 'Your music: Obaachan',
  lessons: [
    {
      kind: 'card', id: 'card-learning-obaachan',
      title: 'Learning a long piece, one section at a time',
      tip: 'Obaachan is 96 bars: learn it in ten sections.',
      body: [
        'Obaachan is much harder than the other pieces here: five flats, triplets and both hands busy. ' +
          'Nobody learns a piece like this from start to finish in one go. You learn it <b>a section at a time</b>.',
        'Each Obaachan lesson opens one section (the letters printed above the music) as a <b>segment</b> that loops. ' +
          'Every time you get to the end of it, you see how many notes you got right. ' +
          '90% or better with the keys hidden ticks the lesson. Close the result and keep going round.',
        'Then try it in <b>tempo mode</b>: the best speed you manage with 90% on time is saved. ' +
          'Remember the key signature: <b>every B, E, A, D and G is flat</b> unless a natural (♮) says otherwise.',
      ],
    },
    {
      ...SONG, id: 'obaachan-intro', file: 'songs/obaachan.musicxml', bars: [1, 7],
      title: 'Obaachan: Intro (bars 1–7)',
      tip: 'The opening. Five flats: B, E, A, D and G are all black keys.',
    },
    {
      ...SONG, id: 'obaachan-a', file: 'songs/obaachan.musicxml', bars: [8, 15],
      title: 'Obaachan: Section A (bars 8–15)',
      tip: 'The tune starts. Right hand in triplets over a steady left hand.',
    },
    {
      ...SONG, id: 'obaachan-b', file: 'songs/obaachan.musicxml', bars: [16, 23],
      title: 'Obaachan: Section B (bars 16–23)',
      tip: 'The tune again, with more going on underneath.',
    },
    {
      ...SONG, id: 'obaachan-c', file: 'songs/obaachan.musicxml', bars: [24, 31],
      title: 'Obaachan: Section C (bars 24–31)',
      tip: 'A new part. Watch the naturals (♮): those notes are white keys.',
    },
    {
      ...SONG, id: 'obaachan-d', file: 'songs/obaachan.musicxml', bars: [32, 41],
      title: 'Obaachan: Section D (bars 32–41)',
      tip: 'Ten bars. Stuck on a bar? Use Show keys, then play it again without.',
    },
    {
      ...SONG, id: 'obaachan-e', file: 'songs/obaachan.musicxml', bars: [42, 57],
      title: 'Obaachan: Section E (bars 42–57)',
      tip: 'The longest section (16 bars). Loop half of it with Segment if you need to.',
    },
    {
      ...SONG, id: 'obaachan-f', file: 'songs/obaachan.musicxml', bars: [58, 65],
      title: 'Obaachan: Section F (bars 58–65)',
      tip: 'The busy part: lots of quick notes in both hands. Go slowly.',
    },
    {
      ...SONG, id: 'obaachan-g', file: 'songs/obaachan.musicxml', bars: [66, 73],
      title: 'Obaachan: Section G (bars 66–73)',
      tip: 'Eight bars, back towards the tune.',
    },
    {
      ...SONG, id: 'obaachan-h', file: 'songs/obaachan.musicxml', bars: [74, 84],
      title: 'Obaachan: Section H (bars 74–84)',
      tip: 'Building up to the slower ending.',
    },
    {
      ...SONG, id: 'obaachan-i', file: 'songs/obaachan.musicxml', bars: [85, 96],
      title: 'Obaachan: Section I (ending) (bars 85–96)',
      tip: 'The ending, which slows down to 90 and then 70.',
    },
    {
      ...SONG, id: 'obaachan-whole', file: 'songs/obaachan.musicxml',
      title: 'Obaachan: the whole piece',
      tip: 'All 96 bars in one go. The final test!',
    },
    {
      kind: 'card', id: 'card-your-own-music',
      title: 'Adding your own music (more NieR!)',
      tip: 'How to get other pieces into the app.',
      body: [
        'The app plays any <b>MusicXML</b> file (.musicxml, .xml or .mxl). Press <b>Open song</b> and pick the file. ' +
          'Its keys are shown, as with any song outside the lessons.',
        '<b>Where to get MusicXML:</b> <b>MuseScore</b> (free) can save any score as MusicXML ' +
          '(File → Export → MusicXML). Many sheet-music sites offer MusicXML downloads too. ' +
          'Game music is copyrighted, so use sheets you bought or that the arranger lets you download.',
        '<b>Typing it in yourself:</b> Obaachan was written as a text file, ' +
          '<b>songs/source/obaachan.notes</b>, and turned into MusicXML by ' +
          '<b>tools/notes_to_musicxml.py</b>. The instructions are in <b>songs/source/README.md</b>. ' +
          'Copying a piece in by hand, bar by bar, is great reading practice in itself.',
        '<b>Practising it:</b> wait mode to read through, Segment to loop the hard bars, ' +
          '✎ Edit note to fix any mistakes in the file (.musicxml files only), then tempo mode, slowly at first.',
      ],
    },
  ],
});

// Build the menu: look up each stage's lessons by id. A misspelt, repeated or forgotten lesson
// is an error straight away, so nothing can quietly go missing.
const lessonsById = new Map(TOPICS.flatMap((topic) => topic.lessons).map((lesson) => [lesson.id, lesson]));
const unplaced = new Set(lessonsById.keys());

export const UNITS = STAGES.map((stage) => ({
  ...stage,
  lessons: stage.lessons.map((id) => {
    if (!unplaced.delete(id)) throw new Error(`stages.js: "${id}" doesn't exist or is listed twice`);
    return lessonsById.get(id);
  }),
}));
if (unplaced.size > 0) throw new Error(`stages.js: not in any stage: ${[...unplaced].join(', ')}`);

export const ALL_LESSONS = UNITS.flatMap((unit) => unit.lessons);

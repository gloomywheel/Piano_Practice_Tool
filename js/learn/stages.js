// stages.js — the order you take the lessons in.
//
// Each stage mixes a bit of everything: reading, rhythm, loud and soft, chords and real songs.
// The lessons themselves are written in curriculum.js; here they're only listed by their id.
// To change the order, just move the lines around. Your progress is saved by lesson id,
// so moving a lesson never loses its tick or best score.
//
// When you move things, keep what a lesson needs before it: for example, a song with sharps
// comes after "card-key-signatures".

export const STAGES = [
  {
    title: 'Stage 1 · First notes',
    about: 'Five notes, a steady beat, and your first loud and soft.',
    lessons: [
      'card-staff', 'treble-c-position',
      'card-note-lengths', 'rhythm-quarters-halves', 'song-jingle-bells-rh',
      'card-touch', 'touch-soft', 'touch-loud',
      'song-ode-rh',
    ],
  },
  {
    title: 'Stage 2 · Hello, left hand',
    about: 'The bass clef, more of the treble staff, and counting through silence.',
    lessons: [
      'song-twinkle-rh',
      'card-bass-clef', 'bass-middle-c-down', 'bass-c-position', 'song-au-clair-lh',
      'touch-left-soft',
      'card-rests', 'rhythm-rests',
      'treble-lines', 'song-old-macdonald-rh',
    ],
  },
  {
    title: 'Stage 3 · Two hands, two volumes',
    about: 'Your hands start working together, one louder than the other.',
    lessons: [
      'treble-spaces', 'song-swan-lake-rh',
      'card-grand-staff', 'card-two-volumes', 'touch-turns', 'touch-right-over',
      'card-dots-eighths', 'rhythm-dotted-half', 'rhythm-eighths', 'song-hot-cross-buns-rh',
      'song-ode-lh',
    ],
  },
  {
    title: 'Stage 4 · Chords and your first piece',
    about: 'Three notes at once, and a whole tune with both hands.',
    lessons: [
      'card-chords', 'chords-cfg', 'song-blues-chords-rh',
      'bass-landmarks', 'song-frere-jacques-lh',
      'touch-switch',
      'card-both-hands', 'song-ode-both', 'touch-ode',
    ],
  },
  {
    title: 'Stage 5 · The whole staff',
    about: 'Every line and space in both clefs, and waltz time.',
    lessons: [
      'card-treble-landmarks', 'treble-staff',
      'card-three-four', 'rhythm-three-four', 'song-scarborough-rh',
      'bass-lines', 'bass-spaces', 'song-saints-lh',
      'touch-swell',
      'bass-staff', 'song-amazing-grace-rh',
    ],
  },
  {
    title: 'Stage 6 · Happy and sad chords',
    about: 'Major and minor in both hands, played softly under a tune.',
    lessons: [
      'card-major-minor', 'chords-white', 'song-four-chords-rh',
      'rhythm-dotted-quarter', 'song-auld-lang-syne-rh',
      'card-bass-chords', 'bass-chords', 'touch-chords',
      'touch-left-over',
    ],
  },
  {
    title: 'Stage 7 · High and low',
    about: 'Notes off the top and bottom of the staff, and Pachelbel\'s Canon.',
    lessons: [
      'card-ledger', 'treble-high', 'song-morning-mood-rh',
      'bass-low', 'song-canon-bass', 'song-canon-chords-lh',
      'rhythm-review',
      'song-canon-both', 'touch-swap',
    ],
  },
  {
    title: 'Stage 8 · Sharps, flats and the start of Obaachan',
    about: 'Black keys in the music, reading both staves at once, and your first bars of Obaachan.',
    lessons: [
      'card-key-signatures', 'song-minuet-rh', 'song-mountain-king-lh',
      'treble-higher', 'song-nachtmusik-rh',
      'treble-mixed', 'grand-mixed', 'song-minuet-both',
      'card-learning-obaachan', 'obaachan-intro',
    ],
  },
  {
    title: 'Stage 9 · Smooth left-hand chords',
    about: 'Chord shapes that hardly move, with a tune on top.',
    lessons: [
      'card-inversions', 'inversions',
      'card-c-position-chords', 'c-position-chords', 'song-ode-chords',
      'obaachan-a',
      'song-saints-chords', 'song-amazing-grace-chords', 'song-canon-chords-both',
      'obaachan-b',
    ],
  },
  {
    title: 'Stage 10 · Bigger pieces',
    about: 'Longer pieces for both hands, chord names, and more Obaachan.',
    lessons: [
      'song-korobeiniki-rh', 'song-korobeiniki-both',
      'obaachan-c',
      'card-chord-names', 'chord-names',
      'song-greensleeves-both',
      'obaachan-d',
    ],
  },
  {
    title: 'Stage 11 · The hard middle of Obaachan',
    about: 'Two famous pieces to rest your brain between the busiest sections.',
    lessons: [
      'song-gymnopedie-both', 'obaachan-e',
      'song-fur-elise-both', 'obaachan-f',
    ],
  },
  {
    title: 'Stage 12 · Finishing Obaachan',
    about: 'The big climax, the quiet ending, and then all of it.',
    lessons: [
      'obaachan-g', 'obaachan-h', 'obaachan-i', 'obaachan-whole',
      'card-your-own-music',
    ],
  },
];

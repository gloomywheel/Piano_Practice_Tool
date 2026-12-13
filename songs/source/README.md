# Song source files (`.notes`)

These are short text versions of songs. The script `tools/notes_to_musicxml.py` turns them into MusicXML for the app:

```
python3 tools/notes_to_musicxml.py songs/source/obaachan.notes songs/obaachan.musicxml
```

The songs for the Learn lessons are in `songs/source/learn/` and go to `songs/learn/`, for example:

```
python3 tools/notes_to_musicxml.py songs/source/learn/minuet-rh.notes songs/learn/minuet-rh.musicxml
```

They're listed as lessons in `js/learn/curriculum.js`.

After converting, refresh the app with **Ctrl+Shift+R**. A plain refresh may show the old version, because the browser keeps a copy.

## Header

```
title: My Song
key: -5        # number of flats (negative) or sharps (positive)
time: 4/4
tempo: 115
clef1: G       # right-hand staff: G = treble, F = bass
clef2: F       # left-hand staff
staves: 1      # optional: one staff only (a one-hand piece). Write its notes in rh1, and set clef1 (F for a left-hand piece).
```

## Bars

```
bar 8 mark=A              # options: mark=A  tempo=90  clef1=F  clef2=G  barline=light-light
  rh1: F4:w               # right hand, voice 1
  rh2: r:q F3:q C4:q B3:q # right hand, voice 2 (a second line of notes on the same staff)
  lh1: B2:w               # left hand (also lh2 for a second voice)
```

Each voice must add up to exactly one bar. If it doesn't, the script tells you which line is wrong.

## Notes

A note is `pitch:length`.

**Pitch** = letter + optional accidental + octave. Middle C is `C4`.
- Write notes **as printed**. `B4` follows the key signature (B flat in Obaachan).
- `Bn4` is a printed natural, `Bb4` a printed flat, `Bbb4` a double flat, `F#4` a sharp.
- Like on paper, an accidental lasts until the end of the bar.
- `r` is a rest, and `R` is an invisible rest (a gap that isn't drawn).
- A chord joins pitches with `+`, for example `C4+E4+G4:h`.

**Length**: `w` whole, `h` half, `q` quarter, `e` eighth, `s` sixteenth.
- Add `.` for a dotted note: `q.`
- Put `t` in front for a triplet: `tq` is a triplet quarter. Mark the first note of the group with `[` and the last with `]`, as in `B4:tq[ F4:tq D4:tq]`.
- Add `~` to tie a note to the next note of the same pitch: `B3:h~`. The tied note is only played once.
- Other groups use `actual/normal` in front of the length: `5/4s` is a sixteenth in a group of 5 played in the time of 4. A 17-note run over three beats (12 sixteenths) is `17/12s`. Mark the group with `[` and `]` as for triplets.

**8va**: put the word `8va` in a voice line where the dashed "8va" line starts, and `/8va` where it ends. Keep writing the notes as printed; the app asks for the key an octave higher. The 8va carries on across bars until `/8va`.

```
  rh1: C5:q 8va C5:q D5:q /8va C5:q
```

Example: `rh1: r:q F4:q E4:q. D4:e`

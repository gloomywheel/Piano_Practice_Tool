"""
notes_to_musicxml.py — turns a simple text file of notes into a MusicXML file.

Usage:
    python3 tools/notes_to_musicxml.py songs/source/obaachan.notes songs/obaachan.musicxml

Writing MusicXML by hand is very long-winded (one note is about 10 lines of XML),
so songs are written in a short text format instead and converted with this script.
See songs/source/README.md for the text format.
"""

import re
import sys
from fractions import Fraction
from math import lcm
from xml.sax.saxutils import escape

# Note lengths, counted in quarter notes (a half note is 2 quarters).
# Fraction keeps odd groups like 5 or 17 notes exact, with no rounding.
LENGTHS = {'w': Fraction(4), 'h': Fraction(2), 'q': Fraction(1), 'e': Fraction(1, 2), 's': Fraction(1, 4)}
TYPE_NAMES = {'w': 'whole', 'h': 'half', 'q': 'quarter', 'e': 'eighth', 's': '16th'}

ACCIDENTALS = {'bb': -2, 'b': -1, 'n': 0, '#': 1, '##': 2}
ACCIDENTAL_NAMES = {-2: 'flat-flat', -1: 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp'}

# The order flats and sharps are added to a key signature.
FLAT_ORDER = 'BEADGCF'
SHARP_ORDER = 'FCGDAEB'

VOICES = {'rh1': (1, 1), 'rh2': (1, 2), 'lh1': (2, 5), 'lh2': (2, 6)}  # name -> (staff, voice)

PITCH_RE = re.compile(r'^([A-G])(bb|b|##|#|n)?(\d)$')
TOKEN_RE = re.compile(r'^(?P<pitches>[^:]+):(?P<tuplet>t|\d+/\d+)?(?P<len>[whqes])(?P<dot>\.?)(?P<flags>[~\[\]]*)$')

# Tokens that switch "8va" (play an octave higher than written) on and off.
OCTAVE_ON, OCTAVE_OFF = '8va', '/8va'


def key_alters(fifths):
    """Which letters the key signature changes. -5 (five flats) -> B, E, A, D, G are flat."""
    alters = {letter: 0 for letter in 'CDEFGAB'}
    if fifths < 0:
        for letter in FLAT_ORDER[:-fifths]:
            alters[letter] = -1
    else:
        for letter in SHARP_ORDER[:fifths]:
            alters[letter] = 1
    return alters


def parse_file(path):
    song = {'title': 'Untitled', 'key': 0, 'time': '4/4', 'tempo': None, 'staves': 2,
            'clef1': 'G', 'clef2': 'F', 'bars': []}
    bar = None
    with open(path, encoding='utf-8') as f:
        for line_number, raw in enumerate(f, 1):
            # "#" starts a comment, but only at the start of a line or after a space,
            # so sharps like "F#4" still work.
            line = re.sub(r'(^|\s)#.*', '', raw).strip()
            if not line:
                continue
            if line.startswith('bar '):
                parts = line.split()
                bar = {'number': int(parts[1]), 'voices': {}, 'options': {}, 'line': line_number}
                for option in parts[2:]:
                    name, value = option.split('=', 1)
                    bar['options'][name] = value
                song['bars'].append(bar)
            elif ':' in line and line.split(':', 1)[0] in VOICES:
                if bar is None:
                    sys.exit(f'Line {line_number}: notes before the first "bar" line')
                name, notes = line.split(':', 1)
                bar['voices'][name] = (notes.split(), line_number)
            elif ':' in line:
                name, value = (s.strip() for s in line.split(':', 1))
                song[name] = int(value) if name in ('key', 'tempo', 'staves') else value
            else:
                sys.exit(f'Line {line_number}: I don\'t understand "{line}"')
    return song


def parse_token(token, line_number):
    """Check a token like "Bb4:q" and work out its length in quarter notes.
    Returns (match, length, tuplet), where tuplet is (actual, normal) or None:
    "t" = (3, 2), three notes in the time of two; "5/4" = five in the time of four."""
    match = TOKEN_RE.match(token)
    if not match:
        sys.exit(f'Line {line_number}: bad note "{token}"')
    length = LENGTHS[match['len']]
    if match['dot']:
        length = length * 3 / 2
    tuplet = None
    if match['tuplet'] == 't':
        tuplet = (3, 2)
    elif match['tuplet']:
        tuplet = tuple(int(n) for n in match['tuplet'].split('/'))
    if tuplet:
        length = length * tuplet[1] / tuplet[0]
    return match, length, tuplet


def note_xml(token, staff, voice, bar_state, ties, key, divisions, octave_up, line_number):
    """Turn one token like "Bb4:q" or "C4+E4:h~" into <note> elements.
    octave_up is True inside an 8va: the key sounds one octave above the printed note."""
    match, length, tuplet = parse_token(token, line_number)
    flags = match['flags']

    xml = []
    pitches = match['pitches'].split('+')
    for i, pitch in enumerate(pitches):
        parts = ['<note>' if pitch != 'R' else '<note print-object="no">']
        if i > 0:
            parts.append('<chord/>')

        tie_stop = tie_start = False
        if pitch in ('r', 'R'):
            parts.append('<rest/>')
            shown_accidental = None
        else:
            p = PITCH_RE.match(pitch)
            if not p:
                sys.exit(f'Line {line_number}: bad pitch "{pitch}" in "{token}"')
            letter, accidental, octave = p[1], p[2], int(p[3])

            # An accidental lasts until the end of the bar (for that letter and octave).
            # Without one, the note follows the bar so far, or else the key signature.
            if accidental is not None:
                alter = ACCIDENTALS[accidental]
                bar_state[(letter, octave)] = alter
                shown_accidental = ACCIDENTAL_NAMES[alter]
            else:
                alter = bar_state.get((letter, octave), key[letter])
                shown_accidental = None

            # MusicXML stores the pitch you hear, so under 8va it is one octave up.
            # The <octave-shift> mark (added elsewhere) makes it print where it was written.
            if octave_up:
                octave += 1
            step = f'<step>{letter}</step>'
            if alter:
                step += f'<alter>{alter}</alter>'
            parts.append(f'<pitch>{step}<octave>{octave}</octave></pitch>')

            pitch_id = (letter, alter, octave)
            tie_stop = pitch_id in ties
            ties.discard(pitch_id)
            tie_start = '~' in flags
            if tie_start:
                ties.add(pitch_id)

        parts.append(f'<duration>{length * divisions}</duration>')
        if tie_stop:
            parts.append('<tie type="stop"/>')
        if tie_start:
            parts.append('<tie type="start"/>')
        parts.append(f'<voice>{voice}</voice>')
        parts.append(f'<type>{TYPE_NAMES[match["len"]]}</type>')
        if match['dot']:
            parts.append('<dot/>')
        if shown_accidental and not tie_stop:
            parts.append(f'<accidental>{shown_accidental}</accidental>')
        if tuplet:
            parts.append(f'<time-modification><actual-notes>{tuplet[0]}</actual-notes>'
                         f'<normal-notes>{tuplet[1]}</normal-notes></time-modification>')
        parts.append(f'<staff>{staff}</staff>')

        notations = []
        if tie_stop:
            notations.append('<tied type="stop"/>')
        if tie_start:
            notations.append('<tied type="start"/>')
        if i == 0 and '[' in flags:
            notations.append('<tuplet type="start" bracket="yes"/>')
        if i == 0 and ']' in flags:
            notations.append('<tuplet type="stop"/>')
        if notations:
            parts.append('<notations>' + ''.join(notations) + '</notations>')

        parts.append('</note>')
        xml.append(''.join(parts))
    return xml, length


def octave_shift_xml(kind, staff):
    """The dashed "8va" line. type="down" means: printed lower than it sounds."""
    return ('<direction placement="above"><direction-type>'
            f'<octave-shift type="{kind}" size="8"/></direction-type>'
            f'<staff>{staff}</staff></direction>')


def tempo_xml(bpm):
    return ('<direction placement="above"><direction-type><metronome>'
            f'<beat-unit>quarter</beat-unit><per-minute>{bpm}</per-minute>'
            f'</metronome></direction-type><sound tempo="{bpm}"/></direction>')


def convert(song):
    key = key_alters(song['key'])
    # "staves: 1" = a single staff (a one-hand piece). Its notes go in rh1/rh2, and clef1 sets its clef.
    one_staff = song['staves'] == 1
    if one_staff:
        for bar in song['bars']:
            for name, (tokens, line_number) in bar['voices'].items():
                if name.startswith('lh'):
                    sys.exit(f'Line {line_number}: "{name}" in a one-staff song (use rh1/rh2)')
    beats, beat_type = (int(n) for n in song['time'].split('/'))
    bar_length = Fraction(beats * 4, beat_type)  # in quarter notes
    ties = {name: set() for name in VOICES}
    octave_up = {name: False for name in VOICES}

    # MusicXML counts time in whole "ticks" per quarter note (divisions).
    # Pick the smallest number that makes every note a whole number of ticks.
    divisions = 1
    for bar in song['bars']:
        for tokens, line_number in bar['voices'].values():
            for token in tokens:
                if token not in (OCTAVE_ON, OCTAVE_OFF):
                    divisions = lcm(divisions, parse_token(token, line_number)[1].denominator)

    measures = []
    for index, bar in enumerate(song['bars']):
        out = [f'<measure number="{bar["number"]}">']
        options = bar['options']

        if index == 0:
            out.append(
                f'<attributes><divisions>{divisions}</divisions>'
                f'<key><fifths>{song["key"]}</fifths></key>'
                f'<time><beats>{beats}</beats><beat-type>{beat_type}</beat-type></time>'
                + (clef_xml(1, song['clef1']) if one_staff else
                   f'<staves>2</staves>{clef_xml(1, song["clef1"])}{clef_xml(2, song["clef2"])}')
                + '</attributes>')
            if song['tempo']:
                out.append(tempo_xml(song['tempo']))
        clef_changes = ''.join(clef_xml(n, options[f'clef{n}']) for n in (1, 2) if f'clef{n}' in options)
        if clef_changes:
            out.append(f'<attributes>{clef_changes}</attributes>')
        if 'mark' in options:
            out.append('<direction placement="above"><direction-type>'
                       f'<rehearsal>{escape(options["mark"])}</rehearsal></direction-type></direction>')
        if 'tempo' in options:
            out.append(tempo_xml(options['tempo']))

        bar_state = {1: {}, 2: {}}  # accidentals so far in this bar, per staff
        first = True
        for name in ('rh1', 'rh2', 'lh1', 'lh2'):
            if name not in bar['voices']:
                continue
            tokens, line_number = bar['voices'][name]
            staff, voice = VOICES[name]
            if not first:
                out.append(f'<backup><duration>{bar_length * divisions}</duration></backup>')
            first = False
            total = 0
            for token in tokens:
                if token in (OCTAVE_ON, OCTAVE_OFF):
                    turning_on = token == OCTAVE_ON
                    if octave_up[name] == turning_on:
                        sys.exit(f'Line {line_number}: "{token}" but 8va is already '
                                 f'{"on" if turning_on else "off"}')
                    octave_up[name] = turning_on
                    out.append(octave_shift_xml('down' if turning_on else 'stop', staff))
                    continue
                notes, length = note_xml(token, staff, voice, bar_state[staff], ties[name], key,
                                         divisions, octave_up[name], line_number)
                out.extend(notes)
                total += length
            if total != bar_length:
                sys.exit(f'Line {line_number}: bar {bar["number"]} {name} adds up to '
                         f'{float(total)} beats, but a bar has {float(bar_length)}')

        style = options.get('barline')
        if index == len(song['bars']) - 1:
            style = style or 'light-heavy'
        if style:
            out.append(f'<barline location="right"><bar-style>{style}</bar-style></barline>')
        out.append('</measure>')
        measures.append('\n'.join(out))

    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<score-partwise version="4.0">\n'
            f'<work><work-title>{escape(song["title"])}</work-title></work>\n'
            '<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>\n'
            '<part id="P1">\n' + '\n'.join(measures) + '\n</part>\n</score-partwise>\n')


def clef_xml(staff, clef):
    line = 2 if clef == 'G' else 4
    return f'<clef number="{staff}"><sign>{clef}</sign><line>{line}</line></clef>'


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    song = parse_file(sys.argv[1])
    with open(sys.argv[2], 'w', encoding='utf-8') as f:
        f.write(convert(song))
    print(f'Wrote {len(song["bars"])} bars to {sys.argv[2]}')

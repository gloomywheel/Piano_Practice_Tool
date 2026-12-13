// edit.js — add or remove notes in the song, by changing the MusicXML text itself.
//
// A MusicXML file is a long list of <note> elements, bar by bar. Each one says its pitch
// and how long it lasts, but NOT when it starts: that comes from adding up the notes
// before it. So to find "the notes at the cursor" we walk through each bar, keeping
// a running position, the same way a music program reads the file.
//
// Three details of MusicXML matter here:
//   - <chord/> inside a note means "starts at the same time as the note before me".
//   - <backup> moves the running position back (to write a second voice or the left hand),
//     and <forward> moves it ahead.
//   - A tie joins two notes of the same pitch into one longer sound. The first note has
//     <tie type="start"/>, the one it continues into has <tie type="stop"/>.
//
// Times are counted in whole notes from the start of the song, the same unit as
// score.currentTime(), so we can compare them with where the cursor is.

import { noteName } from './notes.js';

const EPSILON = 1e-6; // times this close count as equal (avoids rounding trouble)

// Half-steps above C for each letter name.
const STEP_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// How to write each of the 12 notes of an octave as [letter, alter]. alter: 1 = sharp, -1 = flat.
const SHARP_SPELLING = [['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0],
                        ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]];
const FLAT_SPELLING  = [['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0],
                        ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]];

// MusicXML wants the parts of a <note> in this order.
const NOTE_ORDER = ['grace', 'cue', 'chord', 'pitch', 'unpitched', 'rest', 'duration', 'tie',
  'instrument', 'footnote', 'level', 'voice', 'type', 'dot', 'accidental', 'time-modification',
  'stem', 'notehead', 'notehead-text', 'staff', 'beam', 'notations', 'lyric', 'play', 'listen'];

// Note lengths by name, in quarter notes. Used to name a rest that only says "whole bar".
const TYPE_LENGTHS = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125 };

// ---------- Small helpers for reading and changing XML elements ----------

// The direct children of "element" called "name" (not grandchildren).
function children(element, name) {
  return [...element.children].filter((child) => child.tagName === name);
}
function child(element, name) {
  return children(element, name)[0] ?? null;
}
function number(element, name, fallback) {
  const found = child(element, name);
  return found ? Number(found.textContent) : fallback;
}

// Put "newChild" inside a <note> at the place MusicXML expects it.
function insertInOrder(note, newChild) {
  const rank = NOTE_ORDER.indexOf(newChild.tagName);
  const before = [...note.children].find((c) => NOTE_ORDER.indexOf(c.tagName) > rank);
  note.insertBefore(newChild, before ?? null);
}

function removeChildren(note, ...names) {
  for (const name of names) for (const c of children(note, name)) removeWithLineBreak(c);
}

// Remove an element, and the line break in front of it, so the file stays neat.
function removeWithLineBreak(element) {
  const before = element.previousSibling;
  if (before && before.nodeType === Node.TEXT_NODE && before.textContent.trim() === '') before.remove();
  element.remove();
}

// ---------- The editor ----------

export function createEditor(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('The file is not valid MusicXML.');

  // Make a new element in this document, with optional text inside.
  function make(name, text) {
    const element = doc.createElement(name);
    if (text !== undefined) element.textContent = String(text);
    return element;
  }

  // List every note and rest in the song with its start time, end time and pitch.
  // measureStarts[i] is when bar i starts (from the score), so our times match the cursor's.
  function listNotes(measureStarts) {
    const list = [];
    for (const part of doc.querySelectorAll('part')) {
      let divisions = 1; // how many "ticks" a quarter note lasts; set in <attributes>
      let fifths = 0;    // key signature: sharps (positive) or flats (negative)
      let staves = 1;
      const measures = children(part, 'measure');

      measures.forEach((measure, index) => {
        const measureStart = measureStarts[index];
        if (measureStart === undefined) return;
        let position = 0;       // ticks from the start of this bar
        let lastNoteStart = 0;  // where the most recent non-chord note began (chord notes start there too)

        for (const element of measure.children) {
          if (element.tagName === 'attributes') {
            divisions = number(element, 'divisions', divisions);
            staves = number(element, 'staves', staves);
            const key = child(element, 'key');
            if (key) fifths = number(key, 'fifths', fifths);
          } else if (element.tagName === 'backup') {
            position -= number(element, 'duration', 0);
          } else if (element.tagName === 'forward') {
            position += number(element, 'duration', 0);
          } else if (element.tagName === 'note') {
            // Grace notes and cue notes take no time and aren't played in wait mode: skip them.
            if (child(element, 'grace') || child(element, 'cue')) continue;

            const isChordMember = Boolean(child(element, 'chord'));
            const ticks = number(element, 'duration', 0);
            const start = isChordMember ? lastNoteStart : position;
            if (!isChordMember) {
              lastNoteStart = position;
              position += ticks;
            }

            const ticksPerWhole = divisions * 4;
            const pitch = child(element, 'pitch');
            const ties = children(element, 'tie').map((t) => t.getAttribute('type'));
            list.push({
              element,
              measure,
              part,
              staves,
              fifths,
              divisions,
              staff: number(element, 'staff', 1),
              voice: child(element, 'voice')?.textContent ?? '1',
              start: measureStart + start / ticksPerWhole,
              end: measureStart + (start + ticks) / ticksPerWhole,
              midi: pitch ? midiOf(pitch) : null, // null = a rest
              isChordMember,
              tieStart: ties.includes('start'),
              tieStop: ties.includes('stop'),
            });
          }
        }
      });
    }
    return list;
  }

  // <pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch>  ->  70 (Bb4)
  function midiOf(pitch) {
    const step = child(pitch, 'step').textContent.trim();
    const alter = Math.round(number(pitch, 'alter', 0));
    const octave = number(pitch, 'octave', 4);
    return (octave + 1) * 12 + STEP_OFFSETS[step] + alter;
  }

  // 70 -> <pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch>
  // In flat keys black keys are written as flats (Bb), otherwise as sharps (A#).
  function makePitch(midi, fifths) {
    const [step, alter] = (fifths < 0 ? FLAT_SPELLING : SHARP_SPELLING)[midi % 12];
    // B# and Cb aren't used, so the octave is simply worked out from the MIDI number.
    const octave = Math.floor(midi / 12) - 1;
    const pitch = make('pitch');
    pitch.appendChild(make('step', step));
    if (alter !== 0) pitch.appendChild(make('alter', alter));
    pitch.appendChild(make('octave', octave));
    return pitch;
  }

  // The notes written right after this one with <chord/>, i.e. the rest of its chord.
  function chordMembersAfter(element) {
    const members = [];
    let next = element.nextElementSibling;
    while (next && next.tagName === 'note' && child(next, 'chord')) {
      members.push(next);
      next = next.nextElementSibling;
    }
    return members;
  }

  // Beams are the bars joining eighth notes. If a note in a beamed group becomes a rest,
  // the group's "begin"/"end" markers no longer match up, so we take the beams off that
  // voice in that bar (the notes get flags instead) rather than risk a broken drawing.
  function clearBeams(measure, voice) {
    for (const note of children(measure, 'note')) {
      if ((child(note, 'voice')?.textContent ?? '1') === voice) removeChildren(note, 'beam');
    }
  }

  // ----- Removing -----

  // Turn a note into a rest of the same length, so the rest of the bar keeps its timing.
  function turnIntoRest(entry) {
    const note = entry.element;
    removeChildren(note, 'pitch', 'tie', 'accidental', 'stem', 'notehead', 'lyric', 'play');
    // Keep tuplet brackets and fermatas; drop ties, slurs and the like.
    const notations = child(note, 'notations');
    if (notations) {
      for (const mark of [...notations.children]) {
        if (!['tuplet', 'fermata'].includes(mark.tagName)) mark.remove();
      }
      if (notations.children.length === 0) notations.remove();
    }
    insertInOrder(note, make('rest'));
    clearBeams(entry.measure, entry.voice);
  }

  // Take one note out of the music.
  function removeOne(entry) {
    const note = entry.element;
    if (entry.isChordMember) {
      // A note added to a chord with <chord/>: it can simply go.
      removeWithLineBreak(note);
      return;
    }
    const members = chordMembersAfter(note);
    if (members.length === 0) {
      // A note on its own: it becomes a rest.
      turnIntoRest(entry);
      return;
    }
    // The first note of a chord carries things for the whole chord (tuplet brackets,
    // slurs…), so instead of deleting it, we give it the pitch of the next chord note
    // and delete that one.
    const next = members[0];
    removeChildren(note, 'pitch', 'tie', 'accidental');
    insertInOrder(note, child(next, 'pitch'));
    for (const tie of children(next, 'tie')) insertInOrder(note, tie);
    const accidental = child(next, 'accidental');
    if (accidental) insertInOrder(note, accidental);
    // Ties are also drawn from <notations><tied/>, which belong to the pitch too.
    const notations = child(note, 'notations');
    if (notations) for (const tied of children(notations, 'tied')) tied.remove();
    const nextTieds = child(next, 'notations') ? children(child(next, 'notations'), 'tied') : [];
    if (nextTieds.length > 0) {
      let target = child(note, 'notations');
      if (!target) {
        target = make('notations');
        insertInOrder(note, target);
      }
      for (const tied of nextTieds) target.appendChild(tied);
    }
    if (notations && notations.children.length === 0) notations.remove();
    removeWithLineBreak(next);
  }

  // Remove a note, and if it's tied onward, the notes it's tied into too.
  function removeNote(entry, allNotes) {
    const chain = [entry];
    let current = entry;
    while (current.tieStart) {
      const continuation = allNotes.find((n) =>
        n.part === current.part && n.staff === current.staff && n.midi === current.midi &&
        n.tieStop && Math.abs(n.start - current.end) < EPSILON);
      if (!continuation) break;
      chain.push(continuation);
      current = continuation;
    }
    for (const link of chain) removeOne(link);
    return chain.length;
  }

  // ----- Adding -----

  // "whole", "half"… for a length in quarter notes, with dots if needed. null if there's no name for it.
  function nameLength(quarters) {
    for (const [type, length] of Object.entries(TYPE_LENGTHS)) {
      if (Math.abs(quarters - length) < EPSILON) return { type, dots: 0 };
      if (Math.abs(quarters - length * 1.5) < EPSILON) return { type, dots: 1 };
    }
    return null;
  }

  // Turn a rest into a note of the given pitch, keeping its length.
  function turnIntoNote(entry, midi) {
    const note = entry.element;
    const rest = child(note, 'rest');
    if (!child(note, 'type')) {
      // A "whole bar" rest often has no written length, but a note needs one.
      const length = nameLength(number(note, 'duration', 0) / entry.divisions);
      if (!length) return false;
      insertInOrder(note, make('type', length.type));
      for (let i = 0; i < length.dots; i++) insertInOrder(note, make('dot'));
    }
    removeWithLineBreak(rest);
    note.removeAttribute('print-object'); // some rests are hidden; the new note shouldn't be
    insertInOrder(note, makePitch(midi, entry.fifths));
    return true;
  }

  // Add a note to the chord that starts with "head", the same length as the others.
  function addToChord(head, midi) {
    const source = head.element;
    const note = make('note');
    note.appendChild(make('chord'));
    note.appendChild(makePitch(midi, head.fifths));
    // Copy everything that describes the length and position, so it matches the chord.
    for (const name of ['duration', 'voice', 'type', 'dot', 'time-modification', 'stem', 'staff', 'beam']) {
      for (const c of children(source, name)) note.appendChild(c.cloneNode(true));
    }
    // Put it after the last note of the chord, on its own line like the notes around it.
    const members = chordMembersAfter(source);
    const last = members.length > 0 ? members[members.length - 1] : source;
    const lineBreak = last.previousSibling?.nodeType === Node.TEXT_NODE ? last.previousSibling.textContent : '\n';
    last.after(doc.createTextNode(lineBreak), note);
  }

  // Safety check: are the notes we find in the file at "time" the same as the ones on screen?
  function matchesScreen(here, expected) {
    const found = here.filter((n) => n.midi !== null && !n.tieStop).map((n) => n.midi);
    const sorted = (list) => [...list].sort((a, b) => a - b).join();
    return sorted(found) === sorted(expected);
  }

  return {
    // Do the notes in the file at "time" match "expected"? (Used for testing.)
    matches(time, measureStarts, expected) {
      const here = listNotes(measureStarts).filter((n) => Math.abs(n.start - time) < EPSILON);
      return matchesScreen(here, expected);
    },

    // Add or remove "midi" at "time".
    //   expected: the notes the cursor shows here (score.notesUnderCursor()). We check that
    //             we found the same notes in the file before changing anything.
    // Returns { ok: true, message } or { ok: false, message }.
    toggle(time, midi, measureStarts, expected) {
      const allNotes = listNotes(measureStarts);
      const here = allNotes.filter((n) => Math.abs(n.start - time) < EPSILON);

      // Safety check: the notes we found must be the ones on screen.
      if (!matchesScreen(here, expected)) {
        return { ok: false, message: "Couldn't match this step to the file, so nothing was changed." };
      }

      const name = noteName(midi);

      // Is the key one of the notes that start here? Then remove it.
      const match = here.find((n) => n.midi === midi && !n.tieStop);
      if (match) {
        const removed = removeNote(match, allNotes);
        return { ok: true, message: `Removed ${name}` + (removed > 1 ? ' (and the note it was tied to)' : '') };
      }

      // Still sounding from an earlier note (a tie, or a long note)? Adding it again would clash.
      const held = allNotes.find((n) => n.midi === midi && n.start < time - EPSILON && n.end > time + EPSILON);
      if (held || here.some((n) => n.midi === midi)) {
        return { ok: false, message: `${name} is still held from an earlier note. Go back to where it starts to remove it.` };
      }

      // Otherwise add it. Which staff? On a two-staff piano part, middle C and above go
      // in the top (right-hand) staff and lower notes in the bottom one.
      const starters = here.filter((n) => !n.isChordMember);
      const wantedStaff = (entry) => (entry.staves > 1 && midi < 60 ? 2 : 1);
      // Best choice first: the right staff, a note rather than a rest, the lowest voice number.
      starters.sort((a, b) =>
        (a.staff !== wantedStaff(a)) - (b.staff !== wantedStaff(b)) ||
        (a.midi === null) - (b.midi === null) ||
        Number(a.voice) - Number(b.voice));
      const target = starters[0];
      if (!target) return { ok: false, message: 'There is nothing to add to at this step.' };

      if (target.midi === null) {
        if (!turnIntoNote(target, midi)) {
          return { ok: false, message: "Couldn't add a note here (the rest has an unusual length)." };
        }
      } else {
        addToChord(target, midi);
      }
      const staffName = target.staves > 1 ? (target.staff === 1 ? ' (top staff)' : ' (bottom staff)') : '';
      return { ok: true, message: `Added ${name}${staffName}` };
    },

    // The whole song as MusicXML text, ready to save or to show again.
    // (The parts outside the song itself, like a <!-- comment --> at the top, each go on their own line.)
    get text() {
      const serializer = new XMLSerializer();
      const parts = [...doc.childNodes].map((node) => serializer.serializeToString(node));
      return ['<?xml version="1.0" encoding="UTF-8"?>', ...parts].join('\n') + '\n';
    },
  };
}

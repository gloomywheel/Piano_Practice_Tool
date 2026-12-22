// touch.js — the "loud and soft" exercises: a short tune where what counts is how hard you press.
//
// A tune is written as one note per beat, with "|" between bars (4 beats each):
//   "C4 D4 E4 F4 | G4 - C3+E3+G3 -"      "-" is a rest, "+" joins the notes of a chord
//
// There are two kinds of exercise:
//   - one hand:  every note has a number to aim for (1 to 127), and being close to it counts.
//   - two hands: only the DIFFERENCE between your hands counts: the tune's hand has to be clearly
//     louder than the other one. The numbers on the keys are just a suggestion, so it works
//     however light or heavy your piano's touch setting is.

import { parseNote } from './drill-xml.js';

const CLOSE = 15;     // one hand: this close to the number counts
const GAP = 20;       // two hands: the louder hand must be at least this much louder
const LOUD = 85;      // two hands: the suggested number for the louder hand…
const SOFT = 45;      // …and for the softer one

const average = (numbers) => numbers.reduce((a, b) => a + b, 0) / numbers.length;

// "C4 - | E4+G4 -" -> [['C4'], [], ['E4', 'G4'], []]
function parseBeats(text) {
  return text.split('|').flatMap((bar) => {
    const beats = bar.trim().split(/\s+/);
    if (beats.length !== 4) throw new Error(`Not 4 beats: "${bar}"`);
    return beats.map((beat) => (beat === '-' ? [] : beat.split('+')));
  });
}

// Turn a lesson into a list of beats:
//   { right: ['E4'], left: ['C3'], rightAim: 85, leftAim: 45, louder: 'right' }
// The lesson has "right" and/or "left" (tunes), and either
//   aim:    one number for every note, or a list with one per beat (one-hand exercises), or
//   louder: 'right' or 'left', or a list with one per bar (two-hand exercises)
export function touchBeats({ right, left, aim, louder }) {
  const rightBeats = right ? parseBeats(right) : null;
  const leftBeats = left ? parseBeats(left) : null;
  return (rightBeats ?? leftBeats).map((_, i) => {
    const loudHand = Array.isArray(louder) ? louder[Math.floor(i / 4)] : louder ?? null;
    const number = Array.isArray(aim) ? aim[i] : aim;
    return {
      right: rightBeats?.[i] ?? [],
      left: leftBeats?.[i] ?? [],
      rightAim: loudHand ? (loudHand === 'right' ? LOUD : SOFT) : number,
      leftAim: loudHand ? (loudHand === 'left' ? LOUD : SOFT) : number,
      louder: loudHand,
    };
  });
}

// ---------- The music ----------

const dynamicName = (aim) => (aim <= 55 ? 'p' : aim <= 75 ? 'mf' : 'f');

function staffXml(beats, hand, staff) {
  let written = null; // the last p, mf or f we wrote on this staff
  return (bar) => bar.map((beat) => {
    const notes = beat[hand];
    const where = `<voice>${staff === 2 ? 5 : 1}</voice><type>quarter</type><staff>${staff}</staff>`;
    if (notes.length === 0) return `<note><rest/><duration>1</duration>${where}</note>`;
    const name = dynamicName(beat[`${hand}Aim`]);
    const mark = name === written ? ''
      : `<direction placement="below"><direction-type><dynamics><${name}/></dynamics></direction-type><staff>${staff}</staff></direction>`;
    written = name;
    return mark + notes.map((note, i) => {
      const { step, octave } = parseNote(note);
      return `<note>${i > 0 ? '<chord/>' : ''}<pitch><step>${step}</step><octave>${octave}</octave></pitch>` +
        `<duration>1</duration>${where}</note>`;
    }).join('');
  }).join('');
}

export function touchXml(title, lesson) {
  const beats = touchBeats(lesson);
  const hands = ['right', 'left'].filter((hand) => lesson[hand]);
  const clefs = { right: '<sign>G</sign><line>2</line>', left: '<sign>F</sign><line>4</line>' };
  const staves = hands.map((hand, i) => staffXml(beats, hand, i + 1));

  let measures = '';
  for (let i = 0; i < beats.length; i += 4) {
    measures += `<measure number="${i / 4 + 1}">`;
    if (i === 0) {
      measures += '<attributes><divisions>1</divisions><key><fifths>0</fifths></key>' +
        '<time><beats>4</beats><beat-type>4</beat-type></time>' +
        (hands.length > 1 ? '<staves>2</staves>' : '') +
        hands.map((hand, n) => `<clef number="${n + 1}">${clefs[hand]}</clef>`).join('') + '</attributes>';
    }
    measures += staves.map((bar) => bar(beats.slice(i, i + 4))).join('<backup><duration>4</duration></backup>');
    if (i + 4 >= beats.length) measures += '<barline location="right"><bar-style>light-heavy</bar-style></barline>';
    measures += '</measure>\n';
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
<work><work-title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</work-title></work>
<part-list><score-part id="P1"><part-name print-object="no">Piano</part-name></score-part></part-list>
<part id="P1">
${measures}</part>
</score-partwise>
`;
}

// ---------- Listening to how you play it ----------

export function createTouchRun(lesson) {
  // Beats where nothing is played are skipped by wait mode, so leave them out here too.
  // "time" is in whole notes from the start, like everywhere else in the app.
  const steps = touchBeats(lesson)
    .map((beat, i) => ({ ...beat, time: i / 4 }))
    .filter((beat) => beat.right.length + beat.left.length > 0);
  const twoHands = Boolean(lesson.louder);

  let index = 0;
  let played = new Map();                // this beat: key -> how hard you pressed it
  const last = { right: null, left: null }; // how hard each hand played most recently
  const all = { loud: [], soft: [] };    // two hands: every beat's level for the louder and softer hand
  let tooLoud = 0;                       // one hand: beats that were over or under the number
  let tooSoft = 0;
  let good = 0;
  let judged = 0;
  let verdict = null;                    // { ok, text } about the last beat

  const midi = (names) => names.map((name) => parseNote(name).midi);

  function finishBeat() {
    const step = steps[index++];
    for (const hand of ['right', 'left']) {
      const levels = midi(step[hand]).map((note) => played.get(note)).filter((v) => v !== undefined);
      if (levels.length > 0) last[hand] = Math.round(average(levels));
    }
    const heard = played.size > 0; // computer keys can't tell how hard you press
    played = new Map();
    if (!heard) return;

    if (!twoHands) {
      const hand = step.right.length ? 'right' : 'left';
      const off = last[hand] - step[`${hand}Aim`];
      const ok = Math.abs(off) <= CLOSE;
      if (off > CLOSE) tooLoud++;
      if (off < -CLOSE) tooSoft++;
      verdict = { ok, text: `${last[hand]}, aim ${step[`${hand}Aim`]}: ${ok ? '✓' : off > 0 ? 'too loud' : 'too soft'}` };
    } else {
      // When one hand rests, compare with what it played last.
      const softHand = step.louder === 'right' ? 'left' : 'right';
      if (last[step.louder] === null || last[softHand] === null) return;
      const gap = last[step.louder] - last[softHand];
      if (step[step.louder].length) all.loud.push(last[step.louder]);
      if (step[softHand].length) all.soft.push(last[softHand]);
      const ok = gap >= GAP;
      verdict = {
        ok,
        text: ok ? `${step.louder} hand louder by ${gap} ✓`
          : gap > 0 ? `${step.louder} hand only ${gap} louder (needs ${GAP})`
            : gap === 0 ? 'both hands the same' : `${softHand} hand is louder, by ${-gap}`,
      };
    }
    judged++;
    if (verdict.ok) good++;
  }

  return {
    // How hard to press a key at a moment in the tune (for the numbers on the keys).
    aimAt(time, note) {
      const step = steps.find((s) => Math.abs(s.time - time) < 1e-3);
      if (!step) return null;
      if (midi(step.right).includes(note)) return step.rightAim;
      if (midi(step.left).includes(note)) return step.leftAim;
      return null;
    },

    // A right note. "stepFinished": it was the last one needed for this beat.
    noteOn(note, velocity, stepFinished) {
      if (velocity !== undefined && !played.has(note)) played.set(note, velocity);
      if (stepFinished) finishBeat();
    },

    get finished() { return index >= steps.length; },
    get position() { return `${Math.min(index + 1, steps.length)} of ${steps.length}`; },
    get goal() {
      const step = steps[Math.min(index, steps.length - 1)];
      return twoHands ? `${step.louder} hand LOUD, ${step.louder === 'right' ? 'left' : 'right'} hand soft`
        : 'press as hard as the number on the key';
    },
    get judged() { return judged; },
    get good() { return good; },

    // A little bar for each hand showing how hard it last played, and how that beat went.
    get meterHtml() {
      const hands = ['left', 'right'].filter((hand) => lesson[hand]);
      return hands.map((hand) =>
        `<span class="touch-meter">${hand === 'left' ? 'Left' : 'Right'}
          <span class="track"><i style="width: ${(100 * (last[hand] ?? 0)) / 127}%"></i></span>
          <b>${last[hand] ?? '–'}</b></span>`).join('') +
        (verdict ? `<span class="${verdict.ok ? 'good' : 'bad'}">${verdict.text}</span>` : '');
    },

    // Advice for the results screen.
    get summary() {
      if (!twoHands) {
        if (tooLoud > tooSoft) return `Mostly too loud when you missed (${tooLoud} times). Let the keys sink more slowly.`;
        if (tooSoft > tooLoud) return `Mostly too soft when you missed (${tooSoft} times). Let more of your arm's weight drop into the keys.`;
        return tooLoud ? 'You missed a few on both sides: go slower and check each number first.' : 'Every note was close to its number!';
      }
      const loud = Math.round(average(all.loud));
      const soft = Math.round(average(all.soft));
      const text = `On average: loud hand ${loud}, soft hand ${soft} (${loud - soft} apart). `;
      if (good === judged) return `${text}Your hands were clearly different every time!`;
      return text + (soft > 60 ? 'Work on the soft hand: stay close to the keys and barely press.'
        : 'Your soft hand is nicely soft: now let the loud hand sing out more.');
    },
  };
}

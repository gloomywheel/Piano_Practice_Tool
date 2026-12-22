// input.js — where notes come from: the real piano (Web MIDI) or the computer keyboard.
// Both sources call the same two functions, onNoteOn(note) and onNoteOff(note),
// so the rest of the app never needs to know which one you used.
//
// Both also pass along event.timeStamp: the exact moment (in milliseconds, on the same
// clock as performance.now()) that the browser received the note. Tempo mode uses it
// to score timing more accurately than "whenever our code got round to it".
//
// The real piano also passes along the velocity: how hard you played, 1 to 127.
// Computer keys can't tell, so they leave it out.

// ---------- Real piano, via Web MIDI ----------

export async function startMidiInput(onNoteOn, onNoteOff, onStatus, onPedal) {
  if (!navigator.requestMIDIAccess) {
    onStatus('This browser has no Web MIDI. Use Chrome. Computer keys still work.');
    return;
  }

  try {
    const midiAccess = await navigator.requestMIDIAccess();

    function connectInputs() {
      const inputs = [...midiAccess.inputs.values()];
      if (inputs.length === 0) {
        onStatus('No piano found. Play with the computer keyboard (A S D F…).');
        return;
      }
      for (const input of inputs) {
        input.onmidimessage = (event) => {
          const [status, note, velocity] = event.data;
          const command = status & 0xf0;
          if (command === 0x90 && velocity > 0) onNoteOn(note, event.timeStamp, velocity);
          else if (command === 0x80 || (command === 0x90 && velocity === 0)) onNoteOff(note);
          // Control number 64 is the sustain pedal: 64 or more = down.
          else if (command === 0xb0 && note === 64) onPedal(velocity >= 64, event.timeStamp);
          // Everything else (active sensing…) is ignored for now.
        };
      }
      onStatus('MIDI: ' + inputs.map((input) => input.name).join(', '));
    }

    connectInputs();
    midiAccess.onstatechange = connectInputs; // piano plugged in or out
  } catch (error) {
    onStatus(`MIDI not available (${error.message}). Computer keys still work.`);
  }
}

// ---------- Computer keyboard, for testing without the piano ----------

// The middle row of letters is the white keys, the row above is the black keys,
// laid out like a real piano:
//
//    W E   T Y U   O P
//   A S D F G H J K L ;
//
// The numbers are steps up from the current C (0 = C, 1 = C#, 2 = D, …).
const KEY_TO_STEP = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7,
  KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16,
};

export function startComputerKeyboardInput(onNoteOn, onNoteOff, onOctaveChange) {
  let baseNote = 60; // "A" plays middle C to start with
  const heldKeys = new Map(); // which computer key is holding which note

  onOctaveChange(baseNote);

  window.addEventListener('keydown', (event) => {
    // Holding a key down makes the computer repeat it. A piano doesn't, so skip repeats.
    if (event.repeat) return;

    // Z and X move the whole range down or up an octave.
    if (event.code === 'KeyZ' && baseNote > 24) { baseNote -= 12; onOctaveChange(baseNote); return; }
    if (event.code === 'KeyX' && baseNote < 96) { baseNote += 12; onOctaveChange(baseNote); return; }

    const step = KEY_TO_STEP[event.code];
    if (step === undefined) return; // not one of our keys

    const note = baseNote + step;
    heldKeys.set(event.code, note);
    onNoteOn(note, event.timeStamp);
  });

  window.addEventListener('keyup', (event) => {
    // Release the note this key started, even if the octave changed in between.
    const note = heldKeys.get(event.code);
    if (note === undefined) return;
    heldKeys.delete(event.code);
    onNoteOff(note);
  });

  // If you switch windows while holding a key, the browser never sees the key go up.
  // So when the page loses focus, let go of everything.
  window.addEventListener('blur', () => {
    for (const note of heldKeys.values()) onNoteOff(note);
    heldKeys.clear();
  });
}

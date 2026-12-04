// midi-test.js
// Step 1: ask Chrome for MIDI access, list the MIDI input devices,
// and print every note played on them.

// Grab the three page elements we write into.
const statusEl = document.getElementById('status');
const devicesEl = document.getElementById('devices');
const logEl = document.getElementById('log');

// MIDI numbers each note 0-127. Middle C is 60. 12 numbers = one octave.
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function noteName(midiNumber) {
  const octave = Math.floor(midiNumber / 12) - 1; // so that 60 -> octave 4 ("C4")
  return NOTE_NAMES[midiNumber % 12] + octave;
}

// Add one line to the top of the log, keeping only the newest 50 lines.
function log(text) {
  const line = document.createElement('div');
  line.textContent = text;
  logEl.prepend(line);
  while (logEl.children.length > 50) {
    logEl.lastChild.remove();
  }
}

// Chrome calls this every time the piano sends a MIDI message.
// A message is a few bytes: [status, data1, data2].
function handleMidiMessage(event) {
  const [status, data1, data2] = event.data;
  const command = status & 0xf0; // top half of the status byte: what kind of message

  if (command === 0x90 && data2 > 0) {
    // "Note on": data1 = which key, data2 = how hard (velocity, 1-127)
    log(`Note ON   ${noteName(data1).padEnd(4)} (MIDI ${data1}), velocity ${data2}`);
  } else if (command === 0x80 || (command === 0x90 && data2 === 0)) {
    // "Note off". Many keyboards send "note on with velocity 0" instead, so we treat both the same.
    log(`Note OFF  ${noteName(data1).padEnd(4)} (MIDI ${data1})`);
  } else if (command === 0xb0 && data1 === 64) {
    // Control change 64 is the sustain pedal.
    log(`Sustain pedal ${data2 >= 64 ? 'DOWN' : 'UP'}`);
  } else if (status !== 0xfe && status !== 0xf8) {
    // Anything else, shown as raw numbers so we can learn what it is.
    // 0xFE ("active sensing") and 0xF8 ("clock") are skipped: some pianos send them
    // several times a second, which would flood the log.
    log(`Other message: ${[...event.data].join(' ')}`);
  }
}

// Show the current list of input devices and start listening to each one.
function refreshDevices(midiAccess) {
  devicesEl.innerHTML = '';
  const inputs = [...midiAccess.inputs.values()];

  if (inputs.length === 0) {
    devicesEl.innerHTML = '<li>No MIDI inputs found. Is the piano switched on and plugged in?</li>';
    return;
  }

  for (const input of inputs) {
    const item = document.createElement('li');
    item.textContent = `${input.name} (maker: ${input.manufacturer || 'unknown'}) – ${input.state}`;
    devicesEl.appendChild(item);
    input.onmidimessage = handleMidiMessage; // setting this also opens the connection
  }
}

async function start() {
  if (!navigator.requestMIDIAccess) {
    statusEl.textContent = 'This browser does not support Web MIDI. Please use Chrome.';
    return;
  }

  try {
    // Chrome shows a permission prompt here. "await" pauses until you answer it.
    const midiAccess = await navigator.requestMIDIAccess();
    statusEl.textContent = 'MIDI access granted. Play some notes!';
    refreshDevices(midiAccess);

    // If you plug the piano in or out while the page is open, update the list.
    midiAccess.onstatechange = () => refreshDevices(midiAccess);
  } catch (error) {
    statusEl.textContent = `MIDI access was refused or failed: ${error.message}`;
  }
}

start();

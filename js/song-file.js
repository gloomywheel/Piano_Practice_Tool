// song-file.js — saving your edits back into the song's file on your computer.
//
// A web page normally can't change files on your computer. Chrome has a feature
// (the "File System Access API") that lets a page ask you for a file once and then
// save into it. Chrome only shows these questions right after you click something,
// which is why the Edit button asks before you play the key, not after.
//
// A "handle" is Chrome's ticket for one file. We keep it, so later saves don't ask again.

// The kinds of file the pickers offer.
const MUSICXML_FILES = [{
  description: 'MusicXML',
  accept: { 'application/vnd.recordare.musicxml+xml': ['.musicxml', '.xml', '.mxl'] },
}];
const SAVE_TYPES = [{
  description: 'MusicXML',
  accept: { 'application/vnd.recordare.musicxml+xml': ['.musicxml'] },
}];

// Chrome and Edge have this feature; Firefox and Safari don't.
export const canSaveFiles = 'showSaveFilePicker' in window;

// "Open song…": pick a file and keep its handle, so edits can be saved into it.
// Returns { file, handle }, or null if you closed the picker.
export async function openSongFile() {
  try {
    const [handle] = await window.showOpenFilePicker({ types: MUSICXML_FILES, id: 'songs' });
    return { file: await handle.getFile(), handle };
  } catch (error) {
    if (error.name === 'AbortError') return null; // you pressed Cancel
    throw error;
  }
}

// Make sure we're allowed to save. Must be called from a click.
//   - If the song came from a file you opened, Chrome asks "allow this site to edit the file?"
//     (only once per visit).
//   - If it came from the Examples menu, the page doesn't know where the file is on your
//     computer, so you pick it in a "Save as" window (choose the same file in the songs folder).
// Returns a handle we can save into, or null if you said no.
export async function getSaveHandle(handle, suggestedName) {
  try {
    if (!handle) {
      return await window.showSaveFilePicker({ suggestedName, types: SAVE_TYPES, id: 'songs' });
    }
    if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') return handle;
    return await handle.requestPermission({ mode: 'readwrite' }) === 'granted' ? handle : null;
  } catch (error) {
    if (error.name === 'AbortError') return null;
    throw error;
  }
}

// Replace the file's contents with "text".
export async function saveSongFile(handle, text) {
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close(); // the file only changes on disk when it's closed
}

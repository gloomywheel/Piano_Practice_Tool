// progress.js — remembers your progress between visits.
//
// It's kept in the browser's "localStorage": a small storage box that each website gets,
// which survives closing Chrome. It belongs to this computer and this address
// (http://localhost:8000), so your laptop keeps its own separate progress.
// To move it between computers, save it to a file (exportText) and load that file on the
// other one (importText). Loading combines the two: you keep the best of each.
//
// What's saved looks like this:
//   {
//     lessons: { "treble-lines": { done: true, best: 92, bestSecondsPerNote: 2.4 } },
//     songs:   { "song-minuet-rh": { bestTempo: 84 } },
//     days:    { "2026-12-13": 34 },   // minutes practised on each day
//   }

const STORAGE_KEY = 'piano-practice-progress';

// A date as "2026-12-13", using your computer's own time zone.
function dayKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

// Combine two saved progresses, keeping the best of each: a lesson is done if it's done in
// either, the higher score, the faster time, the higher tempo, and the more minutes on a day.
// (Minutes take the higher number, not the sum, so loading the same file twice changes nothing.)
function merge(mine, theirs) {
  for (const [id, entry] of Object.entries(theirs.lessons)) {
    if (!isObject(entry)) continue;
    const own = mine.lessons[id] ?? { done: false };
    own.done = Boolean(own.done || entry.done);
    if (isNumber(entry.best)) own.best = Math.max(own.best ?? 0, entry.best);
    if (isNumber(entry.bestSecondsPerNote)) {
      own.bestSecondsPerNote = Math.min(own.bestSecondsPerNote ?? Infinity, entry.bestSecondsPerNote);
    }
    mine.lessons[id] = own;
  }
  for (const [id, entry] of Object.entries(theirs.songs)) {
    if (!isObject(entry) || !isNumber(entry.bestTempo)) continue;
    mine.songs[id] = { ...mine.songs[id], bestTempo: Math.max(mine.songs[id]?.bestTempo ?? 0, entry.bestTempo) };
  }
  for (const [day, minutes] of Object.entries(theirs.days)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && isNumber(minutes)) mine.days[day] = Math.max(mine.days[day] ?? 0, minutes);
  }
}

export function createProgress(storage = window.localStorage) {
  let data = read();
  let lastCountedMinute = null; // so each minute of practice is only counted once

  function read() {
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY));
      if (saved && typeof saved === 'object') {
        return { lessons: saved.lessons ?? {}, songs: saved.songs ?? {}, days: saved.days ?? {} };
      }
    } catch {
      // Unreadable (shouldn't happen): start fresh rather than break the app.
    }
    return { lessons: {}, songs: {}, days: {} };
  }

  function save() {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  return {
    // Call this for every note you play. A minute counts as practice if you played
    // at least one note in it, so leaving the app open on its own doesn't count.
    notePlayed(now = new Date()) {
      const minute = Math.floor(now.getTime() / 60000);
      if (minute === lastCountedMinute) return;
      lastCountedMinute = minute;
      const day = dayKey(now);
      data.days[day] = (data.days[day] ?? 0) + 1;
      save();
    },

    // Save how a lesson went. Returns { passed, newBest }.
    // "accuracy" is a percentage: notes you got right the first time, without a hint.
    recordLesson(id, { accuracy, secondsPerNote, passMark }) {
      const entry = data.lessons[id] ?? { done: false, best: 0 };
      const passed = accuracy >= passMark;
      const newBest = accuracy > entry.best;
      if (newBest) entry.best = accuracy;
      if (passed && (entry.bestSecondsPerNote == null || secondsPerNote < entry.bestSecondsPerNote)) {
        entry.bestSecondsPerNote = secondsPerNote;
      }
      entry.done = entry.done || passed;
      data.lessons[id] = entry;
      save();
      return { passed, newBest };
    },

    // Tick a lesson that has no score (an explanation card you've read).
    markDone(id) {
      data.lessons[id] = { ...data.lessons[id], done: true };
      save();
    },

    // A tempo-mode run of a song: remember the fastest speed you managed with enough notes on time.
    // Returns { newBest }.
    recordTempo(id, { bpm, accuracy, passMark }) {
      const entry = data.songs[id] ?? {};
      const newBest = accuracy >= passMark && bpm > (entry.bestTempo ?? 0);
      if (newBest) {
        entry.bestTempo = bpm;
        data.songs[id] = entry;
        save();
      }
      return { newBest };
    },

    song(id) {
      return data.songs[id] ?? null;
    },

    lesson(id) {
      return data.lessons[id] ?? null;
    },

    // Your progress as the text of a file, to save and load on another computer.
    exportText(now = new Date()) {
      return JSON.stringify({ app: 'piano-practice', saved: now.toISOString(), ...data }, null, 2);
    },

    // Load progress saved by exportText and combine it with what's here.
    // Throws an Error with a message for you if the file isn't a progress file.
    importText(text) {
      let theirs;
      try {
        theirs = JSON.parse(text);
      } catch {
        throw new Error('That file isn\'t a progress file (it can\'t be read).');
      }
      if (!isObject(theirs) || theirs.app !== 'piano-practice') {
        throw new Error('That file isn\'t a progress file saved by this app.');
      }
      merge(data, {
        lessons: isObject(theirs.lessons) ? theirs.lessons : {},
        songs: isObject(theirs.songs) ? theirs.songs : {},
        days: isObject(theirs.days) ? theirs.days : {},
      });
      save();
    },

    lessonsDone() {
      return Object.values(data.lessons).filter((entry) => entry.done).length;
    },

    minutesToday(now = new Date()) {
      return data.days[dayKey(now)] ?? 0;
    },

    // How many days in a row you've practised, counting back from today.
    // If you haven't practised yet today, yesterday's streak still counts (it isn't broken yet).
    streak(now = new Date()) {
      const day = new Date(now);
      if (!data.days[dayKey(day)]) day.setDate(day.getDate() - 1);
      let count = 0;
      while (data.days[dayKey(day)]) {
        count++;
        day.setDate(day.getDate() - 1);
      }
      return count;
    },
  };
}

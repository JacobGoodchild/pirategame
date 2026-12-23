// Saving to the phone. Everything goes through here, and it saves straight away.
// Other sites under the same github.io address share this storage, hence the prefix.
const KEY = 'pirate-game:save';

const blank = () => ({
  screen: 'home', // home | setup | fill | play
  draft: null, // names (and grids, in phone mode) before a game starts
  game: null,
  revealed: false, // phone mode, ended early: have all the grids been turned over?
  lastNames: [],
  tally: {}, // finished games: { gameId: [winning names] }
  sound: false,
  awake: true,
});

export let data = blank();
let lastSaved = null;
export let saveFailed = false;

export function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    lastSaved = text;
    if (text) data = { ...blank(), ...JSON.parse(text) };
  } catch (err) {
    console.error('Could not load the saved game', err);
    data = blank();
    // Keep the unreadable save rather than overwriting it.
    try { if (text) localStorage.setItem(`${KEY}:unreadable`, text); } catch { /* storage is off */ }
  }
}

export function save() {
  try {
    lastSaved = JSON.stringify(data);
    localStorage.setItem(KEY, lastSaved);
    saveFailed = false;
  } catch (err) {
    console.error('Could not save', err);
    saveFailed = true;
  }
}

/** Has another tab saved something newer than what this one is showing? */
export function changedElsewhere() {
  try { return localStorage.getItem(KEY) !== lastSaved; } catch { return false; }
}

// Ties it together: listens for taps, changes the game, saves, redraws.
import * as R from './rules.js';
import * as V from './views.js';
import { data, load, save, saveFailed, changedElsewhere } from './store.js';
import { startOffline } from './offline.js';
import { keepAwake, sound } from './extras.js';

const app = document.getElementById('app');
const dialog = document.getElementById('sheet');
const toastBox = document.getElementById('toast');
const announcer = document.getElementById('announce');

// Things that are deliberately NOT saved. Most importantly `secret`: whose grid is
// on show. A refresh therefore always lands on a "pass the phone" screen or the board.
const fresh = () => ({
  secret: null, // { player, step: 'pass' | 'show' | 'back' }
  fillShown: false, // is the grid being filled in on show?
  brush: null, // item being placed
  selected: null, // square picked up while filling in
  choice: null, // square tapped for a Choose, not yet confirmed
  tab: 0, // whose board is showing, with 3+ players
});
let ui = fresh();
let lastGameTap = 0;
let updateWaiting = false;

/* ---------- Drawing ---------- */

function currentView() {
  if (data.screen === 'setup' && data.draft) return V.setup();
  if (data.screen === 'fill' && data.draft?.grids) {
    const { names, filling } = data.draft;
    if (ui.fillShown) return V.fillGrid(ui);
    return V.passTo(names[filling], filling, {
      doing: 'It’s time to fill in your secret grid.',
      button: `I’m ${V.esc(names[filling])}, show it`,
      act: 'fill-show',
      extra: '<button class="plain" data-do="home">Home</button>',
    });
  }
  if (data.screen === 'play' && data.game) {
    if (!ui.secret) return V.play(ui);
    const { player, step } = ui.secret;
    if (step === 'show') return V.secretGrid(data.game, player, ui);
    if (step === 'back') return V.passBack(data.game, player);
    return V.passTo(data.game.names[player], player, {
      doing: 'You’re about to see your own grid.',
      button: `I’m ${V.esc(data.game.names[player])}, show it`,
      act: 'secret-show',
      extra: '<button class="plain" data-do="secret-close">Never mind</button>',
    });
  }
  return V.home();
}

let shownView = '';
function render() {
  const oldGold = [...app.querySelectorAll('[data-gold]')].map((el) => el.textContent);
  const oldRound = app.querySelector('.called')?.dataset.round;
  const focused = app.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  app.innerHTML = currentView();

  // A new screen starts at the top; the same screen stays where it was scrolled to.
  const view = [data.screen, ui.fillShown, ui.secret?.step, data.game?.now.round, data.game?.now.phase === 'over'].join();
  if (view !== shownView) window.scrollTo(0, 0);
  shownView = view;

  // Only play the entrance animation when the square is new, not on every redraw.
  const called = app.querySelector('.called');
  if (called && called.dataset.round !== oldRound) app.classList.add('new-square');
  else app.classList.remove('new-square');
  app.querySelectorAll('[data-gold]').forEach((el, i) => {
    if (oldGold[i] !== undefined && oldGold[i] !== el.textContent) el.classList.add('changed');
  });
  // Put keyboard focus back on the same button after redrawing.
  if (focused?.do) {
    const match = Object.entries(focused).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
    app.querySelector(match)?.focus({ preventScroll: true });
  }
  if (saveFailed) toast('This browser isn’t letting the game save. Don’t close or refresh the page.', 8000);
  keepAwake(data.screen === 'play' && data.game?.now.phase !== 'over');
  reloadIfWaiting();
}

const saveAndRender = () => { save(); render(); };

let toastTimer;
function toast(text, ms = 2600) {
  toastBox.textContent = text;
  toastBox.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove('show'), ms);
}

function openSheet(name, options) {
  dialog.innerHTML = V.sheets[name](options);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
const closeSheet = () => { if (dialog.open) dialog.close(); };
dialog.addEventListener('click', (e) => { if (e.target === dialog) closeSheet(); });
dialog.addEventListener('close', () => reloadIfWaiting());

/* ---------- Playing ---------- */

function gameAction(action) {
  // The next question can appear right under the finger that answered the last
  // one, so ignore a second tap that comes too quickly to be meant.
  if (performance.now() - lastGameTap < 350) return false;
  const g = data.game;
  const logBefore = g.log.length;
  if (!R.act(g, action)) return false;
  lastGameTap = performance.now();
  ui.choice = null;
  const news = g.log.slice(logBefore).map((l) => l.text).join(' ');
  if (g.now.phase === 'over') recordResult(g);
  announcer.textContent = `${action.type === 'call' ? `${R.squareName(g.now.square)}. ` : ''}${news}`;
  makeNoise(action, news, g);
  return true;
}

function makeNoise(action, news, g) {
  if (g.now.phase === 'over') sound('win');
  else if (/robs|Kill hits|Skull hits|Boom/.test(news)) sound('hit');
  else if (/blocks|bounces|banks|doubles|picks up/.test(news)) sound('good');
  else if (action.type === 'call') sound('call');
  else sound('coin');
}

// Stored by game, so undoing the last square and finishing again only counts once.
const recordResult = (g) => { data.tally[g.id] = R.winners(g).map((p) => g.names[p]); };

function startDraft(mode) {
  const names = data.lastNames.length >= 2 ? [...data.lastNames] : ['', ''];
  data.draft = { mode, names };
  data.screen = 'setup';
  ui = fresh();
  saveAndRender();
}

function startGame(grids = null) {
  const { mode, names } = data.draft;
  data.game = R.newGame({ mode, names, grids });
  data.draft = null;
  data.revealed = false;
  data.screen = 'play';
  ui = fresh();
  saveAndRender();
}

function submitSetup() {
  const typed = data.draft.names.map((n) => n.trim());
  const names = typed.map((n, i) => n || `Player ${i + 1}`);
  if (new Set(names.map((n) => n.toLowerCase())).size < names.length) {
    document.getElementById('setup-error').textContent = 'Two players have the same name. Change one so you can tell them apart.';
    return;
  }
  document.activeElement?.blur();
  data.lastNames = typed;
  data.draft.names = names;
  if (data.draft.mode === 'paper') return startGame();
  Object.assign(data.draft, { grids: names.map(R.emptyGrid), filling: 0 });
  data.screen = 'fill';
  ui = fresh();
  saveAndRender();
}

/** Tapping a square while filling in: place, pick up, or swap. */
function placeAt(sq) {
  const grid = data.draft.grids[data.draft.filling];
  if (ui.brush) {
    grid[sq] = ui.brush; // whatever was here goes back in the tray
    if (R.leftToPlace(grid)[ui.brush] <= 0) ui.brush = null;
  } else if (ui.selected === null) {
    ui.selected = sq;
  } else {
    [grid[sq], grid[ui.selected]] = [grid[ui.selected], grid[sq]];
    ui.selected = null;
  }
}

/* ---------- What each button does ---------- */

const wipeWarning = (mode) => ({
  title: 'Start a new game?',
  text: 'You’ve got a game on the go. It will be wiped once the new one starts.',
  yes: 'Yes, new game',
  no: 'Keep my game',
  act: 'setup-confirmed',
  args: { mode },
});

const actions = {
  home() { closeSheet(); data.screen = 'home'; ui = fresh(); saveAndRender(); },
  resume() { data.screen = 'play'; ui = fresh(); saveAndRender(); },
  'resume-fill'() { data.screen = 'fill'; ui = fresh(); saveAndRender(); },
  setup({ mode }) { if (V.inProgress()) openSheet('confirm', wipeWarning(mode)); else startDraft(mode); },
  'setup-confirmed'({ mode }) { closeSheet(); startDraft(mode); },
  'new-game'() { actions.setup({ mode: data.game.mode }); },
  again() { startDraft(data.game.mode); },
  'add-player'() {
    data.draft.names.push('');
    saveAndRender();
    document.getElementById(`name${data.draft.names.length - 1}`).focus();
  },
  'remove-player'({ i }) { data.draft.names.splice(Number(i), 1); saveAndRender(); },
  'clear-tally'() {
    openSheet('confirm', { title: 'Clear the tally?', text: 'This forgets who won your earlier games.', yes: 'Clear it', act: 'clear-tally-confirmed' });
  },
  'clear-tally-confirmed'() { closeSheet(); data.tally = {}; saveAndRender(); },

  // Filling in grids
  'fill-show'() { ui.fillShown = true; render(); },
  brush({ item }) {
    const grid = data.draft.grids[data.draft.filling];
    if (ui.selected !== null && !grid[ui.selected]) { // square first, then item
      grid[ui.selected] = item;
      ui.selected = null;
    } else {
      ui.brush = ui.brush === item ? null : item;
      ui.selected = null;
    }
    saveAndRender();
  },
  place({ sq }) { placeAt(Number(sq)); saveAndRender(); },
  'take-off'() { data.draft.grids[data.draft.filling][ui.selected] = null; ui.selected = null; saveAndRender(); },
  'fill-rest'() {
    const d = data.draft;
    d.grids[d.filling] = R.fillRest(d.grids[d.filling]);
    Object.assign(ui, { brush: null, selected: null });
    saveAndRender();
  },
  'clear-grid'() {
    openSheet('confirm', { title: 'Clear your grid?', text: 'Everything you’ve placed goes back.', yes: 'Clear it', act: 'clear-grid-confirmed' });
  },
  'clear-grid-confirmed'() {
    closeSheet();
    data.draft.grids[data.draft.filling] = R.emptyGrid();
    Object.assign(ui, { brush: null, selected: null });
    saveAndRender();
  },
  'fill-done'() {
    const d = data.draft;
    if (!R.isCompleteGrid(d.grids[d.filling])) return;
    ui = fresh(); // hides the grid
    if (d.filling + 1 < d.names.length) { d.filling++; saveAndRender(); } else startGame(d.grids);
  },

  // Playing
  call() { if (gameAction({ type: 'call' })) saveAndRender(); },
  choice({ sq }) { ui.choice = Number(sq); render(); },
  'call-choice'() { if (gameAction({ type: 'call', square: ui.choice })) saveAndRender(); },
  enter({ item }) {
    const { player } = data.game.now.prompt;
    if (R.leftForPlayer(data.game, player)[item] <= 0) {
      const name = V.esc(data.game.names[player]);
      const { count, label } = R.ITEM[item];
      return openSheet('confirm', {
        title: 'Are you sure?',
        text: `${name} has already had ${count === 1 ? `their ${label}` : `all ${count} of their ${label}s`}. If an earlier tap was wrong you can undo back to it, or use this anyway.`,
        yes: `${name} really has ${label}`, no: 'Go back', act: 'enter-confirmed', args: { item },
      });
    }
    if (gameAction({ type: 'enter', item })) saveAndRender();
  },
  'enter-confirmed'({ item }) { closeSheet(); if (gameAction({ type: 'enter', item })) saveAndRender(); },
  target({ p }) { if (gameAction({ type: 'target', player: Number(p) })) saveAndRender(); },
  defend({ with: choice }) { if (gameAction({ type: 'defend', with: choice })) saveAndRender(); },
  undo() {
    if (data.revealed) return;
    const wasOver = data.game.now.phase === 'over';
    const undone = R.undo(data.game);
    if (undone === null) return;
    if (wasOver) delete data.tally[data.game.id];
    ui.choice = null;
    lastGameTap = 0;
    saveAndRender();
    toast(`Undone: ${undone}`);
    announcer.textContent = `Undone: ${undone}`;
  },
  'find-board'() { app.querySelector('.board').scrollIntoView({ behavior: 'smooth', block: 'end' }); },
  tab({ p }) { ui.tab = Number(p); render(); },
  finish() { if (gameAction({ type: 'finish' })) saveAndRender(); },
  'ask-finish'() {
    openSheet('confirm', { title: 'End the game now?', text: 'The scores so far will count. You can still change your mind afterwards.', yes: 'End the game', no: 'Keep playing', act: 'finish-confirmed' });
  },
  'finish-confirmed'() { closeSheet(); actions.finish(); },
  'reveal-all'() {
    openSheet('confirm', { title: 'Turn over all the grids?', text: 'Everyone will see everything, so this game can’t be carried on.', yes: 'Turn them over', act: 'reveal-confirmed' });
  },
  'reveal-confirmed'() { closeSheet(); data.revealed = true; saveAndRender(); },

  // Looking at your own grid
  'peek-menu'() { openSheet('peek'); },
  peek({ p }) { closeSheet(); ui.choice = null; ui.secret = { player: Number(p), step: 'pass' }; render(); },
  'secret-show'() { ui.secret.step = 'show'; render(); },
  'secret-hide'() { ui.choice = null; ui.secret.step = 'back'; render(); },
  'secret-call'() {
    if (!gameAction({ type: 'call', square: ui.choice })) return;
    ui.secret.step = 'back';
    saveAndRender();
  },
  'secret-close'() { ui.secret = null; render(); },

  // Sheets
  menu() { openSheet('menu'); },
  rules() { openSheet('rules'); },
  log() { openSheet('log'); },
  close() { closeSheet(); },
};

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-do]');
  if (!button || button.disabled) return;
  const { do: name, ...args } = button.dataset;
  toastBox.classList.remove('show');
  actions[name](args);
});

document.addEventListener('submit', (e) => { e.preventDefault(); submitSetup(); });
document.addEventListener('input', (e) => {
  const { name } = e.target.dataset;
  if (name !== undefined) { data.draft.names[name] = e.target.value; save(); }
});
document.addEventListener('change', (e) => {
  const { setting } = e.target.dataset;
  if (!setting) return;
  data[setting] = e.target.checked;
  saveAndRender();
  if (setting === 'sound') sound('coin');
});

// Swipe the board sideways to flick between players.
let swipeFrom = null;
document.addEventListener('touchstart', (e) => {
  swipeFrom = e.target.closest('.swipe') ? [e.touches[0].clientX, e.touches[0].clientY] : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!swipeFrom || !data.game) return;
  const dx = e.changedTouches[0].clientX - swipeFrom[0];
  const dy = e.changedTouches[0].clientY - swipeFrom[1];
  if (Math.abs(dx) < 60 || Math.abs(dy) > 40) return;
  const n = data.game.names.length;
  ui.tab = (ui.tab + (dx < 0 ? 1 : n - 1)) % n;
  render();
}, { passive: true });

/* ---------- Staying safe and up to date ---------- */

/** Put any secret grid away, e.g. when the phone locks or someone switches app. */
function hideSecrets() {
  if (ui.secret?.step === 'show' || ui.fillShown) {
    closeSheet();
    if (ui.secret) ui.secret.step = 'pass';
    Object.assign(ui, { fillShown: false, brush: null, selected: null, choice: null });
    render();
  }
}
function catchUp() {
  if (!changedElsewhere()) return;
  load();
  closeSheet();
  ui = fresh();
  render();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hideSecrets(); else catchUp(); });
window.addEventListener('pagehide', hideSecrets);
window.addEventListener('pageshow', catchUp);
window.addEventListener('storage', catchUp);

/** A newer version has been downloaded: switch to it, but not while someone is busy. */
function reloadIfWaiting() {
  const typing = document.activeElement?.matches('input');
  if (updateWaiting && !dialog.open && !typing && !ui.secret && !ui.fillShown) {
    updateWaiting = false;
    location.reload();
  }
}
document.addEventListener('focusout', () => setTimeout(reloadIfWaiting));

load();
render();
startOffline({
  onReady() { if (data.screen === 'home') render(); },
  whenSafe() { updateWaiting = true; reloadIfWaiting(); },
});

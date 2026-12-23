// The rules of the game. No screen code in here: both modes use this one file,
// and it can be tested on its own (see tests/).
//
// A game is plain data, so it can be saved as text. It has three kinds of parts:
//   - fixed at the start:   id, mode, names, grids (phone mode only), order
//   - lists that only grow: called, entries, log
//   - `now`:                everything else (scores, shields, whose turn, ...)
// An undo step is therefore just a copy of `now` plus how long the lists were.

export const COLS = 'ABCDEFG';
export const SIZE = 49;
export const MAX_PLAYERS = 8;

export const ITEMS = [
  { id: '200', count: 25, gold: 200, label: '200' },
  { id: '1000', count: 10, gold: 1000, label: '1000' },
  { id: '3000', count: 2, gold: 3000, label: '3000' },
  { id: '5000', count: 1, gold: 5000, label: '5000' },
  { id: 'rob', count: 1, label: 'Rob', does: 'Take all of someone’s gold.' },
  { id: 'kill', count: 1, label: 'Kill', does: 'Someone’s gold goes to 0.' },
  { id: 'skull', count: 1, label: 'Skull', does: 'Everyone else’s gold goes to 0.' },
  { id: 'swap', count: 1, label: 'Swap', does: 'Swap gold with someone.' },
  { id: 'present', count: 1, label: 'Present', does: 'Give someone 1000. It doesn’t cost you anything.' },
  { id: 'choose', count: 1, label: 'Choose', does: 'Pick the next square.' },
  { id: 'shield', count: 1, label: 'Shield', does: 'Keep it. Blocks one Rob, Kill, Skull or Swap.' },
  { id: 'mirror', count: 1, label: 'Mirror', does: 'Keep it. Bounces back one Rob, Kill or Skull.' },
  { id: 'bomb', count: 1, label: 'Bomb', does: 'Your own gold goes to 0. No blocking it.' },
  { id: 'double', count: 1, label: 'Double', does: 'Double your gold.' },
  { id: 'bank', count: 1, label: 'Bank', does: 'Move all your gold into your bank, where it’s safe.' },
];
export const ITEM = Object.fromEntries(ITEMS.map((item) => [item.id, item]));

// Squares are numbered 0-48, left to right then down: 0 is A1, 1 is B1, 7 is A2.
export const squareName = (sq) => COLS[sq % 7] + (Math.floor(sq / 7) + 1);
export const money = (n) => n.toLocaleString('en-GB');

/* ---------- Random numbers and grids ---------- */

function randomBelow(n) {
  const box = new Uint32Array(1);
  const limit = Math.floor(2 ** 32 / n) * n; // throw away the uneven tail so it's fair
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const emptyGrid = () => Array(SIZE).fill(null);

/** What still has to go on a part-filled grid, as { itemId: howMany }. */
export function leftToPlace(grid) {
  const left = Object.fromEntries(ITEMS.map((i) => [i.id, i.count]));
  for (const id of grid) if (id) left[id]--;
  return left;
}

/** Fill the empty squares at random, leaving anything already placed alone. */
export function fillRest(grid) {
  const left = leftToPlace(grid);
  const bag = shuffle(ITEMS.flatMap((i) => Array(Math.max(0, left[i.id])).fill(i.id)));
  return grid.map((id) => id ?? bag.pop());
}

export const isCompleteGrid = (grid) =>
  Array.isArray(grid) && grid.length === SIZE && grid.every((id) => ITEM[id]) &&
  Object.values(leftToPlace(grid)).every((n) => n === 0);

/* ---------- Starting a game ---------- */

export function newGame({ mode, names, grids = null, order = null, id = null }) {
  if (names.length < 2 || names.length > MAX_PLAYERS) throw new Error('Wrong number of players');
  if (mode === 'phone' && !(grids?.length === names.length && grids.every(isCompleteGrid))) {
    throw new Error('Every player needs a full grid');
  }
  return {
    version: 1,
    id: id ?? `${Date.now()}-${randomBelow(1e6)}`,
    mode,
    names,
    grids,
    // The random order is decided up front, so undoing a call and calling again
    // gives the same square. Otherwise undo would be a free re-roll.
    order: order ?? shuffle([...Array(SIZE).keys()]),
    called: [],
    entries: [], // paper mode: [player, square, itemId]
    log: [], // { round, square, player, text }
    history: [],
    now: {
      phase: 'ready', // ready -> playing -> ready ... -> over
      round: 0,
      square: null,
      turn: 0, // how many players have been dealt with this round
      players: names.map(() => ({ gold: 0, bank: 0, shield: 0, mirror: 0 })),
      picks: [], // players waiting to use a Choose
      tasks: [], // attacks still to be settled
      prompt: null, // the question we're waiting on, if any
      endedEarly: false,
    },
  };
}

/* ---------- Asking about a game ---------- */

export const squaresLeft = (g) => SIZE - g.called.length;
export const total = (g, p) => g.now.players[p].gold + g.now.players[p].bank;
export const chooser = (g) =>
  g.now.phase === 'ready' && g.now.picks.length && squaresLeft(g) ? g.now.picks[0] : null;

/** Players in the order they go this round. A different player starts each round. */
export function turnOrder(g, round = g.now.round) {
  const n = g.names.length;
  return g.names.map((_, i) => (Math.max(0, round - 1) + i) % n);
}

/** What a player had on a square, but only once that square is public. */
export function shownItem(g, p, sq) {
  if (g.mode === 'phone') return g.called.includes(sq) ? g.grids[p][sq] : null;
  return g.entries.find((e) => e[0] === p && e[1] === sq)?.[2] ?? null;
}

/** Paper mode: how many of each thing a player should still have to come. */
export function leftForPlayer(g, p) {
  const left = Object.fromEntries(ITEMS.map((i) => [i.id, i.count]));
  for (const [player, , id] of g.entries) if (player === p) left[id]--;
  return left;
}

export function winners(g) {
  const best = Math.max(...g.names.map((_, p) => total(g, p)));
  return g.names.map((_, p) => p).filter((p) => total(g, p) === best);
}

/* ---------- Doing things ---------- */

/**
 * Do one action. Returns true if it was allowed. Anything that doesn't fit the
 * moment (like a stray double tap) is refused and changes nothing.
 */
export function act(g, action) {
  const now = g.now;
  const prompt = now.prompt;
  const snapshot = {
    now: JSON.parse(JSON.stringify(now)),
    called: g.called.length,
    entries: g.entries.length,
    log: g.log.length,
    label: '',
  };

  switch (action.type) {
    case 'call': {
      if (now.phase !== 'ready' || !squaresLeft(g)) return false;
      const picker = chooser(g);
      const sq = picker === null ? g.order.find((s) => !g.called.includes(s)) : action.square;
      if (!Number.isInteger(sq) || sq < 0 || sq >= SIZE || g.called.includes(sq)) return false;
      if (picker !== null) now.picks.shift();
      Object.assign(now, { phase: 'playing', round: now.round + 1, square: sq, turn: 0 });
      g.called.push(sq);
      if (picker !== null) say(g, picker, `${g.names[picker]} chose ${squareName(sq)}.`);
      snapshot.label = `calling ${squareName(sq)}`;
      break;
    }
    case 'enter': {
      if (prompt?.type !== 'enter' || !ITEM[action.item]) return false;
      now.prompt = null;
      g.entries.push([prompt.player, now.square, action.item]);
      snapshot.label = `${g.names[prompt.player]} had ${ITEM[action.item].label}`;
      now.turn++;
      playItem(g, prompt.player, action.item);
      break;
    }
    case 'target': {
      if (prompt?.type !== 'target' || !prompt.options.includes(action.player)) return false;
      now.prompt = null;
      snapshot.label = `${g.names[prompt.player]} picking ${g.names[action.player]}`;
      aim(g, prompt.item, prompt.player, action.player);
      break;
    }
    case 'defend': {
      if (prompt?.type !== 'defend' || !['shield', 'mirror', 'none'].includes(action.with)) return false;
      if (action.with === 'shield' && !prompt.canShield) return false;
      if (action.with === 'mirror' && !prompt.canMirror) return false;
      now.prompt = null;
      snapshot.label = `${g.names[prompt.player]}’s choice`;
      defend(g, prompt, action.with);
      break;
    }
    case 'finish': {
      if (now.phase === 'over') return false;
      now.endedEarly = squaresLeft(g) > 0 || now.phase !== 'ready';
      Object.assign(now, { phase: 'over', prompt: null, tasks: [], picks: [] });
      snapshot.label = 'ending the game';
      break;
    }
    default:
      return false;
  }

  g.history.push(snapshot);
  if (now.phase === 'playing') carryOn(g);
  return true;
}

/** Go back one step. Returns a description of what was undone, or null. */
export function undo(g) {
  const last = g.history.pop();
  if (!last) return null;
  g.now = last.now;
  g.called.length = last.called;
  g.entries.length = last.entries;
  g.log.length = last.log;
  return last.label;
}

/* ---------- How the rules play out ---------- */

function say(g, player, text) {
  g.log.push({ round: g.now.round, square: g.now.square, player, text });
}

/** Keep going until we need an answer from someone, or the round is finished. */
function carryOn(g) {
  const now = g.now;
  while (!now.prompt) {
    if (now.tasks.length) {
      settle(g, now.tasks.shift());
    } else if (now.turn < g.names.length) {
      const player = turnOrder(g)[now.turn];
      if (g.mode === 'paper') {
        now.prompt = { type: 'enter', player };
      } else {
        now.turn++;
        playItem(g, player, g.grids[player][now.square]);
      }
    } else {
      now.phase = 'ready';
      if (!squaresLeft(g)) {
        for (const p of now.picks) say(g, p, `There are no squares left for ${g.names[p]} to choose.`);
        now.picks = [];
      }
      return;
    }
  }
}

function playItem(g, p, id) {
  const me = g.now.players[p];
  const name = g.names[p];
  if (ITEM[id].gold) {
    me.gold += ITEM[id].gold;
    return say(g, p, `${name} finds ${money(ITEM[id].gold)}.`);
  }
  switch (id) {
    case 'shield':
      me.shield++;
      return say(g, p, `${name} picks up a Shield.`);
    case 'mirror':
      me.mirror++;
      return say(g, p, `${name} picks up a Mirror.`);
    case 'bomb':
      say(g, p, me.gold ? `Boom! ${name}’s bomb sinks ${money(me.gold)}.` : `${name}’s bomb goes off, but there was no gold to lose.`);
      me.gold = 0;
      return;
    case 'double':
      say(g, p, me.gold ? `${name} doubles ${money(me.gold)} to ${money(me.gold * 2)}.` : `${name} doubles nothing and gets nothing.`);
      me.gold *= 2;
      return;
    case 'bank':
      say(g, p, me.gold ? `${name} banks ${money(me.gold)}. It’s safe now.` : `${name} opens the bank with no gold to put in.`);
      me.bank += me.gold;
      me.gold = 0;
      return;
    case 'choose':
      g.now.picks.push(p);
      return say(g, p, squaresLeft(g) ? `${name} gets to choose a square.` : `${name} gets Choose.`);
    case 'skull': {
      say(g, p, `${name} raises the Skull!`);
      const order = turnOrder(g);
      const start = order.indexOf(p);
      for (let i = 1; i < order.length; i++) {
        g.now.tasks.push({ item: 'skull', from: p, to: order[(start + i) % order.length] });
      }
      return;
    }
    default: { // rob, kill, swap, present: these need someone to aim at
      const options = g.names.map((_, i) => i).filter((i) => i !== p);
      if (options.length === 1) aim(g, id, p, options[0]);
      else g.now.prompt = { type: 'target', player: p, item: id, options };
    }
  }
}

function aim(g, item, from, to) {
  if (item === 'present') {
    g.now.players[to].gold += 1000;
    return say(g, from, `${g.names[from]} gives ${g.names[to]} a present of ${money(1000)}.`);
  }
  g.now.tasks.push({ item, from, to });
}

/** An attack is about to land. Let the victim defend if they can. */
function settle(g, attack) {
  const victim = g.now.players[attack.to];
  const canShield = victim.shield > 0;
  const canMirror = victim.mirror > 0 && attack.item !== 'swap';
  if (canShield || canMirror) {
    g.now.prompt = { type: 'defend', player: attack.to, ...attack, canShield, canMirror };
  } else {
    land(g, attack);
  }
}

function defend(g, { item, from, to, bounced }, choice) {
  const label = ITEM[item].label;
  if (choice === 'shield') {
    g.now.players[to].shield--;
    say(g, to, `${g.names[to]} uses a Shield and blocks ${g.names[from]}’s ${label}.`);
  } else if (choice === 'mirror') {
    g.now.players[to].mirror--;
    say(g, to, `${g.names[to]} uses a Mirror and bounces the ${label} back at ${g.names[from]}!`);
    // Now it's an attack the other way, which can be defended in the same way.
    g.now.tasks.unshift({ item, from: to, to: from, bounced: true });
  } else {
    land(g, { item, from, to, bounced });
  }
}

function land(g, { item, from, to }) {
  const attacker = g.now.players[from];
  const victim = g.now.players[to];
  const a = g.names[from];
  const v = g.names[to];
  if (item === 'rob') {
    say(g, from, victim.gold ? `${a} robs ${v} of ${money(victim.gold)}.` : `${a} robs ${v}, but there’s no gold to take.`);
    attacker.gold += victim.gold;
    victim.gold = 0;
  } else if (item === 'swap') {
    say(g, from, `${a} swaps gold with ${v}: ${a} now has ${money(victim.gold)}, ${v} has ${money(attacker.gold)}.`);
    [attacker.gold, victim.gold] = [victim.gold, attacker.gold];
  } else { // kill or skull
    const what = item === 'kill' ? `${a}’s Kill hits ${v}` : `The Skull hits ${v}`;
    say(g, from, victim.gold ? `${what}, who loses ${money(victim.gold)}.` : `${what}, who had no gold to lose.`);
    victim.gold = 0;
  }
}

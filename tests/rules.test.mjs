// Run with:  node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';

const NAMES = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal'];
const paper = (n = 2) => R.newGame({ mode: 'paper', names: NAMES.slice(0, n) });
const set = (g, p, values) => Object.assign(g.now.players[p], values);
const golds = (g) => g.now.players.map((p) => p.gold);
const must = (g, a) => assert.ok(R.act(g, a), `refused: ${JSON.stringify(a)} at ${JSON.stringify(g.now.prompt)}`);

// Call a square and have player 0 (who goes first in round 1) get `item`.
function play(g, item, ...then) {
  must(g, { type: 'call' });
  must(g, { type: 'enter', item });
  for (const a of then) must(g, a);
  return g;
}
const block = { type: 'defend', with: 'shield' };
const bounce = { type: 'defend', with: 'mirror' };
const take = { type: 'defend', with: 'none' };

// Undo everything one step at a time, checking each step restores exactly, then redo it.
function undoable(build, actions) {
  const g = build();
  const seen = [JSON.stringify(g)];
  for (const a of actions) { must(g, a); seen.push(JSON.stringify(g)); }
  for (let i = actions.length - 1; i >= 0; i--) {
    R.undo(g);
    assert.equal(JSON.stringify(g), seen[i]);
  }
  for (const a of actions) must(g, a);
  assert.equal(JSON.stringify(g), seen.at(-1));
}

test('the item counts add up to 49', () => {
  assert.equal(R.ITEMS.reduce((n, i) => n + i.count, 0), 49);
  for (let i = 0; i < 50; i++) assert.ok(R.isCompleteGrid(R.fillRest(R.emptyGrid())));
});

test('filling the rest keeps what was already placed', () => {
  const grid = R.emptyGrid();
  grid[3] = 'bank'; grid[48] = '5000';
  const full = R.fillRest(grid);
  assert.equal(full[3], 'bank'); assert.equal(full[48], '5000');
  assert.ok(R.isCompleteGrid(full));
});

test('square names', () => {
  assert.equal(R.squareName(0), 'A1'); assert.equal(R.squareName(48), 'G7'); assert.equal(R.squareName(23), 'C4');
});

// [what, item, answers, before, after]; each player is [gold, bank, shield, mirror]
const TWO_PLAYER = [
  ['gold', '3000', [], [[100, 0, 0, 0], [0, 0, 0, 0]], [[3100, 0, 0, 0], [0, 0, 0, 0]]],
  ['bank', 'bank', [], [[700, 50, 0, 0], [0, 0, 0, 0]], [[0, 750, 0, 0], [0, 0, 0, 0]]],
  ['double leaves the bank alone', 'double', [], [[700, 50, 0, 0], [9, 0, 0, 0]], [[1400, 50, 0, 0], [9, 0, 0, 0]]],
  ['bomb leaves the bank alone and ignores defences', 'bomb', [], [[700, 50, 1, 1], [9, 0, 0, 0]], [[0, 50, 1, 1], [9, 0, 0, 0]]],
  ['present is extra gold', 'present', [], [[700, 0, 0, 0], [9, 0, 1, 1]], [[700, 0, 0, 0], [1009, 0, 1, 1]]],
  ['rob', 'rob', [], [[100, 5, 0, 0], [900, 60, 0, 0]], [[1000, 5, 0, 0], [0, 60, 0, 0]]],
  ['rob blocked', 'rob', [block], [[100, 0, 0, 0], [900, 0, 1, 0]], [[100, 0, 0, 0], [900, 0, 0, 0]]],
  ['rob allowed through keeps the shield', 'rob', [take], [[100, 0, 0, 0], [900, 0, 1, 1]], [[1000, 0, 0, 0], [0, 0, 1, 1]]],
  ['rob bounced', 'rob', [bounce], [[100, 7, 0, 0], [900, 0, 0, 1]], [[0, 7, 0, 0], [1000, 0, 0, 0]]],
  ['rob bounced then blocked', 'rob', [bounce, block], [[100, 0, 1, 0], [900, 0, 0, 1]], [[100, 0, 0, 0], [900, 0, 0, 0]]],
  ['rob bounced twice', 'rob', [bounce, bounce], [[100, 0, 0, 1], [900, 0, 0, 1]], [[1000, 0, 0, 0], [0, 0, 0, 0]]],
  ['rob bounced twice then blocked', 'rob', [bounce, bounce, block], [[100, 0, 0, 1], [900, 0, 1, 1]], [[100, 0, 0, 0], [900, 0, 0, 0]]],
  ['rob bounced, attacker takes it', 'rob', [bounce, take], [[100, 0, 1, 1], [900, 0, 0, 1]], [[0, 0, 1, 1], [1000, 0, 0, 0]]],
  ['kill', 'kill', [], [[100, 0, 0, 0], [900, 60, 0, 0]], [[100, 0, 0, 0], [0, 60, 0, 0]]],
  ['kill bounced', 'kill', [bounce], [[100, 5, 0, 0], [900, 60, 0, 1]], [[0, 5, 0, 0], [900, 60, 0, 0]]],
  ['kill bounced twice', 'kill', [bounce, bounce], [[100, 0, 0, 1], [900, 0, 0, 1]], [[100, 0, 0, 0], [0, 0, 0, 0]]],
  ['skull', 'skull', [], [[100, 0, 0, 0], [900, 60, 0, 0]], [[100, 0, 0, 0], [0, 60, 0, 0]]],
  ['skull blocked', 'skull', [block], [[100, 0, 0, 0], [900, 60, 1, 0]], [[100, 0, 0, 0], [900, 60, 0, 0]]],
  ['skull bounced then blocked', 'skull', [bounce, block], [[100, 0, 1, 0], [900, 0, 0, 1]], [[100, 0, 0, 0], [900, 0, 0, 0]]],
  ['swap leaves banks alone', 'swap', [], [[100, 5, 0, 0], [900, 60, 0, 0]], [[900, 5, 0, 0], [100, 60, 0, 0]]],
  ['swap blocked', 'swap', [block], [[100, 0, 0, 0], [900, 0, 1, 1]], [[100, 0, 0, 0], [900, 0, 0, 1]]],
  ['mirror cannot answer a swap', 'swap', [], [[100, 0, 0, 0], [900, 0, 0, 1]], [[900, 0, 0, 0], [100, 0, 0, 1]]],
];
const load = (g, rows) => rows.forEach(([gold, bank, shield, mirror], p) => set(g, p, { gold, bank, shield, mirror }));
for (const [name, item, answers, before, after] of TWO_PLAYER) {
  test(`two players: ${name}, and undoing it`, () => {
    const build = () => { const g = paper(); load(g, before); return g; };
    const g = play(build(), item, ...answers);
    assert.deepEqual(g.now.players.map((p) => [p.gold, p.bank, p.shield, p.mirror]), after);
    assert.deepEqual(g.now.prompt, { type: 'enter', player: 1 });
    undoable(build, [{ type: 'call' }, { type: 'enter', item }, ...answers]);
  });
}

test('a mirror is refused against a swap even when a shield is offered', () => {
  const g = paper(); set(g, 1, { shield: 1, mirror: 1 });
  play(g, 'swap');
  assert.equal(R.act(g, bounce), false);
  assert.equal(g.now.prompt.canMirror, false);
});

test('three players: the attacker picks a target; only the target is hit', () => {
  const g = paper(3); set(g, 1, { gold: 500 }); set(g, 2, { gold: 800 });
  play(g, 'rob');
  assert.deepEqual(g.now.prompt.options, [1, 2]);
  assert.equal(R.act(g, { type: 'target', player: 0 }), false);
  must(g, { type: 'target', player: 2 });
  assert.deepEqual(golds(g), [800, 500, 0]);
});

test('skull with four: each defends separately, a bounce only hits the attacker', () => {
  const g = paper(4);
  [100, 200, 300, 400].forEach((gold, p) => set(g, p, { gold }));
  set(g, 1, { shield: 1 }); set(g, 3, { mirror: 1 });
  play(g, 'skull');
  assert.equal(g.now.prompt.player, 1); must(g, block);
  assert.equal(g.now.prompt.player, 3); must(g, bounce);
  assert.deepEqual(golds(g), [0, 200, 0, 400]);
});

test('skull bounced and bounced again comes back to the same person only', () => {
  const g = paper(3); [100, 200, 300].forEach((gold, p) => set(g, p, { gold }));
  set(g, 0, { mirror: 1 }); set(g, 1, { mirror: 1 }); set(g, 2, { shield: 1 });
  play(g, 'skull', bounce, bounce);
  assert.deepEqual(golds(g), [100, 0, 300]);
  assert.equal(g.now.prompt.player, 2);
});

test('who goes first changes every round, and order matters', () => {
  const g = paper(3);
  const firsts = [];
  for (let r = 0; r < 4; r++) {
    must(g, { type: 'call' });
    firsts.push(g.now.prompt.player);
    for (let p = 0; p < 3; p++) must(g, { type: 'enter', item: '200' });
  }
  assert.deepEqual(firsts, [0, 1, 2, 0]);
  // Shield picked up first in the round can be used against a rob later in it.
  const h = paper(); set(h, 0, { gold: 50 });
  play(h, 'shield'); must(h, { type: 'enter', item: 'rob' });
  assert.equal(h.now.prompt.type, 'defend');
});

test('choose: everyone who gets it picks, in turn, and undo gives the pick back', () => {
  const g = paper();
  play(g, 'choose'); must(g, { type: 'enter', item: 'choose' });
  assert.equal(R.chooser(g), 0);
  assert.equal(R.act(g, { type: 'call' }), false, 'needs a square');
  assert.equal(R.act(g, { type: 'call', square: g.called[0] }), false, 'already called');
  const free = [...Array(49).keys()].filter((s) => !g.called.includes(s));
  must(g, { type: 'call', square: free[0] });
  must(g, { type: 'enter', item: '200' }); must(g, { type: 'enter', item: '200' });
  assert.equal(R.chooser(g), 1);
  R.undo(g); R.undo(g); R.undo(g);
  assert.equal(R.chooser(g), 0);
});

test('choose on the last square does nothing; one left and two picks wastes the second', () => {
  const g = paper();
  g.called = [...Array(48).keys()]; g.order = [...Array(49).keys()];
  play(g, 'choose'); must(g, { type: 'enter', item: '200' });
  assert.equal(R.chooser(g), null); assert.equal(R.squaresLeft(g), 0);
  assert.match(g.log.at(-1).text, /no squares left/);
  const h = paper();
  h.called = [...Array(47).keys()]; h.order = [...Array(49).keys()];
  play(h, 'choose'); must(h, { type: 'enter', item: 'choose' });
  must(h, { type: 'call', square: 48 });
  must(h, { type: 'enter', item: '200' }); must(h, { type: 'enter', item: '200' });
  assert.equal(R.chooser(h), null);
  assert.ok(R.act(h, { type: 'finish' })); assert.equal(h.now.endedEarly, false);
});

test('undoing a call and calling again gives the same square', () => {
  const g = paper(); must(g, { type: 'call' });
  const first = g.now.square; R.undo(g); must(g, { type: 'call' });
  assert.equal(g.now.square, first);
});

test('ending early uses the scores so far and can be undone mid-question', () => {
  const g = paper(); set(g, 0, { gold: 10, bank: 500 }); set(g, 1, { gold: 510, shield: 1 });
  play(g, 'rob');
  const before = JSON.stringify(g);
  must(g, { type: 'finish' });
  assert.deepEqual(R.winners(g), [0, 1]); // a tie
  assert.equal(g.now.endedEarly, true);
  assert.equal(R.act(g, { type: 'call' }), false);
  R.undo(g); assert.equal(JSON.stringify(g), before);
});

test('phone mode hides squares that have not been called, including after an undo', () => {
  const grids = NAMES.slice(0, 3).map(() => R.fillRest(R.emptyGrid()));
  const g = R.newGame({ mode: 'phone', names: NAMES.slice(0, 3), grids });
  must(g, { type: 'call' });
  const sq = g.called[0];
  assert.equal(R.shownItem(g, 1, sq), grids[1][sq]);
  R.undo(g);
  assert.equal(R.shownItem(g, 1, sq), null);
});

// Play hundreds of whole games with random answers, checked against each other.
for (const players of [2, 3, 5, 8]) {
  test(`${players} players: whole random games, both modes agree, undo unwinds to the start`, () => {
    for (let run = 0; run < 60; run++) {
      const names = NAMES.slice(0, players);
      const grids = names.map(() => R.fillRest(R.emptyGrid()));
      const phone = R.newGame({ mode: 'phone', names, grids });
      const onPaper = R.newGame({ mode: 'paper', names, order: phone.order });
      const start = JSON.stringify(phone);
      const catchUp = () => {
        while (onPaper.now.prompt?.type === 'enter') {
          must(onPaper, { type: 'enter', item: grids[onPaper.now.prompt.player][onPaper.now.square] });
        }
      };
      const pick = (list) => list[Math.floor(Math.random() * list.length)];
      let steps = 0;
      while (phone.now.phase !== 'over') {
        const q = phone.now.prompt;
        let a;
        if (q?.type === 'target') a = { type: 'target', player: pick(q.options) };
        else if (q) a = { type: 'defend', with: pick(['none', ...(q.canShield ? ['shield'] : []), ...(q.canMirror ? ['mirror'] : [])]) };
        else if (!R.squaresLeft(phone)) a = { type: 'finish' };
        else a = { type: 'call', square: R.chooser(phone) === null ? undefined : pick(phone.order.filter((s) => !phone.called.includes(s))) };
        must(phone, a); must(onPaper, a); catchUp(); steps++;
        assert.deepEqual(phone.now, onPaper.now);
        assert.deepEqual(phone.log, onPaper.log);
        // Survives being saved and loaded.
        assert.deepEqual(JSON.parse(JSON.stringify(phone)), phone);
        for (const p of phone.now.players) assert.ok(p.gold >= 0 && p.shield >= 0 && p.mirror >= 0);
      }
      assert.equal(phone.called.length, 49);
      for (const p of names.keys()) assert.ok(Object.values(R.leftForPlayer(onPaper, p)).every((n) => n === 0));
      if (run === 0) assert.ok(JSON.stringify(onPaper).length < 600_000, `save is ${JSON.stringify(onPaper).length}`);
      while (steps--) R.undo(phone);
      assert.equal(JSON.stringify(phone), start);
    }
  });
}

// Turns the state of the game into HTML. Nothing in here changes the game.
import * as R from './rules.js';
import { flag, symbol } from './art.js';
import { data } from './store.js';
import { offlineReady } from './offline.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const who = (g, p) => `<b class="who p${p}">${esc(g.names[p])}</b>`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What goes in a square: a number or a symbol. */
export const face = (id) =>
  R.ITEM[id].gold ? `<span class="num">${id}</span>` : symbol(id);

/* ---------- Home and setup ---------- */

export const inProgress = () =>
  Boolean((data.game && data.game.now.phase !== 'over') || data.draft?.grids);

export function home() {
  const g = data.game;
  let carryOn = '';
  if (data.draft?.grids) {
    carryOn = `<button class="big" data-do="resume-fill">Carry on filling in grids<small>${esc(data.draft.names.join(', '))}</small></button>`;
  }
  if (g && !(carryOn && g.now.phase === 'over')) {
    const over = g.now.phase === 'over';
    carryOn += `<button class="big" data-do="resume">${over ? 'See the last result' : 'Carry on your game'}<small>${esc(g.names.join(', '))}${over ? '' : `, ${plural(R.squaresLeft(g), 'square')} to go`}</small></button>`;
  }
  return `<main class="home">
    <div class="bunting">${[...'PIRATE'].map((c) => `<i>${flag(c)}</i>`).join('')}</div>
    <h1><small>The</small> Pirate <span>Game</span></h1>
    <div class="menu">
      ${carryOn}
      <button class="mode" data-do="setup" data-mode="paper"><b>Paper mode</b><span>You’ve each filled in a paper grid. This calls the squares and keeps score.</span></button>
      <button class="mode" data-do="setup" data-mode="phone"><b>Phone mode</b><span>No paper. Your secret grids live on this phone and you pass it round.</span></button>
      <div class="pair"><a class="plain" href="print.html">Print grids</a><button class="plain" data-do="rules">Rules</button></div>
    </div>
    ${tallyLine()}
    <p class="offline ${offlineReady ? 'yes' : ''}">${offlineReady ? 'Saved on this device. Ready for flight mode.' : 'Not saved for offline yet. Keep this open on the internet for a moment.'}</p>
  </main>`;
}

function tallyLine() {
  const games = Object.values(data.tally);
  if (!games.length) return '';
  const wins = {};
  let ties = 0;
  for (const names of games) {
    if (names.length > 1) ties++;
    else wins[names[0]] = (wins[names[0]] ?? 0) + 1;
  }
  const parts = Object.entries(wins).sort((a, b) => b[1] - a[1]).map(([n, w]) => `${esc(n)} <b>${w}</b>`);
  if (ties) parts.push(`Ties <b>${ties}</b>`);
  return `<p class="tally">Games won: ${parts.join(' &nbsp; ')} <button data-do="clear-tally">Clear</button></p>`;
}

export function setup() {
  const { mode, names } = data.draft;
  const rows = names.map((name, i) => `<div class="name-row p${i}">
      <label for="name${i}">${i + 1}</label>
      <input id="name${i}" data-name="${i}" value="${esc(name)}" placeholder="Player ${i + 1}" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done">
      ${names.length > 2 ? `<button data-do="remove-player" data-i="${i}" aria-label="Remove player ${i + 1}">✕</button>` : ''}
    </div>`).join('');
  return `<main class="page">
    ${topRow(mode === 'paper' ? 'Paper mode' : 'Phone mode')}
    <h2>Who’s playing?</h2>
    <form data-form="setup">
      ${rows}
      <button type="button" class="plain" data-do="add-player" ${names.length >= R.MAX_PLAYERS ? 'disabled' : ''}>${names.length >= R.MAX_PLAYERS ? `${R.MAX_PLAYERS} players is the most` : 'Add a player'}</button>
      <p class="error" id="setup-error" role="alert"></p>
      ${mode === 'paper' ? `<h2>On each paper grid</h2>
        <p>Draw a 7 by 7 grid, A to G across and 1 to 7 down. Put these in any squares you like, and keep it secret.</p>
        ${itemList()}
        <p class="note">Need blank grids? <a href="print.html">Print some</a>.</p>` : `
        <p>Next, each player fills in a secret grid while the others look away. You can fill it in one tap, or place your best things first.</p>`}
      <div class="dock"><button class="big">${mode === 'paper' ? 'Grids are ready, start' : 'Fill in the grids'}</button></div>
    </form>
  </main>`;
}

const topRow = (title) => `<div class="top-row"><button data-do="home">${symbol('undo')} Home</button><span>${title}</span></div>`;

const itemList = () => `<ul class="items">${R.ITEMS.map((i) =>
  `<li><span class="tile">${face(i.id)}</span>${i.gold ? '' : `<span>${i.label}</span>`}<b>× ${i.count}</b></li>`).join('')}</ul>`;

/* ---------- Secret grids ---------- */

export function passTo(name, p, { doing, button, act, extra = '' }) {
  return `<main class="pass p${p}">
    <div class="pass-eye">${symbol('eye')}</div>
    <p>Pass the phone to</p>
    <h1>${esc(name)}</h1>
    <p>${doing}<br>Everyone else, look away.</p>
    <button class="big" data-do="${act}">${button}</button>
    ${extra}
  </main>`;
}

export function fillGrid(ui) {
  const { names, grids, filling } = data.draft;
  const grid = grids[filling];
  const left = R.leftToPlace(grid);
  const empty = grid.filter((x) => !x).length;
  const hint = ui.brush ? `Tap squares to place ${R.ITEM[ui.brush].label}. ${left[ui.brush]} left.`
    : ui.selected !== null ? (grid[ui.selected] ? 'Now tap another square to swap them.' : 'Now pick something to go here.')
    : empty ? `Pick something below, then tap where it goes. ${plural(empty, 'square')} to fill.`
    : 'All done. To move something, tap it, then tap where it should go.';
  const cells = grid.map((id, sq) => `<button class="cell ${id ? 'found' : 'sea'} ${id && !R.ITEM[id].gold ? 'special' : ''} ${ui.selected === sq ? 'picked' : ''}" data-do="place" data-sq="${sq}" aria-label="${R.squareName(sq)}${id ? `, ${R.ITEM[id].label}` : ', empty'}">${id ? face(id) : ''}</button>`);
  // Good stuff first, since the 200s are what people leave to "fill the rest"
  const tray = [...R.ITEMS.filter((i) => !i.gold), ...R.ITEMS.filter((i) => i.gold).reverse()];
  return `<main class="page fill p${filling}">
    <div class="secret-bar">${esc(names[filling])}’s secret grid</div>
    <p class="hint">${hint}</p>
    <div class="pair">
      <button class="plain" data-do="fill-rest" ${empty ? '' : 'disabled'}>${empty === 49 ? 'Fill it randomly' : 'Fill in the rest'}</button>
      <button class="plain" data-do="${ui.selected !== null && grid[ui.selected] ? 'take-off' : 'clear-grid'}" ${empty === 49 ? 'disabled' : ''}>${ui.selected !== null && grid[ui.selected] ? 'Take it off' : 'Clear it all'}</button>
    </div>
    ${chart(cells)}
    ${empty ? `<div class="tray">${tray.map((i) => `<button data-do="brush" data-item="${i.id}" class="${ui.brush === i.id ? 'on' : ''}" ${left[i.id] ? '' : 'disabled'}><span class="tile">${face(i.id)}</span><small>${i.gold ? `${left[i.id]} left` : i.label}</small></button>`).join('')}</div>`
      : '<div class="dock"><button class="big" data-do="fill-done">Done, hide my grid</button></div>'}
  </main>`;
}

/** One player's own full grid, only ever shown after a "pass the phone" screen. */
export function secretGrid(g, p, ui) {
  const picking = R.chooser(g) === p;
  const cells = g.grids[p].map((id, sq) => {
    const gone = g.called.includes(sq);
    const cls = `cell found ${R.ITEM[id].gold ? '' : 'special'} ${gone ? 'gone' : ''} ${ui.choice === sq ? 'picked' : ''}`;
    const label = `${R.squareName(sq)}, ${R.ITEM[id].label}${gone ? ', already called' : ''}`;
    return picking && !gone
      ? `<button class="${cls}" data-do="choice" data-sq="${sq}" aria-label="${label}">${face(id)}</button>`
      : `<div class="${cls}" role="img" aria-label="${label}">${face(id)}</div>`;
  });
  return `<main class="page p${p}">
    <div class="secret-bar">${esc(g.names[p])}’s secret grid</div>
    <p class="hint">${picking ? 'It’s your choice. Tap the square you want called, or hide this and decide later.' : 'Faded squares have already been called.'}</p>
    ${chart(cells)}
    <div class="dock">
      ${picking ? `<button class="big" data-do="secret-call" ${ui.choice === null ? 'disabled' : ''}>${ui.choice === null ? 'Tap a square' : `Call ${R.squareName(ui.choice)} and hide my grid`}</button>` : ''}
      <button class="${picking ? 'plain' : 'big'}" data-do="secret-hide">Hide my grid</button>
    </div>
  </main>`;
}

export const passBack = (g, p) => `<main class="pass p${p}">
    <div class="pass-eye shut">${symbol('eye')}</div>
    <h1>Grid hidden</h1>
    <p>Put the phone back where everyone can see it.</p>
    <button class="big" data-do="secret-close">Back to the game</button>
  </main>`;

/* ---------- The board ---------- */

function chart(cells) {
  const head = [...R.COLS].map((c) => `<span class="col">${c}</span>`).join('');
  const rows = [0, 1, 2, 3, 4, 5, 6].map((r) => `<span class="row">${r + 1}</span>${cells.slice(r * 7, r * 7 + 7).join('')}`).join('');
  return `<div class="chart"><span></span>${head}${rows}</div>`;
}

/**
 * The shared board. Called squares are open, the rest is unexplored sea.
 * With two players each square is split in half, so both grids fit on one board.
 */
function board(g, ui, { pickable = false, showAll = false } = {}) {
  const pair = g.names.length === 2;
  const tab = Math.min(ui.tab, g.names.length - 1);
  const shown = pair ? [0, 1] : [tab];
  const itemAt = (p, sq) => (showAll ? g.grids[p][sq] : R.shownItem(g, p, sq));
  const cells = [...Array(R.SIZE).keys()].map((sq) => {
    const name = R.squareName(sq);
    const called = g.called.includes(sq);
    const now = g.now.square === sq && g.now.phase !== 'over' ? 'now' : '';
    if (!called && !showAll) {
      return pickable
        ? `<button class="cell sea ${ui.choice === sq ? 'picked' : 'open'}" data-do="choice" data-sq="${sq}">${name}</button>`
        : `<div class="cell sea">${name}</div>`;
    }
    const halves = shown.map((p) => {
      const id = itemAt(p, sq);
      return `<span class="p${p} ${id && !R.ITEM[id].gold ? 'special' : ''}">${id ? face(id) : ''}</span>`;
    }).join('');
    const label = `${name}: ${shown.map((p) => `${g.names[p]} ${itemAt(p, sq) ? R.ITEM[itemAt(p, sq)].label : 'not said yet'}`).join(', ')}`;
    return `<div class="cell found ${pair ? 'split' : ''} ${now} ${showAll && !called ? 'uncalled' : ''}" role="img" aria-label="${esc(label)}">${halves}</div>`;
  });
  const key = pair
    ? `<div class="key"><span class="p0">${esc(g.names[0])} on top</span><span class="p1">${esc(g.names[1])} below</span></div>`
    : `<div class="tabs" role="tablist">${g.names.map((n, p) => `<button role="tab" class="p${p}" aria-selected="${p === tab}" data-do="tab" data-p="${p}">${esc(n)}</button>`).join('')}</div>`;
  return `<section class="board ${pair ? '' : 'swipe'}" aria-label="The board">${key}${chart(cells)}</section>`;
}

/* ---------- Playing ---------- */

function scores(g) {
  const active = g.now.prompt?.player ?? R.chooser(g);
  return `<header class="scores n${g.names.length}">${g.names.map((name, p) => {
    const me = g.now.players[p];
    const kept = symbol('shield').repeat(me.shield) + symbol('mirror').repeat(me.mirror);
    return `<div class="score p${p} ${active === p ? 'active' : ''}">
      <span class="score-name">${esc(name)}</span>
      <b data-gold="${p}">${R.money(me.gold)}</b>
      <span class="score-extra"><span aria-label="Banked ${me.bank}">${symbol('bank')} ${R.money(me.bank)}</span><span class="kept" aria-label="${[me.shield && 'has a Shield', me.mirror && 'has a Mirror'].filter(Boolean).join(', ')}">${kept}</span></span>
    </div>`;
  }).join('')}</header>`;
}

const hoist = (sq) => {
  const [c, r] = R.squareName(sq);
  return `<div class="hoist"><i>${flag(c)}</i><strong>${c}${r}</strong><i>${flag(r)}</i></div>`;
};

const roundLines = (g) => g.log.filter((l) => l.round === g.now.round);

const lines = (g, list) => list.map((l) => `<li class="p${l.player}">${esc(l.text)}</li>`).join('');

/** Phone mode: what everybody had on this square, side by side. */
const reveal = (g) => `<div class="reveal">${R.turnOrder(g).map((p, i) => {
  const id = g.grids[p][g.now.square];
  return `<div class="p${p}" style="--i:${i}"><span>${esc(g.names[p])}</span><em class="tile ${R.ITEM[id].gold ? '' : 'special'}">${face(id)}</em><small>${R.ITEM[id].gold ? 'gold' : R.ITEM[id].label}</small></div>`;
}).join('')}</div>`;

export function play(ui) {
  const g = data.game;
  const { phase, square, round, prompt } = g.now;
  if (phase === 'over') return ending(g, ui);
  const picker = R.chooser(g);
  const left = R.squaresLeft(g);
  let stage = '';
  let main = '';

  if (round === 0) {
    stage = `<div class="opening"><h2>All hands on deck</h2><p>${g.mode === 'paper' ? 'Have your paper grids ready, and keep them to yourselves.' : 'Everyone’s grid is hidden. Put the phone where you can all see it.'} ${who(g, 0)} goes first.</p></div>`;
  } else {
    stage = `<div class="called" data-round="${round}"><p>Square ${g.called.length} of ${R.SIZE}</p>${hoist(square)}</div>`;
    if (prompt) stage += question(g, prompt);
    if (g.mode === 'phone') stage += reveal(g);
    const said = roundLines(g);
    if (said.length) stage += `<ul class="said">${lines(g, said)}</ul>`;
  }

  if (picker !== null) {
    stage += `<section class="ask p${picker}">
      <h2>${esc(g.names[picker])}, choose the next square</h2>
      <p>Tap a square on the board${g.mode === 'phone' ? ', or look at your own grid first' : ''}.</p>
      ${g.mode === 'phone' ? `<button class="answer" data-do="peek" data-p="${picker}">${symbol('eye')} Look at my grid in secret</button>` : ''}
    </section>`;
    main = ui.choice === null
      ? `<button class="big waiting-pick" data-do="find-board">${esc(g.names[picker])}: tap a square</button>`
      : `<button class="big" data-do="call-choice">Call ${R.squareName(ui.choice)}</button>`;
  } else if (phase === 'ready') {
    main = left ? `<button class="big" data-do="call">${round ? 'Call the next square' : 'Call the first square'}</button>`
      : '<button class="big" data-do="finish">Count the loot</button>';
  } else {
    const verb = { enter: 'what did you have?', target: 'pick someone', defend: 'your decision' }[prompt.type];
    main = `<span class="waiting p${prompt.player}">${esc(g.names[prompt.player])}, ${verb}</span>`;
  }

  return `${scores(g)}<main class="play">
      <div class="stage">${stage}</div>
      <div class="side">${board(g, ui, { pickable: picker !== null })}
        ${g.mode === 'phone' ? '<button class="plain" data-do="peek-menu">Look at your own grid in secret</button>' : ''}
      </div>
    </main>
    <nav class="bar">
      <button data-do="undo" ${g.history.length ? '' : 'disabled'}>${symbol('undo')}<small>Undo</small></button>
      <div class="bar-main">${main}</div>
      <button data-do="menu">${symbol('menu')}<small>Menu</small></button>
    </nav>`;
}

function question(g, q) {
  const name = esc(g.names[q.player]);
  if (q.type === 'enter') {
    const left = R.leftForPlayer(g, q.player);
    return `<section class="ask p${q.player}"><h2>${name}, what did you have?</h2>
      <div class="picker">${R.ITEMS.map((i) => `<button data-do="enter" data-item="${i.id}" class="${left[i.id] > 0 ? '' : 'used'}" aria-label="${i.label}${left[i.id] > 0 ? '' : ', used up'}">${face(i.id)}<small>${left[i.id] > 0 ? (i.gold ? `${left[i.id]} left` : i.label) : 'used up'}</small></button>`).join('')}</div></section>`;
  }
  if (q.type === 'target') {
    const ask = { rob: 'who are you robbing?', kill: 'who gets the Kill?', swap: 'who are you swapping with?', present: 'who gets the 1000?' }[q.item];
    return `<section class="ask p${q.player}"><h2>${symbol(q.item)} ${name}, ${ask}</h2>
      <div class="targets">${q.options.map((p) => `<button data-do="target" data-p="${p}" class="p${p}"><b>${esc(g.names[p])}</b><span>${R.money(g.now.players[p].gold)}</span></button>`).join('')}</div></section>`;
  }
  // Someone is under attack and could block it
  const from = esc(g.names[q.from]);
  const mine = g.now.players[q.to].gold;
  const theirs = g.now.players[q.from].gold;
  const threat = q.bounced ? `${from} has bounced your ${R.ITEM[q.item].label} back at you.`
    : { rob: `${from} is robbing you.`, kill: `${from} is aiming a Kill at you.`, skull: `${from}’s Skull is coming for you.`, swap: `${from} wants to swap gold with you.` }[q.item];
  const ifHit = q.item === 'swap' ? `You’d give ${R.money(mine)} and get ${R.money(theirs)}.` : `You’d lose ${R.money(mine)}.`;
  const mirrorDoes = q.item === 'rob' ? `Try to rob ${from} instead` : `Send it back at ${from}`;
  return `<section class="ask p${q.player}"><h2>${symbol(q.item)} ${name}, defend yourself?</h2>
    <p>${threat} ${ifHit}</p>
    ${q.canShield ? `<button class="answer" data-do="defend" data-with="shield">${symbol('shield')}<span><b>Use my Shield</b>Block it</span></button>` : ''}
    ${q.canMirror ? `<button class="answer" data-do="defend" data-with="mirror">${symbol('mirror')}<span><b>Use my Mirror</b>${mirrorDoes}</span></button>` : ''}
    <button class="answer quiet" data-do="defend" data-with="none"><span><b>${q.item === 'swap' ? 'Let them swap' : 'Take the hit'}</b>Save it for later</span></button>
  </section>`;
}

function ending(g, ui) {
  const best = R.winners(g);
  const names = best.map((p) => esc(g.names[p]));
  const title = best.length === g.names.length ? 'It’s a tie!'
    : best.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)} tie!` : `${names[0]} wins!`;
  const ranked = g.names.map((_, p) => p).sort((a, b) => R.total(g, b) - R.total(g, a));
  const early = g.mode === 'phone' && R.squaresLeft(g) > 0;
  const showAll = g.mode === 'phone' && (!early || data.revealed);
  return `<main class="page end">
    <div class="winner ${best.length === 1 ? `p${best[0]}` : 'tie'}">${symbol(best.length === 1 ? 'skull' : 'swap')}<h1>${title}</h1>
      <p>${g.now.endedEarly ? `Ended after ${plural(g.called.length, 'square')}` : 'All 49 squares called'}</p></div>
    <table><thead><tr><th></th><th>Gold</th><th>Bank</th><th>Total</th></tr></thead><tbody>
      ${ranked.map((p) => `<tr class="p${p}"><th>${esc(g.names[p])}</th><td>${R.money(g.now.players[p].gold)}</td><td>${R.money(g.now.players[p].bank)}</td><td><b>${R.money(R.total(g, p))}</b></td></tr>`).join('')}
    </tbody></table>
    ${tallyLine()}
    ${early && !data.revealed ? `<button class="plain" data-do="reveal-all">Turn over all the grids</button><p class="note">Only once you’re sure you’ve finished. You can’t carry on with this game afterwards.</p>` : ''}
    ${board(g, ui, { showAll })}
    ${showAll && early ? '<p class="note">Faded squares were never called.</p>' : ''}
    <div class="pair"><button class="plain" data-do="log">What happened</button><button class="plain" data-do="undo" ${data.revealed ? 'disabled' : ''}>${g.now.endedEarly ? 'Carry on playing' : 'Undo'}</button></div>
    <button class="plain" data-do="home">Home</button>
    <div class="dock"><button class="big" data-do="again">Play again</button></div>
  </main>`;
}

/* ---------- Pop-up sheets ---------- */

const sheet = (title, body) => `<div class="sheet-head"><h2>${title}</h2><button data-do="close" aria-label="Close">✕</button></div><div class="sheet-body">${body}</div>`;

export const sheets = {
  menu: () => sheet('Menu', `
    <button class="plain" data-do="log">What’s happened so far</button>
    <button class="plain" data-do="rules">Rules</button>
    <label class="switch"><input type="checkbox" data-setting="awake" ${data.awake ? 'checked' : ''}><span>Keep the screen on while playing</span></label>
    <label class="switch"><input type="checkbox" data-setting="sound" ${data.sound ? 'checked' : ''}><span>Sound effects</span></label>
    <button class="plain" data-do="ask-finish">End the game now</button>
    <button class="plain" data-do="new-game">New game</button>
    <button class="plain" data-do="home">Home (your game is kept)</button>`),

  rules: () => sheet('Rules', `
    <p>Everyone has <b>gold</b>, which can be stolen or lost, and a <b>bank</b>, which nothing can touch. Most gold plus bank at the end wins.</p>
    <p>A square is called, and everyone gets whatever they had there. A different player goes first each round.</p>
    <ul class="rules">
      <li><span class="tile"><span class="num">200</span></span><p><b>Gold</b> Add it to your gold. There are 25 × 200, 10 × 1000, 2 × 3000 and 1 × 5000.</p></li>
      ${R.ITEMS.filter((i) => i.does).map((i) => `<li><span class="tile">${symbol(i.id)}</span><p><b>${i.label}</b> ${i.does}</p></li>`).join('')}
    </ul>
    <h3>Shield and Mirror</h3>
    <p>You choose whether to use them, and each works once. If your attack gets bounced back, you can answer with your own Shield or Mirror. A Mirror doesn’t work on a Swap.</p>
    <h3>Skull</h3><p>Each player can defend separately. A Mirror sends it back at the attacker only.</p>
    <h3>Choose</h3><p>If several players get Choose in the same round, they each get a pick in turn. If no squares are left, it does nothing.</p>`),

  log: () => {
    const g = data.game;
    const rounds = [...new Set(g.log.map((l) => l.round))].reverse();
    return sheet('What’s happened', rounds.length ? rounds.map((r) => {
      const list = g.log.filter((l) => l.round === r);
      return `<section class="log"><h3>${r}. ${R.squareName(list[0].square)}</h3><ul class="said">${lines(g, list)}</ul></section>`;
    }).join('') : '<p>Nothing yet.</p>');
  },

  peek: () => {
    const g = data.game;
    return sheet('Whose grid?', `<p>Only look at your own. Everyone else will be told to look away.</p>
      <div class="targets">${g.names.map((n, p) => `<button data-do="peek" data-p="${p}" class="p${p}"><b>${esc(n)}</b></button>`).join('')}</div>`);
  },

  /** A yes/no question. `yes` is the button that does it. */
  confirm: ({ title, text, yes, no = 'Cancel', act, args = {} }) => sheet(title, `<p>${text}</p>
    <button class="big danger" data-do="${act}" ${Object.entries(args).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${yes}</button>
    <button class="plain" data-do="close">${no}</button>`),
};

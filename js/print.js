// The printable grids page.
import { COLS, ITEMS, ITEM, emptyGrid, fillRest } from './rules.js';
import { symbol } from './art.js';
import { startOffline } from './offline.js';

const MOST = 40;
let count = 2;
const $ = (id) => document.getElementById(id);

// Shorter than the wording in the game, to fit beside the grid
const KEY = {
  rob: 'take all of someone’s gold', kill: 'someone’s gold goes to 0', skull: 'everyone else goes to 0',
  swap: 'swap gold with someone', present: 'give someone 1000, for free', choose: 'pick the next square',
  shield: 'blocks Rob, Kill, Skull, Swap', mirror: 'bounces Rob, Kill, Skull', bomb: 'your own gold goes to 0',
  double: 'double your gold', bank: 'keep your gold safe',
};

const boxes = (n) => '<i class="box"></i>'.repeat(n);

function sheet(filled) {
  const grid = filled ? fillRest(emptyGrid()) : emptyGrid();
  const head = [...COLS].map((c) => `<b>${c}</b>`).join('');
  const rows = [0, 1, 2, 3, 4, 5, 6].map((r) => `<b>${r + 1}</b>${grid.slice(r * 7, r * 7 + 7)
    .map((id) => `<span>${id ? (ITEM[id].gold ? id : symbol(id)) : ''}</span>`).join('')}`).join('');
  const gold = ITEMS.filter((i) => i.gold).map((i) =>
    `<li class="gold"><strong>${i.label}</strong><small>× ${i.count}</small><span>${filled ? '' : boxes(i.count)}</span></li>`).join('');
  const specials = ITEMS.filter((i) => !i.gold).map((i) =>
    `<li>${symbol(i.id)}<strong>${i.label}</strong><small>${KEY[i.id]}</small>${filled ? '' : boxes(1)}</li>`).join('');
  return `<section class="sheet ${filled ? 'filled' : ''}">
    <div class="grid"><b></b>${head}${rows}</div>
    <div class="side-panel">
      <p class="line">Name</p>
      <div class="two"><p class="line">Score</p><p class="line">Bank</p></div>
      <div class="two"><p>Shield ${boxes(1)} got ${boxes(1)} used</p><p>Mirror ${boxes(1)} got ${boxes(1)} used</p></div>
      <h2>${filled ? 'What’s on it' : 'Put these on your grid (1 of each symbol)'}</h2>
      <ul>${gold}${specials}</ul>
    </div>
  </section>`;
}

function draw() {
  const filled = $('filled').checked;
  $('count').textContent = count;
  $('fewer').disabled = count <= 1;
  $('more').disabled = count >= MOST;
  $('filled-note').hidden = !filled;
  const all = Array.from({ length: count }, () => sheet(filled));
  let pages = '';
  for (let i = 0; i < all.length; i += 2) pages += `<div class="paper">${all.slice(i, i + 2).join('')}</div>`;
  $('sheets').innerHTML = pages;
}

$('fewer').onclick = () => { count = Math.max(1, count - 1); draw(); };
$('more').onclick = () => { count = Math.min(MOST, count + 1); draw(); };
$('filled').onchange = draw;
$('print').onclick = () => window.print();

draw();
let printing = false;
window.addEventListener('beforeprint', () => { printing = true; });
window.addEventListener('afterprint', () => { printing = false; });
startOffline({ onReady() {}, whenSafe() { if (!printing) location.reload(); } });

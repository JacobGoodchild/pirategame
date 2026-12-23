// All the pictures, drawn as SVG so they're sharp, print well and work offline.

// Symbols are one colour (currentColor) on a 32x32 square. Class "k" marks parts
// that are knocked out to the colour behind.
const S = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const SYMBOLS = {
  // A pirate's hook making off with a coin
  rob: `<path d="M8 2h10l-1.500 7h-7z" fill="currentColor"/><path d="M13 9v5.500c0 2.500 11 2 11 8.500a7 7 0 0 1-14 0" ${S} stroke-width="3.600"/><circle cx="17" cy="22" r="3.200" fill="currentColor"/>`,
  // Crossed cutlasses
  kill: `<path d="M4 3c9 3 15 10 18.500 17.500l-3 2.500C12 18 6 12 4 3z" fill="currentColor"/><path d="M28 3c-9 3-15 10-18.500 17.500l3 2.500C20 18 26 12 28 3z" fill="currentColor"/><path d="M16.500 25.500l9-7M22.500 23l5 5.500M15.500 25.500l-9-7M9.500 23l-5 5.500" ${S} stroke-width="3"/>`,
  skull: `<path fill="currentColor" fill-rule="evenodd" d="M16 2.500C8.500 2.500 3.500 7.500 3.500 14c0 4 2 6.800 5 8.500v5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5c3-1.700 5-4.500 5-8.500 0-6.500-5-11.500-12.500-11.500zM10.800 12a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800zm10.400 0a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800zM16 18.500l2 3.700h-4zM12.300 25h1.600v4.500h-1.600zm5.800 0h1.600v4.500h-1.600z"/>`,
  swap: `<path d="M3 11h19M17 4.500l7.500 6.500-7.500 6.500zM29 22H10M15 15.500L7.500 22l7.500 6.500z" ${S} stroke-width="3" /><path d="M17 4.500l7.500 6.500-7.500 6.500zM15 15.500L7.500 22l7.500 6.500z" fill="currentColor"/>`,
  present: `<path fill="currentColor" d="M3 10h11.500v6H3zM17.500 10H29v6H17.500zM5 18h9.500v11H5zM17.500 18H27v11h-9.500z"/><path d="M16 9C9 9 7 3.500 10.500 3S16 9 16 9zm0 0c7 0 9-5.500 5.500-6S16 9 16 9z" ${S} stroke-width="2.600"/>`,
  // A compass: you pick the heading
  choose: `<circle cx="16" cy="16" r="12.500" ${S} stroke-width="3"/><path fill="currentColor" d="M23.500 8.500l-4.700 10.300L8.500 23.500l4.700-10.300z"/><circle class="k" cx="16" cy="16" r="1.900"/>`,
  shield: `<path fill="currentColor" fill-rule="evenodd" d="M16 2l12 4v9c0 7.500-5 12.500-12 15.500C9 27.500 4 22.500 4 15V6zm-1.800 6v5.500H8.700v3.600h5.500V24h3.600v-6.900h5.500v-3.600h-5.500V8z"/>`,
  mirror: `<path fill="currentColor" fill-rule="evenodd" d="M16 1.500c5.300 0 9 4.200 9 9.500 0 4.600-2.700 8.300-6.700 9.300V28a2.300 2.300 0 0 1-4.600 0v-7.700C9.700 19.300 7 15.600 7 11c0-5.300 3.700-9.500 9-9.500zm0 3.200c-3.500 0-5.800 2.700-5.800 6.300s2.300 6.300 5.800 6.300 5.800-2.700 5.800-6.300-2.300-6.300-5.800-6.300z"/><path d="M13.500 11.500l3.500-4M15.300 13.700l3.200-3.700" ${S} stroke-width="1.700"/>`,
  bomb: `<circle cx="13.500" cy="19.500" r="10" fill="currentColor"/><path d="M18.500 9.500l3 3M21 10.500c1.500-4 4-4.500 6-3" ${S} stroke-width="3"/><path d="M27.500 1.500v3M30.500 4.500h-1" ${S} stroke-width="2"/><path class="kl" d="M8 19a5.500 5.500 0 0 1 4.500-5" fill="none" stroke-width="2" stroke-linecap="round"/>`,
  double: `<path d="M3.500 13l9 10.500M12.500 13l-9 10.500" ${S} stroke-width="4"/><path d="M17.800 11c0-7 10.200-7 10.200-.5 0 5-9.500 8-10.200 14.500H29" ${S} stroke-width="4"/>`,
  // A treasure chest
  bank: `<path fill="currentColor" fill-rule="evenodd" d="M9 4h14c4 0 6 3.500 6 8v2.500H19.500V13h-7v1.500H3V12c0-4.500 2-8 6-8zM3 17h9.500v4h7v-4H29v11H3z"/><path d="M16 15.500v2.500" ${S} stroke-width="3"/>`,
  // Used for buttons only
  undo: `<path d="M11 5L4.500 11.500 11 18M5 11.500h14a8 8 0 0 1 0 16h-6" ${S} stroke-width="3.600"/>`,
  menu: `<path d="M5 8h22M5 16h22M5 24h22" ${S} stroke-width="3.600"/>`,
  eye: `<path d="M2.500 16S7.500 7 16 7s13.500 9 13.500 9-5 9-13.500 9S2.500 16 2.500 16z" ${S} stroke-width="3"/><circle cx="16" cy="16" r="4.500" fill="currentColor"/>`,
};

export const symbol = (id) =>
  `<svg class="sym" viewBox="0 0 32 32" aria-hidden="true">${SYMBOLS[id]}</svg>`;

/* International signal flags for A-G and 1-7, plus enough letters to spell PIRATE. */
const [R, W, B, Y, K] = ['#d9402f', '#f7f1e1', '#2b62ad', '#f5bf2c', '#17202c'];
const all = (c) => `<rect width="60" height="44" fill="${c}"/>`;
const down = (...cs) => cs.map((c, i) => `<rect x="${(60 / cs.length) * i}" width="${60 / cs.length + 0.5}" height="44" fill="${c}"/>`).join('');
const across = (...cs) => cs.map((c, i) => `<rect y="${(44 / cs.length) * i}" width="60" height="${44 / cs.length + 0.5}" fill="${c}"/>`).join('');
const cross = (c) => `<path d="M0 22h60M30 0v44" stroke="${c}" stroke-width="10"/>`;
const disc = (c, x = 30) => `<circle cx="${x}" cy="22" r="10" fill="${c}"/>`;
const FLAGS = {
  A: down(W, B), B: all(R), C: across(B, W, R, W, B), D: across(Y, B, B, Y), E: across(B, R),
  F: all(W) + `<path d="M30 0l30 22-30 22L0 22z" fill="${R}"/>`, G: down(Y, B, Y, B, Y, B),
  I: all(Y) + disc(K), P: all(B) + `<rect x="19" y="13" width="22" height="18" fill="${W}"/>`,
  R: all(R) + cross(Y), T: down(R, W, B),
  1: all(W) + disc(R, 22), 2: all(B) + disc(W, 22), 3: down(R, W, B), 4: all(R) + cross(W),
  5: down(Y, B), 6: across(K, W), 7: across(Y, R),
};
const SWALLOWTAIL = 'M0 0h60L46 22l14 22H0z';
const PENNANT = 'M0 0l60 11v22L0 44z';
const OBLONG = 'M0 0h60v44H0z';
let nextId = 0;

export function flag(ch) {
  const shape = /\d/.test(ch) ? PENNANT : 'AB'.includes(ch) ? SWALLOWTAIL : OBLONG;
  const id = `flag${nextId++}`;
  return `<svg class="flag" viewBox="0 0 60 44" aria-hidden="true"><clipPath id="${id}"><path d="${shape}"/></clipPath><g clip-path="url(#${id})">${FLAGS[ch]}</g></svg>`;
}

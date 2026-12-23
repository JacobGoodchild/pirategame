// Nice-to-haves: keeping the screen on, and sounds (off unless switched on).
import { data } from './store.js';

let lock = null;
let wanted = false;

export async function keepAwake(on) {
  wanted = on && data.awake;
  if (!wanted) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock || document.hidden || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
    if (!wanted) keepAwake(false);
  } catch { /* low battery or not allowed: the phone just sleeps as normal */ }
}
// The phone drops the lock whenever the page is hidden, so ask again on return.
document.addEventListener('visibilitychange', () => { if (!document.hidden && wanted) keepAwake(true); });

// Little tunes: [frequency, start time, length, shape]
const TUNES = {
  call: [[660, 0, 0.35, 'triangle'], [990, 0.12, 0.5, 'triangle']],
  coin: [[990, 0, 0.08, 'square'], [1320, 0.08, 0.25, 'square']],
  hit: [[160, 0, 0.35, 'sawtooth'], [90, 0.08, 0.45, 'sawtooth']],
  good: [[520, 0, 0.12, 'triangle'], [660, 0.1, 0.12, 'triangle'], [780, 0.2, 0.3, 'triangle']],
  win: [[520, 0, 0.15, 'triangle'], [660, 0.15, 0.15, 'triangle'], [780, 0.3, 0.15, 'triangle'], [1040, 0.45, 0.6, 'triangle']],
};
let audio = null;
export function sound(name) {
  if (!data.sound) return;
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    audio.resume();
    for (const [freq, at, length, shape] of TUNES[name]) {
      const osc = audio.createOscillator();
      const vol = audio.createGain();
      const start = audio.currentTime + at;
      osc.type = shape;
      osc.frequency.setValueAtTime(freq, start);
      if (name === 'hit') osc.frequency.exponentialRampToValueAtTime(freq / 2, start + length);
      vol.gain.setValueAtTime(shape === 'triangle' ? 0.25 : 0.07, start);
      vol.gain.exponentialRampToValueAtTime(0.001, start + length);
      osc.connect(vol).connect(audio.destination);
      osc.start(start);
      osc.stop(start + length);
    }
  } catch { /* no sound available */ }
}

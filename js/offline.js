// Saves the whole site on the phone, and swaps to a newer version when there is one.
// `whenSafe` is called when a new version is ready, and should reload the page.
export let offlineReady = false;

export function startOffline({ onReady, whenSafe }) {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  let hadOldVersion = Boolean(sw.controller);
  sw.addEventListener('controllerchange', () => {
    if (hadOldVersion) whenSafe();
    hadOldVersion = true;
  });
  // updateViaCache: always ask the server itself whether there's a new version.
  sw.register('sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      const check = () => reg.update().catch(() => { /* offline: fine */ });
      check();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    })
    .catch((err) => console.error('Offline setup failed', err));
  // The worker only becomes ready once every file has been saved and checked.
  sw.ready.then((reg) => {
    const worker = reg.active;
    const done = () => { if (worker.state === 'activated') { offlineReady = true; onReady(); } };
    worker.addEventListener('statechange', done);
    done();
  });
  // Ask the browser not to clear us out if the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {});
}

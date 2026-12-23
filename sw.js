// Keeps a complete copy of the site on the phone so it opens with no internet.
//
// It always opens from the saved copy and never waits for the network, because
// plane wifi can look connected while nothing actually loads. New versions
// download in the background and take over once every file has arrived.
//
// AFTER CHANGING ANY FILE, run:  node tools/stamp.mjs
// That updates the list below. A changed list is what tells phones there's a new version.
/* stamp:start */
const VERSION = '6e3f1c2f1220';
const FILES = {
  'index.html': 'bcbb73a7e530153b',
  'print.html': '2bdc2cf11a3a40d9',
  'manifest.webmanifest': 'd353950df30bfea9',
  'css/print.css': '94d33ec6683bfe48',
  'css/style.css': '32ca99e6df1ca0f1',
  'fonts/alegreya-sans-500.woff2': '55b61d22cc7afd0b',
  'fonts/alegreya-sans-800.woff2': '93e1e6c3b5ee009a',
  'fonts/skranji-700.woff2': 'ff1fc2743a60562d',
  'icons/icon-180.png': '24f48c82af57f100',
  'icons/icon-192.png': '18af5b243a5ec5ff',
  'icons/icon-512.png': 'ef9acccb1e4f592b',
  'icons/icon-mask-512.png': 'eda19b2ce5e8a36e',
  'js/app.js': 'c37f84e27fbfb9a5',
  'js/art.js': '572e59b8adadf812',
  'js/extras.js': '197948e48ac729ba',
  'js/offline.js': 'cd3cc99d143d919b',
  'js/print.js': '041acfe37ba1171c',
  'js/rules.js': 'b6ce97b9909d9719',
  'js/store.js': '0a25a1d6dd9e0319',
  'js/views.js': '2a0065ea527500fb',
};
/* stamp:end */

const CACHE = `pirate-game-${VERSION}`;

async function fetchChecked(path, hash) {
  const res = await fetch(path, { cache: 'reload' });
  if (!res.ok || res.redirected) throw new Error(`Could not download ${path}`);
  // Check we got exactly the right file, not a wifi login page or a half-updated site.
  const digest = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
  const got = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!got.startsWith(hash)) throw new Error(`Wrong version of ${path}`);
  return res;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const files = await Promise.all(
      Object.entries(FILES).map(async ([path, hash]) => [path, await fetchChecked(path, hash)]),
    );
    const cache = await caches.open(CACHE);
    await Promise.all(files.map(([path, res]) => cache.put(path, res)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('pirate-game-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const scope = self.registration.scope;
  if (event.request.method !== 'GET' || !url.href.startsWith(scope)) return;
  const path = url.href.slice(scope.length).split(/[?#]/)[0] || 'index.html';
  if (!(path in FILES)) return;
  event.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(path);
    return saved ?? fetch(event.request);
  })());
});

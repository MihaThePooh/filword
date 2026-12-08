// Service worker: lets the game open without internet.
//
// A complete version is cached before activation. Cold launches use that
// version immediately; only the service-worker update needs the network.
// Dictionaries (data/) - "cache first": they are big and change only with a
// new CACHE version, which downloads them again on install. So the game starts
// without re-downloading megabytes, online or not.

const CACHE = 'filword-v109';
// Every file the game needs. On the very first visit modules load before the
// worker starts, so they must be listed here to work offline (a test checks it).
const CORE = ['src/economy.js', 'src/ranked.js', 'src/cat-picker.js', 'src/feedback.js', 'src/word-policy.js', 'data/skins/normalized-v86/c21.svg', 'data/skins/normalized-v86/c22.svg', 'data/skins/normalized-v86/c23.svg', 'data/skins/normalized-v86/c24.svg', 'data/skins/normalized-v86/c25.svg', 'data/skins/normalized-v86/c26.svg', 'data/skins/normalized-v86/c27.svg', 'data/skins/normalized-v86/c28.svg', 'data/skins/normalized-v86/c29.svg', 'data/skins/normalized-v86/c30.svg', 'data/skins/normalized-v86/c31.svg', 'data/skins/normalized-v86/c32.svg', 'data/skins/normalized-v86/c33.svg', 'data/skins/normalized-v86/c34.svg', 'data/skins/normalized-v86/c35.svg', 'data/skins/normalized-v86/c36.svg', 'data/skins/normalized-v86/c37.svg', 'data/skins/normalized-v86/c38.svg', 'data/skins/normalized-v86/c39.svg', 'data/skins/normalized-v86/c40.svg', 'data/skins/normalized-v86/c41.svg', 'data/skins/normalized-v86/c42.svg', 'data/skins/normalized-v86/c43.svg', 'data/skins/normalized-v86/c44.svg', 'data/skins/normalized-v86/c45.svg', 'data/skins/normalized-v86/c46.svg', 'data/skins/normalized-v86/c47.svg', 'data/skins/normalized-v86/c01.svg', 'data/skins/normalized-v86/c02.svg', 'data/skins/normalized-v86/c03.svg', 'data/skins/normalized-v86/c04.svg', 'data/skins/normalized-v86/c05.svg', 'data/skins/normalized-v86/c06.svg', 'data/skins/normalized-v86/c07.svg', 'data/skins/normalized-v86/c08.svg', 'data/skins/normalized-v86/c09.svg', 'data/skins/normalized-v86/c10.svg', 'data/skins/normalized-v86/c11.svg', 'data/skins/normalized-v86/c12.svg', 'data/skins/normalized-v86/c12-large.svg', 'data/skins/normalized-v86/c13.svg', 'data/skins/normalized-v86/c14.svg', 'data/skins/normalized-v86/c15.svg', 'data/skins/normalized-v86/c16.svg', 'data/skins/normalized-v86/c17.svg', 'data/skins/normalized-v86/c18.svg', 'data/skins/normalized-v86/c19.svg', 'data/skins/normalized-v86/c20.svg', 'data/skins/normalized-v86/v01.svg', 'data/skins/normalized-v86/v01-large.svg', 'data/skins/normalized-v86/v03.svg', 'data/skins/normalized-v86/v03-large.svg', 'data/skins/normalized-v86/v04.svg', 'data/skins/normalized-v86/v09.svg', 'data/skins/normalized-v86/v09-large.svg', 'data/skins/normalized-v86/v10.svg', 'data/skins/normalized-v86/v10-large.svg', 'data/skins/normalized-v86/v11.svg', 'data/skins/normalized-v86/v11-large.svg', 'data/skins/normalized-v86/v12.svg', 'data/skins/normalized-v86/v14.svg', 'data/skins/normalized-v86/v16.svg', 'data/skins/normalized-v86/v17.svg', 'data/skins/normalized-v86/v19.svg', 'data/skins/normalized-v86/v22.svg', 'data/skins/normalized-v86/v24.svg', 'data/skins/normalized-v86/v26.svg', 'data/skins/normalized-v86/v27.svg', 'data/skins/normalized-v86/v27-large.svg', 'data/skins/normalized-v86/v32.svg', 'data/skins/normalized-v86/v40.svg', 'data/skins/normalized-v86/prize-bronze.svg', 'data/skins/normalized-v86/prize-bronze-large.svg', 'data/skins/normalized-v86/prize-silver.svg', 'data/skins/normalized-v86/prize-silver-large.svg', 'data/skins/normalized-v86/prize-gold.svg', 'data/skins/normalized-v86/prize-gold-large.svg', 'data/skins/collection-v1/v04-redesign-v85.svg', 'data/skins/collection-v1/v12-redesign-v84.svg', 'data/skins/collection-v1/v01-full-v83.svg', 'data/skins/collection-v1/v03-full-v83.svg', 'data/skins/collection-v1/v09-full-v83.svg', 'data/skins/collection-v1/v10-full-v83.svg', 'data/skins/collection-v1/v11-full-v83.svg', 'data/skins/collection-v1/v12-full-v83.svg', 'data/skins/collection-v1/v27-full-v83.svg', 'src/account.js', 'src/champions.js', 'src/leaderboard.js', 'data/skins/champions/bronze.svg', 'data/skins/champions/bronze-large.svg', 'data/skins/champions/silver.svg', 'data/skins/champions/silver-large.svg', 'data/skins/champions/gold.svg', 'data/skins/champions/gold-large.svg', 'src/swipe-sheet.js', 'src/header-contrast.js', 'src/offline.js', 'data/words.json', 'data/kids.json', 'data/bonus.json', 'data/bonus-defs.json', './', 'index.html', 'style.css', 'manifest.webmanifest', 'data/words.json.gz',
  'icons/icon-192.png', 'icons/icon-512.png',
  'src/game.js', 'src/board.js', 'src/rng.js', 'src/path.js', 'src/split.js',
  'src/selection.js', 'src/hint.js', 'src/sheet.js', 'src/dict-loader.js', 'src/celebrate.js', 'src/rewards.js', 'src/progress.js', 'src/loader.js', 'src/install.js', 'src/cloud.js', 'src/mode.js', 'src/shop.js', 'src/skins.js', 'src/cat-roster.js', 'src/cat-collection.js', 'src/stats.js', 'src/achievements.js', 'src/sheets.js',
  'src/backstack.js', 'src/timer.js', 'src/coinfx.js', 'src/awardpop.js', 'src/theme-boot.js', 'data/kids.json.gz', 'data/bonus.json.gz',
  // Bonus definitions too: after the first install everything works offline.
  'data/bonus-defs.json.gz', 'data/skins/collection-v1/c21.webp', 'data/skins/collection-v1/c22.webp', 'data/skins/collection-v1/c23.webp', 'data/skins/collection-v1/c24.webp', 'data/skins/collection-v1/c25.webp', 'data/skins/collection-v1/c26.webp', 'data/skins/collection-v1/c27.webp', 'data/skins/collection-v1/c28.webp', 'data/skins/collection-v1/c29.webp', 'data/skins/collection-v1/c30.webp', 'data/skins/collection-v1/c31.webp', 'data/skins/collection-v1/c32.webp', 'data/skins/collection-v1/c33.webp', 'data/skins/collection-v1/c34.webp', 'data/skins/collection-v1/c35.webp', 'data/skins/collection-v1/c36.webp', 'data/skins/collection-v1/c37.webp', 'data/skins/collection-v1/c38.webp', 'data/skins/collection-v1/c39.webp', 'data/skins/collection-v1/c40.webp', 'data/skins/collection-v1/c41.webp', 'data/skins/collection-v1/c42.webp', 'data/skins/collection-v1/c43.webp', 'data/skins/collection-v1/c44.webp', 'data/skins/collection-v1/c45.webp', 'data/skins/collection-v1/c46.webp', 'data/skins/collection-v1/c47.webp', 'data/skins/collection-v1/c01.webp', 'data/skins/collection-v1/c02.webp', 'data/skins/collection-v1/c03.webp', 'data/skins/collection-v1/c04.webp', 'data/skins/collection-v1/c05.webp', 'data/skins/collection-v1/c06.webp', 'data/skins/collection-v1/c07.webp', 'data/skins/collection-v1/c08.webp', 'data/skins/collection-v1/c09.webp', 'data/skins/collection-v1/c10.webp', 'data/skins/collection-v1/c11.webp', 'data/skins/collection-v1/c12.webp', 'data/skins/collection-v1/c12-large.webp', 'data/skins/collection-v1/c13.webp', 'data/skins/collection-v1/c14.webp', 'data/skins/collection-v1/c15.webp', 'data/skins/collection-v1/c16.webp', 'data/skins/collection-v1/c17.webp', 'data/skins/collection-v1/c18.webp', 'data/skins/collection-v1/c19.webp', 'data/skins/collection-v1/c20.webp', 'data/skins/collection-v1/v01.webp', 'data/skins/collection-v1/v03.webp', 'data/skins/collection-v1/v04.webp', 'data/skins/collection-v1/v09.webp', 'data/skins/collection-v1/v10.webp', 'data/skins/collection-v1/v11.webp', 'data/skins/collection-v1/v12.webp', 'data/skins/collection-v1/v14.webp', 'data/skins/collection-v1/v16.webp', 'data/skins/collection-v1/v17.webp', 'data/skins/collection-v1/v19.webp', 'data/skins/collection-v1/v22.webp', 'data/skins/collection-v1/v24.webp', 'data/skins/collection-v1/v26.webp', 'data/skins/collection-v1/v27.webp', 'data/skins/collection-v1/v32.webp', 'data/skins/collection-v1/v40.webp'];

const BACKGROUNDS = ['data/bg/coral-arabesque.webp', 'data/bg/blue-lace.webp', 'data/bg/blue-arabesque.webp', 'data/bg/light-flowers.webp', 'data/bg/gold-ornament.webp', 'data/bg/golden-arabesque.webp', 'data/bg/ornament-final.webp', 'data/bg/beige-ornament.webp', 'data/bg/brown-ornament.webp', 'data/bg/brown-brocade.webp', 'data/bg/dark-green-ornament.webp', 'data/bg/engraved-ornament.webp', 'data/bg/red-ornament.webp', 'data/bg/taupe-ornament.webp', 'data/bg/red-folk-mandala.webp', 'data/bg/light-textile.webp', 'data/bg/soft-texture.webp', 'data/bg/carpet-ornament.webp', 'data/bg/red-chintz.webp', 'data/bg/golden-painting.webp', 'data/bg/floral-gzhel.webp', 'data/bg/khokhloma.webp', 'data/bg/red-scrolls.webp', 'data/bg/night-flowers.webp', 'data/bg/folk-painting.webp', 'data/bg/black-painting.webp', 'data/bg/scarlet-branch.webp', 'data/bg/blue-floral.webp', 'data/bg/burgundy-damask.webp', 'data/bg/roses.webp', 'data/bg/rug.webp', 'data/bg/chintz.webp', 'data/bg/floral-stripes.webp', 'data/bg/brown-damask.webp', 'data/bg/olive-damask.webp', 'data/bg/green-ornament.webp', 'data/bg/gold-damask.webp', 'data/bg/mint-damask.webp', 'data/bg/blue-damask.webp', 'data/bg/olive-stripes.webp', 'data/bg/pistachio-stripes.webp', 'data/bg/teal-stripes.webp', 'data/bg/red-carpet.webp', 'data/bg/medallion-rug.webp', 'data/bg/gzhel.webp', 'data/bg/red-embroidery.webp', 'data/bg/star-embroidery.webp', 'data/bg/ribbon-embroidery.webp', 'data/bg/linen-embroidery.webp', 'data/bg/black-embroidery.webp'];

const FILES = [...new Set([...CORE, ...BACKGROUNDS])];
const READY = new URL('__offline_ready__', self.registration.scope).href;
let completed = 0;

async function announce(status) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of clients) client.postMessage({ type: 'offline-status', ...status });
}
async function fetchFile(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { cache: 'reload', redirect: 'error', signal: controller.signal });
    if (!response.ok) throw new Error('Incomplete offline download: ' + url);
    return response;
  } finally { clearTimeout(timer); }
}
async function prepare() {
  const cache = await caches.open(CACHE);
  let next = 0;
  let bytes = 0;
  const download = async () => {
    while (next < FILES.length) {
      const file = FILES[next++];
      if (!await cache.match(file)) {
        let response;
        try { response = await fetchFile(file); }
        catch { response = await fetchFile(file); }
        await cache.put(file, response);
      }
      // Count decoded file bodies actually stored, including resumed downloads.
      const stored = await cache.match(file);
      const size = (await stored.arrayBuffer()).byteLength;
      bytes += size;
      completed++;
      await announce({ phase: 'loading', completed, total: FILES.length });
    }
  };
  const downloads = await Promise.allSettled(Array.from({ length: 4 }, download));
  const failed = downloads.find(result => result.status === 'rejected');
  if (failed) throw failed.reason;
  // Written last: a partial or failed download can never claim readiness.
  await cache.put(READY, new Response(JSON.stringify({ phase: 'ready', completed, total: FILES.length, bytes, cache: CACHE })));
  await self.skipWaiting();
}
self.addEventListener('install', event => {
  event.waitUntil(prepare().catch(async error => {
    await announce({ phase: 'error', completed, total: FILES.length });
    throw error;
  }));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const cache = await caches.open(CACHE);
    const ready = await cache.match(READY);
    if (!ready) throw new Error('Offline package missing');
    await announce(await ready.json());
    const keys = await caches.keys();
    const previous=keys.filter(key => /^filword-v\d+$/.test(key) && key !== CACHE);
    await Promise.all(previous.map(key => caches.delete(key)));
    let reload=previous.length>0;
    // An already open old page may otherwise keep showing a blank local game
    // after activation. A completed version update opens its new shell without
    // a manual refresh; pagehide persists the old page before navigation.
    const authCheck=new AbortController();const authTimeout=setTimeout(()=>authCheck.abort(),3000);
    try{
      const response=await fetch(new URL('api/save',self.registration.scope),{credentials:'same-origin',cache:'no-store',signal:authCheck.signal});
      if(response.status===401||response.status===403)reload=true;
    }catch{}finally{clearTimeout(authTimeout)}
    if(reload){
      const windows=await self.clients.matchAll({type:'window'});
      // Do not await navigation inside activation: the new navigation needs
      // this worker to finish activating before it can serve its shell.
      for(const client of windows)if(client.url.startsWith(self.registration.scope))client.navigate(client.url).catch(()=>{});
    }

  })());
});
self.addEventListener('message', event => {
  if (event.data?.type !== 'offline-status') return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const ready = await cache.match(READY);
    const status = ready ? await ready.json() : { phase: 'loading', completed, total: FILES.length };
    event.ports[0]?.postMessage(status);
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // All installed start URLs, modes and query parameters share the same shell.
    const hit = req.mode === 'navigate'
      ? await cache.match(new URL('index.html', self.registration.scope).href)
      : await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req, { redirect: 'error' }); }
    catch { return Response.error(); }
  })());
});

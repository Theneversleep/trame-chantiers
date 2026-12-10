import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../out/', import.meta.url);
const exported = await readdir(root, { recursive: true, withFileTypes: true });
const builtAssets = exported.filter(file => file.isFile() && file.parentPath.includes('/_next/static'))
  .map(file => '/' + join(file.parentPath, file.name).slice(decodeURIComponent(root.pathname).length))
  .sort();
const stitchAssets = exported.filter(file => file.isFile() && file.parentPath.endsWith('/stitch')).map(file => '/stitch/' + file.name).sort();
const assets = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/chantiers.jpg', ...stitchAssets, ...builtAssets];
const html = await readFile(new URL('index.html', root));
const checksum = createHash('sha256').update(html).update(JSON.stringify(assets));
for (const asset of stitchAssets) checksum.update(await readFile(new URL('.' + asset, root)));
const version = checksum.digest('hex').slice(0, 12);
const worker = `
const NAME = 'trame-${version}';
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('trame-') && key !== NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')));
    return;
  }
  event.respondWith(caches.match(request).then(result => result || fetch(request)));
});
`;
await writeFile(new URL('sw.js', root), worker);
console.log('PWA : ' + assets.length + ' ressources disponibles hors connexion.');

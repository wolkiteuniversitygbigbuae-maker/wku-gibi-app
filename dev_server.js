const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = 'C:\\Users\\PC\\Desktop\\wku-gibi-app\\www';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
};

const SW_KILLER = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.map(k => caches.delete(k)));
    await self.registration.unregister();
    const wins = await self.clients.matchAll({ type: 'window' });
    wins.forEach(w => w.navigate(w.url));
  })());
});
`;

http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');

  // On local dev server only: auto-purge stale PWA Service Worker cache (leaves www/sw.js untouched for APK)
  if (cleanUrl === 'sw.js' || cleanUrl === 'service-worker.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(SW_KILLER);
  }

  let filePath = path.join(ROOT, cleanUrl || 'index.html');
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
  if (!fs.existsSync(filePath)) { res.writeHead(404); return res.end('Not found'); }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store, no-cache, must-revalidate'
  });
  fs.createReadStream(filePath).pipe(res);
}).listen(4173, '0.0.0.0', () => {
  console.log('WKU Fresh Dev Server running:');
  console.log('  -> http://localhost:4173');
  console.log('  -> http://127.0.0.1:4173  (ZERO old cache!)');
});

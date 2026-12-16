'use strict';
// Offline, loopback-only Mustache Mart preview. No Electron or package install needed.
// Only approved static game assets are exposed, never local files or user information.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const BUILD = require('./build.json');

const ROOT = __dirname;
const PUBLIC_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/build.json', ['build.json', 'application/json; charset=utf-8']],
  ['/src/mm-r2-ui.css', ['src/mm-r2-ui.css', 'text/css; charset=utf-8']],
  ['/src/store-music.js', ['src/store-music.js', 'text/javascript; charset=utf-8']],
  ['/src/session-menu.mjs', ['src/session-menu.mjs', 'text/javascript; charset=utf-8']],
  ['/src/game.js', ['src/game.js', 'text/javascript; charset=utf-8']],
  ['/src/coin-timeline.mjs', ['src/coin-timeline.mjs', 'text/javascript; charset=utf-8']],
  ['/src/coin-cinema.js', ['src/coin-cinema.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-r3-blender-art.mjs', ['src/mm-r3-blender-art.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r4-cartoon-art.mjs', ['src/mm-r4-cartoon-art.mjs', 'text/javascript; charset=utf-8']],
  ['/src/r4-art/title.png', ['src/r4-art/title.png', 'image/png']],
  ['/src/r4-art/logo.png', ['src/r4-art/logo.png', 'image/png']],
  ['/src/r4-art/floor.png', ['src/r4-art/floor.png', 'image/png']],
  ['/src/r4-art/balance.png', ['src/r4-art/balance.png', 'image/png']],
  ['/src/r4-art/wages.png', ['src/r4-art/wages.png', 'image/png']],
  ['/src/r4-art/carrying.png', ['src/r4-art/carrying.png', 'image/png']],
  ['/src/r4-art/robots.png', ['src/r4-art/robots.png', 'image/png']],
  ['/src/r4-art/loading.png', ['src/r4-art/loading.png', 'image/png']],
  ['/src/r4-art/continue.png', ['src/r4-art/continue.png', 'image/png']],
  ['/src/r4-art/new.png', ['src/r4-art/new.png', 'image/png']],
  ['/src/r4-art/saved.png', ['src/r4-art/saved.png', 'image/png']],
  ['/src/r4-art/settings.png', ['src/r4-art/settings.png', 'image/png']],
  ['/src/r3-art/title.png', ['src/r3-art/title.png', 'image/png']],
  ['/src/r3-art/loading.png', ['src/r3-art/loading.png', 'image/png']],
  ['/src/r3-art/logo.png', ['src/r3-art/logo.png', 'image/png']],
  ['/src/r3-art/balance.png', ['src/r3-art/balance.png', 'image/png']],
  ['/src/r3-art/wages.png', ['src/r3-art/wages.png', 'image/png']],
  ['/src/r3-art/carrying.png', ['src/r3-art/carrying.png', 'image/png']],
  ['/src/r3-art/robots.png', ['src/r3-art/robots.png', 'image/png']],
  ['/src/mega-layout.mjs', ['src/mega-layout.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mega-import.mjs', ['src/mega-import.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mega-save.mjs', ['src/mega-save.mjs', 'text/javascript; charset=utf-8']],
  ['/src/studio-lighting.js', ['src/studio-lighting.js', 'text/javascript; charset=utf-8']],
  ['/src/rules.mjs', ['src/rules.mjs', 'text/javascript; charset=utf-8']],
  ['/src/robot-traffic.mjs', ['src/robot-traffic.mjs', 'text/javascript; charset=utf-8']],
  ['/src/robot-pickup-queue.mjs', ['src/robot-pickup-queue.mjs', 'text/javascript; charset=utf-8']],
  ['/src/save-rescue.mjs', ['src/save-rescue.mjs', 'text/javascript; charset=utf-8']],
  ['/src/rendering.js', ['src/rendering.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-fixtures.js', ['src/mm-fixtures.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-product-assets.mjs', ['src/mm-product-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-fixture-assets.mjs', ['src/mm-fixture-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-architecture.js', ['src/mm-architecture.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-architecture-assets.mjs', ['src/mm-architecture-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/environment.js', ['src/environment.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-robot-assets.mjs', ['src/mm-robot-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-mike-assets.mjs', ['src/mm-mike-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-mike.js', ['src/mm-mike.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-lighting-profile.mjs', ['src/mm-r2-lighting-profile.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-polish-profile.mjs', ['src/mm-polish-profile.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-decor-data.mjs', ['src/mm-r2-decor-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-bathroom-data.mjs', ['src/mm-r2-bathroom-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-interior-data.mjs', ['src/mm-r2-interior-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-architecture-data.mjs', ['src/mm-r2-architecture-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-product-data.mjs', ['src/mm-r2-product-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-product-labels-data.mjs', ['src/mm-r2-product-labels-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-lift-data-0.mjs', ['src/mm-r2-lift-data-0.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-lift-data-1.mjs', ['src/mm-r2-lift-data-1.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-conveyor-data.mjs', ['src/mm-r2-conveyor-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-jack-patch.mjs', ['src/mm-r2-jack-patch.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-asset.mjs', ['src/mm-r2-asset.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-models.js', ['src/mm-r2-models.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-data-0.mjs', ['src/mm-r2-data-0.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-data-1.mjs', ['src/mm-r2-data-1.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-data-2.mjs', ['src/mm-r2-data-2.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-data-3.mjs', ['src/mm-r2-data-3.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r2-data-4.mjs', ['src/mm-r2-data-4.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-world-data.mjs', ['src/mm-r1-world-data.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-world.js', ['src/mm-r1-world.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-stocker.js', ['src/mm-r1-stocker.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-asset.mjs', ['src/mm-r1-asset.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-data-0.mjs', ['src/mm-r1-data-0.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-data-1.mjs', ['src/mm-r1-data-1.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-data-2.mjs', ['src/mm-r1-data-2.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-r1-data-3.mjs', ['src/mm-r1-data-3.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-stocker.js', ['src/mm-stocker.js', 'text/javascript; charset=utf-8']],
  ['/src/characters.js', ['src/characters.js', 'text/javascript; charset=utf-8']],
  ['/src/equipment.js', ['src/equipment.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-bathroom-assets.mjs', ['src/mm-bathroom-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-bathroom-fixtures.js', ['src/mm-bathroom-fixtures.js', 'text/javascript; charset=utf-8']],
  ['/src/bathroom.js', ['src/bathroom.js', 'text/javascript; charset=utf-8']],
  ['/src/doors.js', ['src/doors.js', 'text/javascript; charset=utf-8']],
  ['/src/checkout.js', ['src/checkout.js', 'text/javascript; charset=utf-8']],
  ['/src/ladder.mjs', ['src/ladder.mjs', 'text/javascript; charset=utf-8']],
  ['/src/textures.js', ['src/textures.js', 'text/javascript; charset=utf-8']],
  ['/src/collision.mjs', ['src/collision.mjs', 'text/javascript; charset=utf-8']],
  ['/src/visual-proportions.js', ['src/visual-proportions.js', 'text/javascript; charset=utf-8']],
  ['/src/elevator-ui.js', ['src/elevator-ui.js', 'text/javascript; charset=utf-8']],
  ['/src/carton-model.js', ['src/carton-model.js', 'text/javascript; charset=utf-8']],
  ['/src/mm-crab-assets.mjs', ['src/mm-crab-assets.mjs', 'text/javascript; charset=utf-8']],
  ['/src/mm-crab.js', ['src/mm-crab.js', 'text/javascript; charset=utf-8']],
  ['/src/natural-crab.js', ['src/natural-crab.js', 'text/javascript; charset=utf-8']],
  ['/vendor/three.module.js', ['vendor/three.module.js', 'text/javascript; charset=utf-8']]
]);
const HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  // The import map is intentionally inline; all executable code stays local.
  'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
};

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { ...HEADERS, allow: 'GET, HEAD' }).end('Method not allowed');
        return;
      }
      const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
      const entry = PUBLIC_FILES.get(pathname);
      if (!entry) {
        res.writeHead(404, HEADERS).end('Not found');
        return;
      }
      const [relative, mime] = entry;
      const bytes = await fs.readFile(path.join(ROOT, relative));
      res.writeHead(200, { ...HEADERS, 'content-type': mime, 'content-length': bytes.length });
      if (req.method === 'HEAD') res.end();
      else res.end(bytes);
    } catch (err) {
      const status = err.code === 'ENOENT' ? 404 : 500;
      res.writeHead(status, HEADERS).end(status === 404 ? 'Not found' : 'Server error');
    }
  });
}

if (require.main === module) {
  const parsed = Number(process.env.PORT ?? 8000);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
    console.error('Invalid PORT; expected 0-65535');
    process.exitCode = 1;
  } else {
    const server = createServer();
    server.on('error', err => {
      console.error(err.code === 'EADDRINUSE' ? 'Port in use. Stop an older Mustache Mart server with Control+C.' : err.message);
      process.exitCode = 1;
    });
    server.listen(parsed, '127.0.0.1', () => {
      console.log('MUSTACHE MART UPDATED BUILD ' + BUILD.version + ' — '+BUILD.name);
      console.log('Mustache Mart running at http://127.0.0.1:' + server.address().port);
      console.log('Open that address in Safari or Chrome. Control+C stops the server.');
    });
  }
}

module.exports = { createServer };

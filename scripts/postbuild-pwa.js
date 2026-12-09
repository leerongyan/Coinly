const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', 'dist');
const distIndexPath = path.join(distDir, 'index.html');
if (!fs.existsSync(distIndexPath)) {
  throw new Error(`dist/index.html not found at ${distIndexPath}`);
}

const rawBase = process.env.EXPO_PUBLIC_BASE_PATH || '';
const basePath = rawBase ? `/${rawBase.replace(/^\/+|\/+$/g, '')}` : '';

let html = fs.readFileSync(distIndexPath, 'utf8');

html = html.replace('<html lang="en">', '<html lang="zh-CN">');
html = html.replace(
  /<meta name="viewport" content="[^"]*"\s*\/>/i,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />',
);

const pwaHeadTags = `
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Coinly" />
    <link rel="apple-touch-icon" sizes="180x180" href="${basePath}/apple-touch-icon.png" />
    <link rel="manifest" href="${basePath}/manifest.json" />
    <style id="coinly-pwa-ios">
      html, body, #root {
        overscroll-behavior-y: none;
        -webkit-tap-highlight-color: transparent;
      }
      input, textarea {
        font-size: 16px;
      }
    </style>
`;

if (!html.includes('apple-mobile-web-app-capable')) {
  html = html.replace('</head>', `${pwaHeadTags}</head>`);
}

const swUrl = `${basePath}/sw.js`;
const swScope = `${basePath}/`;
const swScript = `
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
          navigator.serviceWorker.register('${swUrl}', { scope: '${swScope}' }).catch(function() {});
        });
      }
    </script>
`;

if (!html.includes('serviceWorker.register')) {
  html = html.replace('</body>', `${swScript}</body>`);
}

fs.writeFileSync(distIndexPath, html, 'utf8');

// Update dist/manifest.json with subpath prefix when hosting under /Coinly
const distManifestPath = path.join(distDir, 'manifest.json');
if (fs.existsSync(distManifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(distManifestPath, 'utf8'));
  manifest.start_url = `${basePath}/`;
  manifest.scope = `${basePath}/`;
  if (Array.isArray(manifest.icons)) {
    manifest.icons = manifest.icons.map((ic) => ({
      ...ic,
      src: `${basePath}/${String(ic.src || '').replace(/^\/+/, '').replace(/^Coinly\//, '')}`,
    }));
  }
  fs.writeFileSync(distManifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}

// GitHub Pages requirements: disable Jekyll (so _expo/ is served) & SPA 404 fallback
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');
fs.copyFileSync(distIndexPath, path.join(distDir, '404.html'));

console.log(`Injected PWA meta tags, manifest (${basePath || '/'}), .nojekyll & 404.html into dist/`);

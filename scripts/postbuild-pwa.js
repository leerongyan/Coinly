const fs = require('fs');
const path = require('path');

const distIndexPath = path.resolve(__dirname, '..', 'dist', 'index.html');
if (!fs.existsSync(distIndexPath)) {
  throw new Error(`dist/index.html not found at ${distIndexPath}`);
}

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
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.json" />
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

const swScript = `
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
          navigator.serviceWorker.register('/sw.js').catch(function() {});
        });
      }
    </script>
`;

if (!html.includes("serviceWorker.register('/sw.js')")) {
  html = html.replace('</body>', `${swScript}</body>`);
}

fs.writeFileSync(distIndexPath, html, 'utf8');
console.log('Injected iPhone PWA meta tags, manifest, icons, and Service Worker into dist/index.html');

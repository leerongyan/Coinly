const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const buildId =
  `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
  `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
const builtAt = now.toISOString();
const version = pkg.version || '1.0.0';

const rawBase = process.env.EXPO_PUBLIC_BASE_PATH || '';
const basePath = rawBase ? `/${rawBase.replace(/^\/+|\/+$/g, '')}` : '';

const publicDir = path.join(root, 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(
  path.join(publicDir, 'version.json'),
  JSON.stringify({ version, buildId, builtAt, basePath }, null, 2) + '\n',
  'utf8',
);

const constantsDir = path.join(root, 'src', 'constants');
fs.mkdirSync(constantsDir, { recursive: true });
fs.writeFileSync(
  path.join(constantsDir, 'buildInfo.ts'),
  `export const BUILD_INFO = {\n  version: '${version}',\n  buildId: '${buildId}',\n  builtAt: '${builtAt}',\n  basePath: '${basePath}',\n} as const;\n`,
  'utf8',
);

console.log(`Stamped Coinly build: v${version} (${buildId}) basePath="${basePath}"`);

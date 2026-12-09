const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/index.html not found. Run npm run build:pages first.');
}

const remoteUrl = execFileSync('git', ['remote', 'get-url', 'origin'], {
  cwd: root,
  encoding: 'utf8',
}).trim();

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coinly-gh-pages-'));

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

try {
  console.log(`Preparing gh-pages deploy to ${remoteUrl} ...`);
  copyRecursive(distDir, tmpDir);

  const runGit = (args) =>
    execFileSync('git', args, { cwd: tmpDir, stdio: 'inherit' });

  runGit(['init']);
  runGit(['config', 'user.name', 'leerongyan']);
  runGit(['config', 'user.email', 'leerongyan@users.noreply.github.com']);
  runGit(['checkout', '-b', 'gh-pages']);
  runGit(['add', '-A']);
  runGit(['commit', '-m', 'deploy: Coinly PWA to GitHub Pages']);
  runGit(['remote', 'add', 'origin', remoteUrl]);
  runGit(['push', '-f', 'origin', 'gh-pages']);

  console.log('Successfully pushed dist/ to origin/gh-pages!');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

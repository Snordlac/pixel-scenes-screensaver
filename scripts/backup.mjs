import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backupsDir = resolve(rootDir, 'backups');
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));

mkdirSync(backupsDir, { recursive: true });

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;

let shortHash = 'nogit';
try {
  shortHash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: rootDir,
    encoding: 'utf8',
  }).trim();
} catch {
  // Repo may not have commits yet
}

const baseName = `${pkg.name}-v${pkg.version}-${timestamp}-${shortHash}`;
const zipPath = resolve(backupsDir, `${baseName}.zip`);

try {
  execFileSync('git', ['archive', '--format=zip', '--output', zipPath, 'HEAD'], {
    cwd: rootDir,
    stdio: 'inherit',
  });
  console.log(`Created source backup: ${zipPath}`);
} catch (err) {
  console.error('Failed to create git archive backup:', err instanceof Error ? err.message : err);
  process.exit(1);
}

const distHtml = resolve(rootDir, 'dist', 'index.html');
if (existsSync(distHtml)) {
  const htmlBackupPath = resolve(backupsDir, `${baseName}-standalone.html`);
  copyFileSync(distHtml, htmlBackupPath);
  console.log(`Copied standalone HTML build: ${htmlBackupPath}`);
} else {
  console.log('Note: dist/index.html not found yet. Run "npm run build" first to also snapshot the standalone WebView2 HTML file.');
}

const releaseDir = resolve(rootDir, 'release');
if (existsSync(releaseDir)) {
  const suffix = `-Setup-v${pkg.version}.exe`;
  const installerFile = readdirSync(releaseDir).find((f) => f.endsWith(suffix));
  if (installerFile) {
    const exeBackupPath = resolve(backupsDir, `${baseName}-${installerFile}`);
    copyFileSync(resolve(releaseDir, installerFile), exeBackupPath);
    console.log(`Copied Windows installer build: ${exeBackupPath}`);
  }
}

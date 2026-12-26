import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const srcPkg = path.join(root, 'packages', 'shared');
const targetPkg = path.join(root, 'node_modules', '@condortv', 'shared');

// If already a symlink (e.g. Linux / NTFS), do nothing
try {
  const stat = fs.lstatSync(targetPkg);
  if (stat.isSymbolicLink()) {
    process.exit(0);
  }
} catch {
  // Target does not exist yet
}

fs.mkdirSync(path.dirname(targetPkg), { recursive: true });
fs.rmSync(targetPkg, { recursive: true, force: true });
fs.mkdirSync(targetPkg, { recursive: true });

fs.copyFileSync(path.join(srcPkg, 'package.json'), path.join(targetPkg, 'package.json'));

for (const folder of ['src', 'dist']) {
  const from = path.join(srcPkg, folder);
  if (fs.existsSync(from)) {
    fs.cpSync(from, path.join(targetPkg, folder), { recursive: true });
  }
}

console.log('[sync-shared] Synced @condortv/shared to node_modules/@condortv/shared');

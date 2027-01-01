import { execFileSync, execSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const target = join(root, 'Karamel.Web/wwwroot/lib/karaxml');
const upstream = 'https://github.com/akrostichon/KaraXML';

// Use the upstream compiler to parse emitted modules, including re-exports and side effects.
export function collectFiles(src, compilerRoot = src) {
  const ts = createRequire(join(compilerRoot, 'package.json'))('typescript');
  const files = new Map([['LICENSE.txt', readFileSync(join(src, 'LICENSES/MIT.txt'))]]);
  function visit(file) {
    if (files.has(file)) return;
    if (!/^(core|renderer|player)\/dist\/[\w./-]+\.js$/.test(file) || file === 'core/dist/node.js') {
      throw new Error('Unsupported browser module: ' + file);
    }
    const bytes = readFileSync(join(src, 'packages', file));
    files.set(file, bytes);
    const ast = ts.createSourceFile(file, bytes.toString('utf8'), ts.ScriptTarget.Latest);
    if (ast.parseDiagnostics.length) throw new Error('Invalid JavaScript: ' + file);
    function walk(node) {
      if (node.kind === ts.SyntaxKind.ImportKeyword) throw new Error('Unsupported dynamic import in ' + file);
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
        const name = node.moduleSpecifier.text;
        if (!/^\.\.?\/[\w./-]+\.js$/.test(name)) throw new Error('Unsupported import: ' + name);
        visit(posix.join(posix.dirname(file), name));
      }
      ts.forEachChild(node, walk);
    }
    walk(ast);
  }
  visit('player/dist/host.js');
  return files;
}

function existingFiles(dir) {
  if (!lstatSync(dir).isDirectory()) throw new Error('Expected a directory: ' + dir);
  const files = new Set();
  for (const entry of readdirSync(dir, { recursive: true })) {
    const stat = lstatSync(join(dir, entry));
    if (stat.isDirectory()) continue;
    if (!stat.isFile()) throw new Error('Unexpected non-file: ' + entry);
    files.add(entry.split(sep).join('/'));
  }
  return files;
}

export function checkFiles(dir, files) {
  const existing = existingFiles(dir);
  const errors = [];
  for (const [file, bytes] of files) {
    if (!existing.delete(file)) errors.push('Missing ' + file);
    else if (!readFileSync(join(dir, file)).equals(bytes)) errors.push('Modified ' + file);
  }
  for (const file of existing) errors.push('Unexpected ' + file);
  if (errors.length) throw new Error(errors.join('\n'));
}

export function syncFiles(dir, files) {
  const stale = existingFiles(dir);
  for (const [file, bytes] of files) {
    stale.delete(file);
    const path = join(dir, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  for (const file of stale) unlinkSync(join(dir, file));
}

function run(mode) {
  if (!['sync', 'check'].includes(mode)) throw new Error('Usage: node tools/karaxml/vendor.mjs check|sync');
  const notices = readFileSync(join(root, 'THIRD-PARTY-NOTICES.md'), 'utf8');
  const pin = notices.split('[KaraXML](' + upstream + '/tree/')[1]?.split(')')[0];
  if (!/^[a-f0-9]{64}$/.test(pin)) throw new Error('Expected the full KaraXML SHA-256 commit ID');
  if (
    mode === 'sync' &&
    execFileSync('git', ['status', '--porcelain', '--untracked-files=all', '--ignored', '--', target], {
      cwd: root,
    }).length
  ) {
    throw new Error('Commit or move local changes in the KaraXML vendor directory first');
  }
  const cwd = mkdtempSync(join(tmpdir(), 'karaxml-'));
  const opts = { cwd, stdio: 'inherit' };
  try {
    execFileSync('git', ['init', '--object-format=sha256', '--quiet'], opts);
    execFileSync('git', ['fetch', '--depth=1', upstream + '.git', pin], opts);
    execFileSync('git', ['-c', 'core.autocrlf=false', 'checkout', '--detach', pin], opts);
    execSync('npm ci --ignore-scripts --no-audit --no-fund', opts);
    execSync('npm run build --workspace packages/player', opts);
    execFileSync(process.execPath, ['--test', join(import.meta.dirname, 'vendor.test.mjs')], opts);
    const files = collectFiles(cwd);
    if (mode === 'sync') syncFiles(target, files);
    checkFiles(target, files);
    console.log('Verified', files.size, 'files from KaraXML', pin);
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 3 });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) run(process.argv[2]);

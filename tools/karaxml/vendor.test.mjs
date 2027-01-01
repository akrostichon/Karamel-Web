import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { collectFiles, checkFiles, syncFiles } from './vendor.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'karaxml-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function put(root, path, text) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

test('copy only transitive browser imports, re-exports and the upstream license', (t) => {
  const src = fixture(t);
  const target = fixture(t);
  put(src, 'LICENSES/MIT.txt', 'license');
  put(src, 'packages/player/dist/host.js', 'export * from "../../renderer/dist/index.js";');
  put(src, 'packages/renderer/dist/index.js', 'import "./lane.js";');
  put(src, 'packages/renderer/dist/lane.js', 'import "./index.js";');
  put(src, 'packages/core/dist/node.js', 'import "saxes";');
  const files = collectFiles(src, process.cwd());
  assert.deepEqual([...files.keys()].sort(), [
    'LICENSE.txt',
    'player/dist/host.js',
    'renderer/dist/index.js',
    'renderer/dist/lane.js',
  ]);
  syncFiles(target, files);
  checkFiles(target, files);
  put(target, 'LICENSE.txt', 'modified');
  assert.throws(() => checkFiles(target, files), /LICENSE.txt/);
  put(target, 'LICENSE.txt', 'license');
  rmSync(join(target, 'renderer/dist/lane.js'));
  assert.throws(() => checkFiles(target, files), /lane.js/);
  put(target, 'renderer/dist/stale.js', '');
  syncFiles(target, files);
  checkFiles(target, files);
  put(target, 'renderer/dist/stale.js', '');
  assert.throws(() => checkFiles(target, files), /stale.js/);
});

test('reject external, dynamic and out-of-scope imports', (t) => {
  const src = fixture(t);
  put(src, 'LICENSES/MIT.txt', 'license');
  for (const statement of [
    'import "node:fs";',
    'import("x");',
    'export * from "../../../private.js";',
    'import "../../core/dist/node.js";',
    'import "https://example.org/helper.js";',
  ]) {
    put(src, 'packages/player/dist/host.js', statement);
    assert.throws(() => collectFiles(src, process.cwd()), /Unsupported/);
  }
});

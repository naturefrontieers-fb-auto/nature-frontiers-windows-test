'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { verifyArtifact, REQUIRED_FILES } = require('./verify-windows-artifact.cjs');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-win-artifact-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [relative, minSize] of REQUIRED_FILES) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.alloc(Math.max(minSize, 32), 1));
  }
  return root;
}

test('accepts a complete unpacked Windows artifact structure', (t) => {
  const root = fixture(t);
  const checked = verifyArtifact(root);
  assert.equal(checked.length, REQUIRED_FILES.length);
});

test('rejects a missing required packaged runtime file', (t) => {
  const root = fixture(t);
  fs.unlinkSync(path.join(root, 'resources/app-bundle/portable-python/python312.dll'));
  assert.throws(() => verifyArtifact(root), /Missing required artifact path/);
});

test('rejects zero-byte executable files', (t) => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'Automated Video Generator.exe'), '');
  assert.throws(() => verifyArtifact(root), /too small/);
});

test('rejects directories where a required file is expected', (t) => {
  const root = fixture(t);
  const target = path.join(root, 'resources/app/dist-electron/electron-main.js');
  fs.unlinkSync(target);
  fs.mkdirSync(target);
  assert.throws(() => verifyArtifact(root), /not a regular file/);
});

test('rejects symlinked required artifact files', (t) => {
  const root = fixture(t);
  const target = path.join(root, 'resources/app/package.json');
  const outside = path.join(root, 'outside-manifest.json');
  fs.writeFileSync(outside, '{}');
  fs.unlinkSync(target);
  try {
    fs.symlinkSync(outside, target, 'file');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) {
      t.skip('Symlink creation is unavailable in this environment');
      return;
    }
    throw error;
  }
  assert.throws(() => verifyArtifact(root), /Symlink is not allowed/);
});

test('rejects a symlinked optional Scripts parent directory', (t) => {
  const root = fixture(t);
  const runtime = path.join(root, 'resources/app-bundle/portable-python');
  const scripts = path.join(runtime, 'Scripts');
  const outside = path.join(root, 'outside-scripts');
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'edge-tts.exe'), 'executable');
  try {
    fs.symlinkSync(outside, scripts, 'junction');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) {
      t.skip('Directory symlink creation is unavailable in this environment');
      return;
    }
    throw error;
  }
  assert.throws(() => verifyArtifact(root), /Symlink is not allowed/);
});

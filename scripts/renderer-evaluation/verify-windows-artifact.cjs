#!/usr/bin/env node
'use strict';

// Structural smoke test for electron-builder's unpacked Windows directory.
// This deliberately does not launch Electron or execute the bundled Python;
// those remain separate Windows runtime acceptance checks.
const fs = require('node:fs');
const path = require('node:path');

const REQUIRED_FILES = [
  ['Automated Video Generator.exe', 10000, 'Electron executable'],
  ['resources/icon.ico', 1000, 'Packaged application icon'],
  ['resources/app/package.json', 2, 'Packaged application manifest'],
  ['resources/app/dist-electron/electron-main.js', 2, 'Compiled Electron main entry'],
  ['resources/app/src/server.ts', 2, 'Packaged server entry'],
  ['resources/app/node_modules/tsx/dist/cli.mjs', 2, 'Packaged tsx runtime CLI'],
  ['resources/app-bundle/requirements.txt', 1, 'Python requirements'],
  ['resources/app-bundle/portable-python/python.exe', 10000, 'Portable Python executable'],
  ['resources/app-bundle/portable-python/python312.dll', 10000, 'Python 3.12 runtime DLL'],
  ['resources/app-bundle/portable-python/python312.zip', 10000, 'Python standard library archive'],
  ['resources/app-bundle/portable-python/Lib/site-packages/edge_tts/__main__.py', 1, 'edge-tts Python module entry'],
];

function inspectPath(root, relative, expectedType, minSize = 1) {
  const parts = relative.split(/[\\/]+/).filter(Boolean);
  let current = root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') throw new Error('Missing required artifact path: ' + relative);
      throw new Error('Cannot inspect artifact path ' + relative + ': ' + error.message);
    }
    if (stat.isSymbolicLink()) throw new Error('Symlink is not allowed in artifact path: ' + relative);
    const leaf = i === parts.length - 1;
    if (!leaf && !stat.isDirectory()) throw new Error('Artifact path parent is not a directory: ' + relative);
    if (leaf && expectedType === 'file' && !stat.isFile()) throw new Error('Artifact path is not a regular file: ' + relative);
    if (leaf && expectedType === 'directory' && !stat.isDirectory()) throw new Error('Artifact path is not a directory: ' + relative);
    if (leaf && expectedType === 'file' && stat.size < minSize) throw new Error('Artifact file is too small (' + stat.size + ' bytes): ' + relative);
  }
  return current;
}

// Optional files still need every existing path component checked.
function inspectOptionalFile(root, relative, minSize = 1) {
  const parts = relative.split(/[\\/]+/).filter(Boolean);
  let current = root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
      throw new Error('Cannot inspect optional artifact path ' + relative + ': ' + error.message);
    }
    if (stat.isSymbolicLink()) throw new Error('Symlink is not allowed in artifact path: ' + relative);
    const leaf = i === parts.length - 1;
    if (!leaf && !stat.isDirectory()) throw new Error('Artifact path parent is not a directory: ' + relative);
    if (leaf && !stat.isFile()) throw new Error('Optional artifact path is not a regular file: ' + relative);
    if (leaf && stat.size < minSize) throw new Error('Optional artifact file is too small (' + stat.size + ' bytes): ' + relative);
  }
  return true;
}

function verifyArtifact(artifactRoot) {
  if (typeof artifactRoot !== 'string' || !artifactRoot.trim()) throw new Error('An explicit unpacked artifact directory is required.');
  const root = path.resolve(artifactRoot);
  const rootStat = fs.lstatSync(root);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) throw new Error('Artifact root must be a real directory, not a symlink.');
  const checked = [];
  for (const [relative, minSize, label] of REQUIRED_FILES) {
    inspectPath(root, relative, 'file', minSize);
    checked.push(label);
  }
  inspectPath(root, 'resources/app', 'directory');
  inspectPath(root, 'resources/app-bundle/portable-python/Lib/site-packages/edge_tts', 'directory');
  if (inspectOptionalFile(root, 'resources/app-bundle/portable-python/Scripts/edge-tts.exe')) checked.push('Optional edge-tts.exe');
  return checked;
}

if (require.main === module) {
  try {
    const supplied = process.argv[2];
    if (!supplied) throw new Error('Usage: node verify-windows-artifact.cjs <path-to-release/win-unpacked>');
    const checked = verifyArtifact(supplied);
    process.stdout.write('Windows artifact structure passed (' + checked.length + ' checks). Runtime execution is not covered.\\n');
  } catch (error) {
    process.stderr.write('Windows artifact structure FAILED: ' + error.message + '\\n');
    process.exitCode = 1;
  }
}

module.exports = { verifyArtifact, REQUIRED_FILES, inspectOptionalFile };

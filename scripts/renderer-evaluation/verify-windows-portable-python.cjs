#!/usr/bin/env node
'use strict';

// Executes the Python runtime from the packaged Windows artifact, never the
// source checkout's portable-python directory or a system Python installation.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const TIMEOUT_MS = 30000;

function requireRegularFile(filePath, label, minSize = 1) {
  let stat;
  try {
    stat = fs.lstatSync(filePath);
  } catch (error) {
    throw new Error(label + ' is missing: ' + filePath + ' (' + error.message + ')');
  }
  if (stat.isSymbolicLink() || !stat.isFile() || stat.size < minSize) {
    throw new Error(label + ' must be a non-empty regular file: ' + filePath);
  }
}

function run(executable, args, cwd, label) {
  const result = spawnSync(executable, args, {
    cwd,
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
    windowsHide: true,
    maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, PYTHONHOME: '', PYTHONPATH: '' },
  });
  if (result.error) throw new Error(label + ' could not execute: ' + result.error.message);
  if (result.signal) throw new Error(label + ' terminated by signal ' + result.signal);
  if (result.status !== 0) {
    const output = [result.stdout, result.stderr].filter(Boolean).join('\\n').trim().slice(-4000);
    throw new Error(label + ' exited with status ' + result.status + (output ? ':\\n' + output : ''));
  }
  const output = [result.stdout, result.stderr].filter(Boolean).join('\\n').trim();
  process.stdout.write(label + ' passed' + (output ? ':\\n' + output + '\\n' : '.\\n'));
}

function verifyRuntime(artifactRoot) {
  if (typeof artifactRoot !== 'string' || !artifactRoot.trim()) {
    throw new Error('Usage: node verify-windows-portable-python.cjs <path-to-release/win-unpacked>');
  }
  const root = path.resolve(artifactRoot);
  const runtimeDir = path.join(root, 'resources', 'app-bundle', 'portable-python');
  const python = path.join(runtimeDir, 'python.exe');
  requireRegularFile(python, 'Packaged portable Python executable', 10000);
  requireRegularFile(path.join(runtimeDir, 'python312.dll'), 'Python 3.12 runtime DLL', 10000);
  requireRegularFile(path.join(runtimeDir, 'python312.zip'), 'Python standard library archive', 10000);
  requireRegularFile(path.join(runtimeDir, 'Lib', 'site-packages', 'edge_tts', '__main__.py'), 'Packaged edge_tts module entry');

  run(python, ['--version'], runtimeDir, 'Packaged Python version');
  run(python, ['-m', 'pip', '--version'], runtimeDir, 'Packaged pip');
  run(python, ['-m', 'edge_tts', '--help'], runtimeDir, 'Packaged edge_tts module');

  const edgeTtsExe = path.join(runtimeDir, 'Scripts', 'edge-tts.exe');
  if (fs.existsSync(edgeTtsExe)) {
    requireRegularFile(edgeTtsExe, 'Packaged edge-tts.exe');
    run(edgeTtsExe, ['--help'], runtimeDir, 'Packaged edge-tts.exe');
  } else {
    process.stdout.write('Packaged Scripts/edge-tts.exe is absent; module entry point passed and the executable is optional in upstream setup.\\n');
  }
}

if (require.main === module) {
  try {
    verifyRuntime(process.argv[2]);
    process.stdout.write('Packaged Windows portable Python runtime verification passed.\\n');
  } catch (error) {
    process.stderr.write('Packaged Windows portable Python runtime verification FAILED: ' + error.message + '\\n');
    process.exitCode = 1;
  }
}

module.exports = { verifyRuntime, requireRegularFile };

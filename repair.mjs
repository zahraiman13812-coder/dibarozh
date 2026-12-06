#!/usr/bin/env node
// Diba Rozh 1.2.1: a bounded, local repair. This program never stages, commits,
// pushes, runs database migrations, or reads/copies environment files.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {constants} from 'node:fs';
import {lstat, realpath, open, mkdir, mkdtemp, writeFile, chmod} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFile, spawn} from 'node:child_process';
import {promisify} from 'node:util';

const VERSION = '1.2.1';
const BASE_COMMIT = '5193c464143b75d344d6b43bda5a023b33f3a119';
const PACKAGE_NAME = '@diba-gallery/frontend';
const REPOSITORY = 'zahraiman13812-coder/dibarozh';
const ALLOWED_PATHS = Object.freeze([
  'FIXES-FA.md',
  'README-FA.md',
  'docs/CART-UPDATE-FA.md',
  'docs/TESTING.md',
  'docs/UPDATE-FA.md',
  'package-lock.json',
  'package.json',
  'src/app/components/cart-purchase-control.css',
  'src/app/components/cart-purchase-control.tsx',
  'src/app/components/shopping-tools.tsx',
  'src/app/lib/text-pages.ts',
  'src/app/store.tsx',
  'src/app/storefront-cards.css',
  'tests/mobile-card-gallery.test.mjs',
  'public/images/banners/special.webp',
  'public/images/banners/winter.webp',
]);
const allowed = new Set(ALLOWED_PATHS);
const bundleDirectory = path.dirname(fileURLToPath(import.meta.url));
const payloadDirectory = path.join(bundleDirectory, 'files');
const execFileAsync = promisify(execFile);
const noFollow = constants.O_NOFOLLOW ?? 0;
let backupDirectory = null;
let projectWriteStarted = false;

function fail(message) { throw new Error(message); }
function digest(buffer) { return createHash('sha256').update(buffer).digest('hex'); }
function equalPaths(left, right) {
  const normalize = value => {
    const result = path.resolve(value);
    return process.platform === 'win32' ? result.toLowerCase() : result;
  };
  return normalize(left) === normalize(right);
}
function containedBy(directory, candidate) {
  const relative = path.relative(directory, candidate);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
}
function relativePath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\\')
      || value.includes(':') || /[\x00-\x1f]/.test(value) || value.startsWith('/')) {
    fail('Invalid manifest path.');
  }
  const parts = value.split('/');
  if (parts.some(part => part === '' || part === '.' || part === '..') || !allowed.has(value)) {
    fail('Manifest contains a path outside the 16-file allowlist.');
  }
  return parts;
}
function targetPath(directory, relative) {
  const target = path.resolve(directory, ...relativePath(relative));
  if (!containedBy(directory, target) || equalPaths(directory, target)) fail('Path containment check failed.');
  return target;
}

// Check every existing parent, including junctions recognized by Node as
// symbolic links. Missing target parents are allowed only before creation.
async function inspectAbsolute(filename, {kind = 'file', allowMissing = false} = {}) {
  const absolute = path.resolve(filename);
  const root = path.parse(absolute).root;
  const parts = path.relative(root, absolute).split(path.sep).filter(Boolean);
  let cursor = root;
  let info = await lstat(root);
  if (info.isSymbolicLink() || !info.isDirectory()) fail('Unsafe filesystem root.');
  for (let index = 0; index < parts.length; index++) {
    cursor = path.join(cursor, parts[index]);
    try { info = await lstat(cursor); }
    catch (error) {
      if (allowMissing && error.code === 'ENOENT') return null;
      fail(`Cannot inspect path: ${cursor} (${error.code || 'filesystem error'}).`);
    }
    if (info.isSymbolicLink()) fail(`Symlink or junction is not allowed: ${cursor}`);
    const isLast = index === parts.length - 1;
    if ((!isLast || kind === 'directory') && !info.isDirectory()) fail(`Expected a directory: ${cursor}`);
    if (isLast && kind === 'file' && !info.isFile()) fail(`Expected a regular file: ${cursor}`);
  }
  if (parts.length === 0 && kind === 'file') fail('Expected a file, not a filesystem root.');
  return info;
}

async function readRegularFile(filename) {
  await inspectAbsolute(filename);
  const handle = await open(filename, constants.O_RDONLY | noFollow);
  try {
    const info = await handle.stat();
    if (!info.isFile()) fail(`Expected a regular file: ${filename}`);
    return {buffer: await handle.readFile(), mode: info.mode & 0o777};
  } finally { await handle.close(); }
}

function parseJson(buffer, label) {
  try { return JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, '')); }
  catch { fail(`${label} is not valid UTF-8 JSON.`); }
}

function argumentsFromCommandLine() {
  let project, copyOnly = false;
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === '--project') {
      if (project !== undefined || index + 1 >= args.length || args[index + 1].startsWith('--')) {
        fail('Use --project exactly once, followed by the absolute project directory.');
      }
      project = args[++index];
    } else if (argument === '--copy-only') {
      if (copyOnly) fail('Duplicate --copy-only option.');
      copyOnly = true;
    } else {
      fail('Unknown option. Usage: node repair.mjs --project ABSOLUTE_PATH [--copy-only]');
    }
  }
  if (!project || !path.isAbsolute(project) || /[\x00-\x1f]/.test(project)) {
    fail('--project must be an absolute path. Quote it if it contains spaces.');
  }
  project = path.resolve(project);
  if (equalPaths(project, path.parse(project).root)) fail('The filesystem root cannot be the project directory.');
  return {project, copyOnly};
}

async function git(project, args, label) {
  try {
    const result = await execFileAsync('git', ['-c', 'core.fsmonitor=false', ...args], {
      cwd: project, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    });
    return result.stdout.replace(/\r?\n$/, '');
  } catch {
    // Do not print raw Git output: a remote URL might contain credentials.
    fail(`Git validation failed (${label}). Check that Git is installed and the project is a Git working tree.`);
  }
}

function expectedRemote(value) {
  const url = value.trim();
  const scp = /^git@github\.com:([^\s?#]+)$/i.exec(url);
  if (scp) return scp[1].replace(/\/$/, '').replace(/\.git$/i, '').toLowerCase() === REPOSITORY;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.toLowerCase() !== 'github.com' || parsed.search || parsed.hash || parsed.password) return false;
    if (parsed.protocol === 'https:') {
      if (parsed.username || parsed.port) return false;
    } else if (parsed.protocol === 'ssh:') {
      if (parsed.username !== 'git' || (parsed.port && parsed.port !== '22')) return false;
    } else return false;
    const repository = parsed.pathname.replace(/^\//, '').replace(/\/$/, '').replace(/\.git$/i, '').toLowerCase();
    return repository === REPOSITORY;
  } catch { return false; }
}

async function validateRepository(project) {
  if (await git(project, ['rev-parse', '--is-inside-work-tree'], 'working tree') !== 'true') fail('Project is not a Git working tree.');
  const top = await git(project, ['rev-parse', '--show-toplevel'], 'repository root');
  if (!equalPaths(await realpath(top), await realpath(project))) fail('--project must be the exact Git repository root.');
  const remotes = (await git(project, ['remote'], 'remote names')).split(/\r?\n/).filter(Boolean);
  const identityRemote = remotes.includes('origin') ? 'origin' : remotes.length === 1 ? remotes[0] : null;
  if (!identityRemote || !/^[a-zA-Z0-9_][a-zA-Z0-9._/-]*$/.test(identityRemote)) {
    fail('Expected an origin remote, or one unambiguous remote, for github.com/' + REPOSITORY + '.');
  }
  for (const push of [false, true]) {
    const urls = (await git(project, ['remote', 'get-url', ...(push ? ['--push'] : []), '--all', identityRemote], 'repository remote'))
      .split(/\r?\n/).filter(Boolean);
    if (!urls.length || urls.some(url => !expectedRemote(url))) {
      fail('The Git fetch/push remote must point to github.com/' + REPOSITORY + ' using HTTPS or SSH.');
    }
  }
  const head = await git(project, ['rev-parse', '--verify', 'HEAD'], 'HEAD');
  if (head.toLowerCase() !== BASE_COMMIT) {
    fail(`This repair bundle was prepared for commit ${BASE_COMMIT}. The checked-out HEAD is different; no files were copied.`);
  }
  const status = await git(project, ['status', '--porcelain=v1', '--untracked-files=normal'], 'working tree status');
  return {head, status, remote: identityRemote, repository: 'https://github.com/' + REPOSITORY};
}

function validatePackage(value, versions, label) {
  if (!value || Array.isArray(value) || value.name !== PACKAGE_NAME || !versions.includes(value.version)) {
    fail(`${label} must be ${PACKAGE_NAME}, version ${versions.join(' or ')}.`);
  }
}

async function loadPayload() {
  await inspectAbsolute(bundleDirectory, {kind: 'directory'});
  await inspectAbsolute(payloadDirectory, {kind: 'directory'});
  const manifest = parseJson((await readRegularFile(path.join(bundleDirectory, 'repair-manifest.json'))).buffer, 'Repair manifest');
  if (!manifest || manifest.version !== VERSION || manifest.baseCommit !== BASE_COMMIT
      || !Array.isArray(manifest.files) || manifest.files.length !== ALLOWED_PATHS.length) {
    fail('Repair manifest version, base commit, or file count is invalid.');
  }
  const seen = new Set();
  const entries = [];
  for (const record of manifest.files) {
    if (!record || typeof record !== 'object') fail('Invalid repair manifest entry.');
    relativePath(record.path);
    if (seen.has(record.path)) fail('Duplicate path in repair manifest.');
    seen.add(record.path);
    if (!Number.isSafeInteger(record.bytes) || record.bytes < 0 || !/^[0-9a-f]{64}$/i.test(record.sha256 || '')) {
      fail(`Invalid size or SHA-256 for ${record.path}.`);
    }
    const payload = await readRegularFile(targetPath(payloadDirectory, record.path));
    if (payload.buffer.length !== record.bytes || digest(payload.buffer) !== record.sha256.toLowerCase()) {
      fail(`Payload integrity check failed: ${record.path}. No project files were written.`);
    }
    entries.push({path: record.path, bytes: record.bytes, sha256: record.sha256.toLowerCase(), buffer: payload.buffer});
  }
  if (ALLOWED_PATHS.some(name => !seen.has(name))) fail('Repair manifest does not contain the exact 16-file allowlist.');
  const packageJson = parseJson(entries.find(entry => entry.path === 'package.json').buffer, 'Payload package.json');
  validatePackage(packageJson, [VERSION], 'Payload package.json');
  const lock = parseJson(entries.find(entry => entry.path === 'package-lock.json').buffer, 'Payload package-lock.json');
  validatePackage(lock, [VERSION], 'Payload package-lock.json');
  if (lock.packages?.['']?.version !== VERSION || lock.packages?.['']?.name !== PACKAGE_NAME) {
    fail('Payload package-lock.json root package must match version 1.2.1.');
  }
  return entries;
}

async function ensureTargetParents(project, relative) {
  await inspectAbsolute(project, {kind: 'directory'});
  let cursor = project;
  for (const segment of relativePath(relative).slice(0, -1)) {
    cursor = path.join(cursor, segment);
    if (!await inspectAbsolute(cursor, {kind: 'directory', allowMissing: true})) {
      try { await mkdir(cursor); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
      await inspectAbsolute(cursor, {kind: 'directory'});
    }
  }
}

async function backupTargets(project, entries, gitMetadata) {
  // Read every original before making any change to project files.
  const originals = [];
  for (const entry of entries) {
    const filename = targetPath(project, entry.path);
    const exists = await inspectAbsolute(filename, {allowMissing: true});
    originals.push(exists ? {path: entry.path, existed: true, ...(await readRegularFile(filename))}
      : {path: entry.path, existed: false});
  }
  backupDirectory = await mkdtemp(path.join(path.dirname(project), 'dibarozh-before-v1.2.1-'));
  if (containedBy(project, backupDirectory)) fail('Backup directory must be outside the project.');
  if (process.platform !== 'win32') await chmod(backupDirectory, 0o700);
  console.log('BACKUP: ' + backupDirectory);
  for (const original of originals) {
    if (!original.existed) continue;
    const destination = targetPath(path.join(backupDirectory, 'files'), original.path);
    await mkdir(path.dirname(destination), {recursive: true});
    await inspectAbsolute(path.dirname(destination), {kind: 'directory'});
    await writeFile(destination, original.buffer, {flag: 'wx', mode: 0o600});
    const saved = await readRegularFile(destination);
    if (digest(saved.buffer) !== digest(original.buffer)) fail(`Backup verification failed: ${original.path}.`);
  }
  const record = {
    version: VERSION, baseCommit: BASE_COMMIT, createdAt: new Date().toISOString(), project,
    git: gitMetadata,
    missingPaths: originals.filter(entry => !entry.existed).map(entry => entry.path),
    files: originals.map(entry => entry.existed
      ? {path: entry.path, existed: true, bytes: entry.buffer.length, sha256: digest(entry.buffer), mode: entry.mode}
      : {path: entry.path, existed: false}),
  };
  await writeFile(path.join(backupDirectory, 'backup-record.json'), JSON.stringify(record, null, 2) + '\n', {flag: 'wx', mode: 0o600});
  return originals;
}

async function copyTargets(project, entries, originals) {
  if ((await git(project, ['rev-parse', '--verify', 'HEAD'], 'HEAD before copy')).toLowerCase() !== BASE_COMMIT) {
    fail('Git HEAD changed while preparing the backup. No repair files were copied.');
  }
  for (const entry of entries) {
    const original = originals.find(item => item.path === entry.path);
    const destination = targetPath(project, entry.path);
    await ensureTargetParents(project, entry.path);
    const present = await inspectAbsolute(destination, {allowMissing: true});
    if (Boolean(present) !== original.existed) fail(`Target changed after backup: ${entry.path}.`);
    if (present && digest((await readRegularFile(destination)).buffer) !== digest(original.buffer)) {
      fail(`Target was edited after backup: ${entry.path}.`);
    }
    // A missing file uses O_EXCL; existing leaves use O_NOFOLLOW when available.
    // Parent paths are rechecked immediately before each write.
    const flags = constants.O_WRONLY | noFollow | (original.existed ? constants.O_TRUNC : constants.O_CREAT | constants.O_EXCL);
    projectWriteStarted = true;
    const handle = await open(destination, flags, original.mode ?? 0o644);
    try {
      if (!(await handle.stat()).isFile()) fail(`Target is not a regular file: ${entry.path}.`);
      await handle.writeFile(entry.buffer);
      await handle.sync();
    } finally { await handle.close(); }
    const copied = await readRegularFile(destination);
    if (copied.buffer.length !== entry.bytes || digest(copied.buffer) !== entry.sha256) fail(`Copied file verification failed: ${entry.path}.`);
  }
  console.log('COPIED AND VERIFIED: ' + entries.length + ' files');
}

async function runNpm(project, name) {
  const commands = {
    ci: {args: ['ci'], windows: 'npm.cmd ci', label: 'npm ci'},
    test: {args: ['test'], windows: 'npm.cmd test', label: 'npm test'},
    build: {args: ['run', 'build'], windows: 'npm.cmd run build', label: 'npm run build'},
  };
  const command = commands[name];
  console.log('RUN: ' + command.label);
  await new Promise((resolve, reject) => {
    // The Windows command text is a fixed literal. The user path is supplied
    // only through cwd, never interpolated into a shell command.
    const child = process.platform === 'win32'
      ? spawn('cmd.exe', ['/d', '/s', '/c', command.windows], {cwd: project, stdio: 'inherit', shell: false})
      : spawn('npm', command.args, {cwd: project, stdio: 'inherit', shell: false});
    child.once('error', error => reject(new Error(`Could not start ${command.label} (${error.code || 'process error'}).`)));
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command.label} failed (${signal ? 'signal ' + signal : 'exit code ' + code}). Later checks were not run.`));
    });
  });
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 18)) fail('Node.js 22.18 or newer is required.');
  const {project, copyOnly} = argumentsFromCommandLine();
  console.log('DIBAROZH REPAIR ' + VERSION);
  console.log('PROJECT: ' + project);
  await inspectAbsolute(project, {kind: 'directory'});
  if (containedBy(project, bundleDirectory) || containedBy(bundleDirectory, project)) {
    fail('Extract the repair bundle outside the project, in a separate directory.');
  }
  const currentPackage = parseJson((await readRegularFile(path.join(project, 'package.json'))).buffer, 'Project package.json');
  validatePackage(currentPackage, ['1.2.0', VERSION], 'Project package.json');
  const gitMetadata = await validateRepository(project);
  const entries = await loadPayload();
  // Preflight rejects all symlink parents and non-file targets before backup.
  for (const entry of entries) await inspectAbsolute(targetPath(project, entry.path), {allowMissing: true});
  console.log('VALIDATED: repository, base commit, package, and all 16 payload hashes');
  const originals = await backupTargets(project, entries, gitMetadata);
  await copyTargets(project, entries, originals);
  validatePackage(parseJson((await readRegularFile(path.join(project, 'package.json'))).buffer, 'Repaired package.json'), [VERSION], 'Repaired package.json');
  console.log('VERSION: ' + VERSION);
  if (copyOnly) {
    console.log('COPY ONLY COMPLETE (version ' + VERSION + '). npm checks were not run.');
    console.log('BACKUP: ' + backupDirectory);
    return;
  }
  for (const command of ['ci', 'test', 'build']) await runNpm(project, command);
  console.log('BACKUP: ' + backupDirectory);
  console.log('READY TO COMMIT (version ' + VERSION + ')');
}

main().catch(error => {
  console.error('ERROR: ' + (error?.message || 'Repair failed.'));
  if (backupDirectory) console.error('BACKUP: ' + backupDirectory);
  console.error(projectWriteStarted ? 'Copied files and backup were kept. Review the error before continuing.' : 'No project files were written.');
  process.exitCode = 1;
});

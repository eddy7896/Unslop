#!/usr/bin/env node
// Unslop checkpoints: snapshots of the working tree that the owner can recall and roll back to. Zero dependencies.
// Usage (from inside the project):
//   node unslop-checkpoint.mjs save "<label>" [--quiet]   snapshot every file git would see, untracked included
//   node unslop-checkpoint.mjs list [--json]               newest first
//   node unslop-checkpoint.mjs diff <id> [--json]          what differs between a checkpoint and the files now
//   node unslop-checkpoint.mjs restore <id> [paths...]     put the files back as they were; saves a checkpoint first
// A checkpoint is a commit kept under refs/unslop/checkpoints/, outside every branch. It is never pushed,
// HEAD and branches are never moved, and ignored files (.gitignore) are never saved or touched.
// Exit codes: 0 done, 1 bad arguments or not possible, 2 not a git repository.
import { spawnSync } from 'node:child_process';
import { rmSync, unlinkSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PREFIX = 'refs/unslop/checkpoints/';
export const KEEP = 50;

function git(cwd, args, env = {}) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args[0]} failed: ${(r.stderr || '').trim().split('\n')[0]}`);
  return r.stdout.trim();
}
const tryGit = (cwd, args) => { try { return git(cwd, args); } catch { return null; } };

export function repoRoot(cwd) {
  const top = tryGit(cwd, ['rev-parse', '--show-toplevel']);
  if (!top) { const e = new Error('not a git repository'); e.code = 2; throw e; }
  return top;
}

// The tree of every file git would see now, without touching the real index.
function currentTree(root) {
  const gitDir = git(root, ['rev-parse', '--absolute-git-dir']);
  const index = join(gitDir, `unslop-index-${process.pid}-${Date.now()}`);
  const env = { GIT_INDEX_FILE: index };
  try {
    if (tryGit(root, ['rev-parse', '--verify', '-q', 'HEAD'])) git(root, ['read-tree', 'HEAD'], env);
    git(root, ['add', '-A', '--', '.'], env);
    return git(root, ['write-tree'], env);
  } finally {
    rmSync(index, { force: true });
  }
}

export function list(root) {
  const out = git(root, ['for-each-ref', '--sort=-refname', '--format=%(refname)%09%(objectname)%09%(creatordate:iso-strict)%09%(subject)', PREFIX]);
  return out ? out.split('\n').map((line) => {
    const [ref, commit, date, label] = line.split('\t');
    return { id: ref.slice(PREFIX.length), commit, date, label };
  }) : [];
}

const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace('T', '-').replace(/\..*/, '') + `-${String(d.getMilliseconds()).padStart(3, '0')}`;

// Saves a checkpoint unless the files are the same as the newest one. Returns the checkpoint and whether it is new.
export function save(root, label) {
  const tree = currentTree(root);
  const [latest] = list(root);
  if (latest && git(root, ['rev-parse', `${latest.commit}^{tree}`]) === tree) return { ...latest, created: false };
  const head = tryGit(root, ['rev-parse', '--verify', '-q', 'HEAD']);
  const msg = String(label || 'checkpoint').replace(/\s+/g, ' ').slice(0, 120);
  const commit = git(root, ['-c', 'user.name=Unslop', '-c', 'user.email=unslop@localhost', 'commit-tree', tree, ...(head ? ['-p', head] : []), '-m', msg]);
  let id = stamp();
  while (tryGit(root, ['rev-parse', '--verify', '-q', `${PREFIX}${id}`])) id += 'x';
  git(root, ['update-ref', `${PREFIX}${id}`, commit]);
  for (const old of list(root).slice(KEEP)) git(root, ['update-ref', '-d', `${PREFIX}${old.id}`]);
  return { id, commit, label: msg, created: true };
}

function resolveId(root, id) {
  const all = list(root);
  const found = id === 'latest' ? all[0] : all.find((c) => c.id === id || c.commit.startsWith(id));
  if (!found) throw new Error(`no checkpoint ${id}; run "list" to see them`);
  return found;
}

// Files that differ between the checkpoint and now: A added since, D deleted since, M changed since.
export function diff(root, id) {
  const cp = resolveId(root, id);
  const out = git(root, ['diff', '--name-status', '--no-renames', cp.commit, currentTree(root)]);
  const changes = out ? out.split('\n').map((l) => { const [status, path] = l.split('\t'); return { status, path }; }) : [];
  return { checkpoint: cp, changes };
}

function inside(root, paths) {
  return paths.map((p) => {
    const rel = relative(root, isAbsolute(p) ? p : resolve(process.cwd(), p)).split('\\').join('/');
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`${p} is outside the project`);
    return rel || '.';
  });
}

// Puts files back as they were at the checkpoint. Saves the current state first so the rollback can be undone.
export function restore(root, id, paths = []) {
  const cp = resolveId(root, id);
  const scope = inside(root, paths);
  const safety = save(root, `before rollback to ${cp.id}`);
  const within = (p) => !scope.length || scope.some((s) => s === '.' || p === s || p.startsWith(`${s.replace(/\/$/, '')}/`));
  const changes = diff(root, cp.id).changes.filter((c) => within(c.path));
  for (const c of changes.filter((x) => x.status === 'A')) unlinkSync(join(root, c.path));
  const back = changes.filter((x) => x.status !== 'A').map((x) => x.path);
  for (let i = 0; i < back.length; i += 200) git(root, ['restore', `--source=${cp.commit}`, '--worktree', '--', ...back.slice(i, i + 200)]);
  return { checkpoint: cp, safety, changes };
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const json = rest.includes('--json');
  const quiet = rest.includes('--quiet');
  const args = rest.filter((a) => !a.startsWith('--'));
  const print = (data, text) => process.stdout.write(json ? `${JSON.stringify(data, null, 2)}\n` : `${text}\n`);
  try {
    const root = repoRoot(process.cwd());
    if (cmd === 'save') {
      const r = save(root, args.join(' '));
      if (!quiet) print(r, r.created ? `saved checkpoint ${r.id}: ${r.label}` : `no change since checkpoint ${r.id}; nothing saved`);
    } else if (cmd === 'list') {
      const all = list(root);
      print(all, all.length ? all.map((c) => `${c.id}  ${c.date}  ${c.label}`).join('\n') : 'no checkpoints yet');
    } else if (cmd === 'diff' && args[0]) {
      const r = diff(root, args[0]);
      const names = { A: 'added since', D: 'deleted since', M: 'changed since' };
      print(r, r.changes.length ? `since ${r.checkpoint.id} (${r.checkpoint.label}):\n${r.changes.map((c) => `  ${names[c.status[0]] || c.status}  ${c.path}`).join('\n')}` : `no differences from ${r.checkpoint.id}`);
    } else if (cmd === 'restore' && args[0]) {
      const r = restore(root, args[0], args.slice(1));
      print(r, `restored ${r.changes.length} file(s) to checkpoint ${r.checkpoint.id}. To undo this rollback, restore ${r.safety.id}.`);
    } else {
      process.stderr.write('usage: unslop-checkpoint.mjs save "<label>" | list | diff <id> | restore <id> [paths...]\n');
      process.exit(1);
    }
  } catch (e) {
    if (!quiet) process.stderr.write(`unslop-checkpoint: ${e.message}\n`);
    process.exit(quiet ? 0 : e.code || 1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));

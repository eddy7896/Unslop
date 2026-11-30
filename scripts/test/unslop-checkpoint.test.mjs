// Run from the kit root: node --test scripts/test/unslop-checkpoint.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { KEEP, PREFIX, diff, list, restore, save } from '../unslop-checkpoint.mjs';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), '../unslop-checkpoint.mjs');
const git = (root, ...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout.trim();

function repo() {
  const root = mkdtempSync(join(tmpdir(), 'kit-checkpoint-'));
  git(root, 'init', '-q');
  writeFileSync(join(root, '.gitignore'), 'secret.env\n');
  writeFileSync(join(root, 'a.txt'), 'one\n');
  git(root, 'add', '-A');
  git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  return root;
}
const read = (root, p) => readFileSync(join(root, p), 'utf8');

test('restore brings back changed, deleted and added files, and leaves ignored files alone', () => {
  const root = repo();
  writeFileSync(join(root, 'secret.env'), 'keep\n');
  const cp = save(root, 'before builder');
  assert.ok(cp.created);
  writeFileSync(join(root, 'a.txt'), 'broken\n');
  writeFileSync(join(root, 'new.txt'), 'added\n');
  writeFileSync(join(root, 'secret.env'), 'changed\n');
  const d = diff(root, cp.id).changes.map((c) => `${c.status} ${c.path}`).sort();
  assert.deepEqual(d, ['A new.txt', 'M a.txt']);
  const r = restore(root, cp.id);
  assert.equal(read(root, 'a.txt'), 'one\n');
  assert.ok(!existsSync(join(root, 'new.txt')));
  assert.equal(read(root, 'secret.env'), 'changed\n', 'ignored files are never touched');
  assert.equal(git(root, 'status', '--porcelain'), '', 'the index and HEAD are untouched');
  restore(root, r.safety.id);
  assert.equal(read(root, 'a.txt'), 'broken\n', 'a rollback can itself be undone');
  assert.ok(existsSync(join(root, 'new.txt')));
});

test('untracked files are saved too, and the branch never moves', () => {
  const root = repo();
  const head = git(root, 'rev-parse', 'HEAD');
  writeFileSync(join(root, 'draft.md'), 'v1\n');
  const cp = save(root, 'draft');
  writeFileSync(join(root, 'draft.md'), 'v2\n');
  restore(root, cp.id);
  assert.equal(read(root, 'draft.md'), 'v1\n');
  rmSync(join(root, 'draft.md'));
  rmSync(join(root, 'a.txt'));
  restore(root, cp.id);
  assert.equal(read(root, 'draft.md'), 'v1\n', 'a deleted untracked file comes back');
  assert.equal(read(root, 'a.txt'), 'one\n', 'a deleted tracked file comes back');
  assert.equal(git(root, 'rev-parse', 'HEAD'), head);
  assert.equal(git(root, 'branch', '--list').split('\n').length, 1);
  assert.ok(git(root, 'for-each-ref', PREFIX).includes(PREFIX));
});

test('restore can be limited to some paths', () => {
  const root = repo();
  writeFileSync(join(root, 'b.txt'), 'b1\n');
  const cp = save(root, 'x');
  writeFileSync(join(root, 'a.txt'), 'a2\n');
  writeFileSync(join(root, 'b.txt'), 'b2\n');
  restore(root, cp.id, [join(root, 'b.txt')]);
  assert.equal(read(root, 'b.txt'), 'b1\n');
  assert.equal(read(root, 'a.txt'), 'a2\n');
  assert.throws(() => restore(root, cp.id, ['/etc/hosts']), /outside the project/);
});

test('an unchanged tree is not saved twice, and old checkpoints are pruned', () => {
  const root = repo();
  assert.ok(save(root, 'first').created);
  assert.ok(!save(root, 'again').created);
  for (let i = 0; i < KEEP + 2; i++) { writeFileSync(join(root, 'a.txt'), `${i}\n`); save(root, `n${i}`); }
  const all = list(root);
  assert.equal(all.length, KEEP);
  assert.equal(all[0].label, `n${KEEP + 1}`, 'newest first');
});

test('the command line reports clearly and is quiet outside a repository', () => {
  const root = repo();
  const cli = (cwd, ...args) => spawnSync('node', [SCRIPT, ...args], { cwd, encoding: 'utf8' });
  assert.match(cli(root, 'save', 'by', 'hand').stdout, /saved checkpoint .*: by hand/);
  assert.match(cli(root, 'list').stdout, /by hand/);
  assert.equal(cli(root, 'restore', 'nope').status, 1);
  const outside = mkdtempSync(join(tmpdir(), 'kit-nogit-'));
  assert.equal(cli(outside, 'list').status, 2);
  const q = cli(outside, 'save', 'x', '--quiet');
  assert.equal(q.status, 0);
  assert.equal(q.stderr, '');
});

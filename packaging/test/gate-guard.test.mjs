// Run from the kit root: node --test packaging/test/gate-guard.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const GUARD = resolve(dirname(fileURLToPath(import.meta.url)), '../hooks/gate-guard.mjs');
const STATE = 'documentation/bootstrap_state.json';
const GATES = ['1', '2', '3', '3b', '4', '5'];
const PHASES = ['0', '1', '2', '2b', '3', '4', 'complete'];

const state = (n) => ({ phase: PHASES[n], gate: GATES[n] ?? 'done', passedGates: GATES.slice(0, n).map((gate) => ({ gate, by: 'owner', on: '2026-11-09' })) });

function setup(n) {
  const root = mkdtempSync(join(tmpdir(), 'kit-guard-'));
  const data = join(root, '.data');
  mkdirSync(data);
  if (n !== null) {
    mkdirSync(join(root, 'documentation'));
    writeFileSync(join(root, STATE), JSON.stringify(state(n)));
  }
  return { root, data };
}

function run(env, mode, input) {
  const r = spawnSync('node', [GUARD, mode], { input: JSON.stringify({ session_id: 's1', cwd: env.root, ...input }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: env.root, CLAUDE_PLUGIN_DATA: env.data } });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
}
const write = (env, path, content = 'x') => run(env, 'pre', { tool_name: 'Write', tool_input: { file_path: join(env.root, path), content } });
const bash = (env, command) => run(env, 'pre', { tool_name: 'Bash', tool_input: { command } });
const say = (env, prompt) => run(env, 'prompt', { prompt });
const denied = (r) => r?.permissionDecision === 'deny';

test('does nothing without a state file or after completion', () => {
  for (const env of [setup(null), setup(6)]) {
    assert.ok(!denied(write(env, 'src/app.ts')));
    assert.ok(!denied(bash(env, 'npm install && git push')));
  }
});

test('each phase allows and denies the right paths', () => {
  const cases = [
    [0, [], ['documentation/project_brief.md', 'src/a.ts']],
    [1, ['documentation/project_brief.md', 'documentation/decisions/ADR-0001-a.md'], ['AGENTS.md', 'src/a.ts']],
    [2, ['AGENTS.md', 'CLAUDE.md', 'documentation/guardrails.md'], ['hub/index.html', 'src/a.ts']],
    [3, ['hub/index.html', 'documentation/a.md'], ['tools/checks/a.mjs', 'src/a.ts']],
    [4, ['tools/checks/a.mjs', 'evals/a.test.mjs', 'package.json', 'src/a.test.ts'], ['.github/workflows/ci.yml', 'src/a.ts']],
    [5, ['.github/workflows/ci.yml', 'CODEOWNERS'], ['src/a.ts']],
  ];
  for (const [n, yes, no] of cases) {
    const env = setup(n);
    for (const p of yes) assert.ok(!denied(write(env, p)), `${n} should allow ${p}`);
    for (const p of no) assert.ok(denied(write(env, p)), `${n} should deny ${p}`);
  }
});

test('files outside the project are not restricted', () => {
  const env = setup(0);
  assert.ok(!denied(run(env, 'pre', { tool_name: 'Write', tool_input: { file_path: join(tmpdir(), 'scratch.txt'), content: 'x' } })));
});

test('a gate cannot pass without the owner approving', () => {
  const env = setup(0);
  assert.ok(denied(write(env, STATE, JSON.stringify(state(1)))));
  say(env, 'please carry on with whatever you think');
  assert.ok(denied(write(env, STATE, JSON.stringify(state(1)))));
});

const card = (env, question, answer, extra = {}) => run(env, 'answer', { tool_name: 'AskUserQuestion', tool_input: {}, tool_response: { answers: { [question]: answer } }, ...extra });

test('an approval selected on a question card passes one gate', () => {
  const env = setup(0);
  card(env, 'Pass gate 1?', 'Proceed (Recommended)');
  assert.ok(!denied(write(env, STATE, JSON.stringify(state(1)))));
});

test('other answers, unrelated cards, agents and typed-in answers do not approve', () => {
  const env = setup(0);
  const next = () => denied(write(env, STATE, JSON.stringify(state(1))));
  card(env, 'Pass gate 1?', 'Request changes');
  assert.ok(next());
  card(env, 'Pass gate 1?', 'Do not proceed');
  assert.ok(next());
  card(env, 'Which colour?', 'Proceed');
  assert.ok(next());
  card(env, 'Pass gate 1?', 'Proceed', { agent_id: 'a1', agent_type: 'unslop:builder' });
  assert.ok(next());
  run(env, 'answer', { tool_name: 'AskUserQuestion', tool_input: { answers: { 'Pass gate 1?': 'Proceed' } }, tool_response: {} });
  assert.ok(next());
  card(env, 'Pass gate 1?', 'Proceed');
  card(env, 'Pass gate 1?', 'Wait');
  assert.ok(next(), 'a later answer withdraws the approval');
  assert.ok(denied(run(env, 'pre', { tool_name: 'AskUserQuestion', tool_input: { questions: [], answers: { 'Pass gate 1?': 'Proceed' } } })));
  assert.ok(!denied(run(env, 'pre', { tool_name: 'AskUserQuestion', tool_input: { questions: [] } })));
});

test('an approval passes exactly one gate, once', () => {
  const env = setup(0);
  say(env, 'proceed');
  assert.ok(!denied(write(env, STATE, JSON.stringify(state(1)))));
  writeFileSync(join(env.root, STATE), JSON.stringify(state(1)));
  assert.ok(denied(write(env, STATE, JSON.stringify(state(2)))), 'approval must be used up');
});

test('a later message withdraws an unused approval', () => {
  const env = setup(0);
  say(env, 'confirmed');
  say(env, 'actually change the name');
  assert.ok(denied(write(env, STATE, JSON.stringify(state(1)))));
});

test('negative or long messages are not approvals', () => {
  for (const msg of ["don't proceed", 'do not proceed yet', 'wait before you proceed', `proceed ${'x'.repeat(250)}`]) {
    const env = setup(0);
    say(env, msg);
    assert.ok(denied(write(env, STATE, JSON.stringify(state(1)))), msg);
  }
});

test('the agent cannot skip gates, rewrite history, or bump the phase alone', () => {
  const env = setup(1);
  say(env, 'proceed');
  assert.ok(denied(write(env, STATE, JSON.stringify(state(3)))), 'two gates at once');
  assert.ok(denied(write(env, STATE, JSON.stringify(state(0)))), 'removing a gate');
  assert.ok(denied(write(env, STATE, JSON.stringify({ ...state(1), phase: '4' }))), 'phase without gates');
  const forged = state(1); forged.passedGates[0].by = 'someone else';
  assert.ok(denied(write(env, STATE, JSON.stringify(forged))), 'changing history');
});

test('routine state updates need no approval', () => {
  const env = setup(1);
  assert.ok(!denied(write(env, STATE, JSON.stringify({ ...state(1), nextStep: 'Draft ADRs' }))));
  assert.ok(!denied(run(env, 'pre', { tool_name: 'Edit', tool_input: { file_path: join(env.root, STATE), old_string: '"phase":"1"', new_string: '"phase":"1","nextStep":"x"' } })));
});

test('an Edit that advances a gate is checked too', () => {
  const env = setup(0);
  const before = readFileSync(join(env.root, STATE), 'utf8');
  const after = JSON.stringify(state(1));
  assert.ok(denied(run(env, 'pre', { tool_name: 'Edit', tool_input: { file_path: join(env.root, STATE), old_string: before, new_string: after } })));
});

test('the state file can be created only at the start', () => {
  const env = setup(null);
  mkdirSync(join(env.root, 'documentation'));
  assert.ok(!denied(write(env, STATE, JSON.stringify(state(0)))));
  assert.ok(denied(write(env, STATE, JSON.stringify(state(4)))));
});

test('shell cannot alter the state file', () => {
  const env = setup(3);
  for (const c of [`echo x > ${STATE}`, `rm ${STATE}`, `sed -i '' s/a/b/ ${STATE}`, `python3 -c "open('${STATE}','w')"`, `git checkout -- ${STATE}`]) {
    assert.ok(denied(bash(env, c)), c);
  }
  assert.ok(!denied(bash(env, `cat ${STATE}`)));
});

test('shell rules follow the phase', () => {
  const zero = setup(0);
  for (const c of ['touch a', 'mkdir src', 'git init', 'npm install x', 'echo hi > a.txt', 'npx create-next-app x']) assert.ok(denied(bash(zero, c)), c);
  for (const c of ['ls -la', 'git status', 'cat a 2>/dev/null', 'grep "a > b" f', 'ls 2>&1']) assert.ok(!denied(bash(zero, c)), c);
  const docs = setup(2);
  assert.ok(denied(bash(docs, 'npm install')));
  assert.ok(denied(bash(docs, 'echo x > src/a.ts')));
  assert.ok(!denied(bash(docs, 'echo x > documentation/a.md')));
  const checks = setup(4);
  assert.ok(!denied(bash(checks, 'npm install')));
  assert.ok(denied(bash(checks, 'git push origin x')));
  assert.ok(denied(bash(checks, 'gh pr create')));
  assert.ok(!denied(bash(setup(5), 'git push -u origin chore/shared/a')));
});

test('a corrupt state file blocks work instead of switching the guard off', () => {
  const env = setup(1);
  writeFileSync(join(env.root, STATE), '{ not json');
  assert.ok(denied(write(env, 'documentation/project_brief.md')));
  assert.ok(denied(bash(env, 'ls')));
});

test('approval state stays outside the project', () => {
  const env = setup(0);
  say(env, 'proceed');
  assert.ok(!existsSync(join(env.root, 'gate-approval-s1')));
  assert.ok(existsSync(join(env.data, 'gate-approval-s1')));
});

const repo = () => { const env = setup(null); mkdirSync(join(env.root, '.git')); return env; };
const asRole = (env, role, tool_name, tool_input) => run(env, 'pre', { agent_type: `unslop:${role}`, tool_name, tool_input });
const roleWrite = (env, role, path) => asRole(env, role, 'Write', { file_path: join(env.root, path), content: 'x' });
const roleBash = (env, role, command) => asRole(env, role, 'Bash', { command });

test('each role can change only its own files', () => {
  const env = repo();
  const cases = {
    'eval-author': [['evals/a.test.mjs', 'tests/a.py', 'src/a.test.ts'], ['src/a.ts', 'documentation/a.md']],
    builder: [['src/a.ts', 'apps/api/b.py', 'package.json'], ['evals/a.mjs', 'src/a.test.ts', 'tools/checks/x.mjs', 'documentation/a.md', 'hub/index.html', 'AGENTS.md', '.github/workflows/a.yml']],
    fixer: [['src/a.ts'], ['tests/a.py', 'tools/checks/drift-config.json']],
    scribe: [['documentation/a.md', 'hub/data/plan.json', 'AGENTS.md'], ['src/a.ts', 'documentation/decisions/ADR-1.md', 'documentation/guardrails.md', 'documentation/working_preferences.json']],
    checker: [[], ['src/a.ts', 'tests/a.py']],
    reviewer: [[], ['src/a.ts', 'documentation/a.md']],
  };
  for (const [role, [yes, no]] of Object.entries(cases)) {
    for (const p of yes) assert.ok(!denied(roleWrite(env, role, p)), `${role} should change ${p}`);
    for (const p of no) assert.ok(denied(roleWrite(env, role, p)), `${role} should not change ${p}`);
  }
});

test('role limits hold inside a worktree', () => {
  const env = repo();
  const wt = join(env.root, '.claude/worktrees/agent-1');
  mkdirSync(wt, { recursive: true });
  writeFileSync(join(wt, '.git'), 'gitdir: x');
  const write = (p) => run({ ...env }, 'pre', { cwd: wt, agent_type: 'unslop:builder', tool_name: 'Write', tool_input: { file_path: join(wt, p), content: 'x' } });
  assert.ok(denied(write('tests/a.py')));
  assert.ok(!denied(write('src/a.ts')));
});

test('no agent can push, merge or open a pull request', () => {
  const env = repo();
  for (const role of ['eval-author', 'builder', 'fixer', 'scribe', 'checker', 'reviewer']) {
    for (const c of ['git push origin x', 'git merge main', 'gh pr create']) assert.ok(denied(roleBash(env, role, c)), `${role}: ${c}`);
  }
});

test('shell cannot get around a role limit', () => {
  const env = repo();
  for (const c of ['echo x > evals/a.mjs', 'rm tests/a.py', 'cp /x src/a.test.ts', "sed -i '' s/a/b/ documentation/a.md"]) assert.ok(denied(roleBash(env, 'builder', c)), c);
  assert.ok(!denied(roleBash(env, 'builder', 'git add -A && git commit -m x')));
  assert.ok(!denied(roleBash(env, 'builder', 'node --test evals/a.mjs')));
  for (const c of ['echo x > a.txt', 'git commit -m x', 'rm a']) assert.ok(denied(roleBash(env, 'checker', c)), c);
  assert.ok(!denied(roleBash(env, 'checker', 'npm test 2>&1')));
  assert.ok(!denied(roleBash(env, 'reviewer', 'git diff main...HEAD')));
});

test('an unknown role of this plugin is refused, other agents are untouched', () => {
  const env = repo();
  assert.ok(denied(asRole(env, 'made-up', 'Write', { file_path: join(env.root, 'a'), content: 'x' })));
  assert.ok(!denied(run(env, 'pre', { agent_type: 'Explore', tool_name: 'Write', tool_input: { file_path: join(env.root, 'tests/a'), content: 'x' } })));
  assert.ok(!denied(write(env, 'tests/a.py')), 'the Lead is not limited by roles');
});

const prefs = { agentMode: 'auto', control: 'checkpoints', chatDetail: 'minimal', maxParallel: 3 };
const PREFS = 'documentation/working_preferences.json';

test('preferences can be saved in any phase, with valid values only', () => {
  const env = setup(0);
  assert.ok(!denied(write(env, PREFS, JSON.stringify(prefs))));
  for (const bad of [{ control: 'yolo' }, { chatDetail: 'none' }, { agentMode: 'swarm' }, { maxParallel: 50 }]) {
    assert.ok(denied(write(env, PREFS, JSON.stringify({ ...prefs, ...bad }))), JSON.stringify(bad));
  }
  assert.ok(denied(bash(env, `echo x > ${PREFS}`)));
});

const finish = (env, role) => run(env, 'stop', { agent_type: `unslop:${role}` });
const pr = (env) => bash(env, 'gh pr create --title x');

test('solo work can open a pull request', () => assert.ok(!denied(pr(repo()))));

test('a team pull request needs Checker and Reviewer after the last code change', () => {
  const env = repo();
  finish(env, 'eval-author');
  finish(env, 'builder');
  assert.ok(denied(pr(env)), 'neither ran');
  finish(env, 'checker');
  assert.ok(denied(pr(env)), 'no reviewer');
  finish(env, 'reviewer');
  assert.ok(!denied(pr(env)));
  finish(env, 'fixer');
  assert.ok(denied(pr(env)), 'a fix needs checking again');
  finish(env, 'reviewer');
  assert.ok(denied(pr(env)), 'the checker is still stale');
  finish(env, 'checker');
  assert.ok(!denied(pr(env)));
});

test('agents outside this plugin do not count', () => {
  const env = repo();
  finish(env, 'builder');
  run(env, 'stop', { agent_type: 'Explore' });
  run(env, 'stop', { agent_type: 'other:checker' });
  assert.ok(denied(pr(env)));
});

const spawn = (env, role) => run(env, 'pre', { tool_name: 'Agent', tool_input: { subagent_type: `unslop:${role}`, prompt: 'x' } });

test('Tier 3 cannot start before Tiers 1 and 2', () => {
  const env = repo();
  assert.ok(denied(spawn(env, 'builder')));
  assert.ok(denied(spawn(env, 'eval-author')));
  assert.ok(!denied(spawn(env, 'decomposer')));
  finish(env, 'decomposer');
  assert.ok(denied(spawn(env, 'builder')), 'research still missing');
  assert.ok(!denied(spawn(env, 'researcher')));
  finish(env, 'researcher');
  assert.ok(!denied(spawn(env, 'eval-author')));
});

test('Tier 3 sub-tiers run in order', () => {
  const env = repo();
  finish(env, 'decomposer'); finish(env, 'researcher');
  assert.ok(denied(spawn(env, 'builder')), 'code before evals');
  assert.ok(denied(spawn(env, 'checker')), 'verify before code');
  finish(env, 'eval-author');
  assert.ok(!denied(spawn(env, 'builder')));
  finish(env, 'builder');
  assert.ok(!denied(spawn(env, 'builder')), 'more Builders may follow');
  for (const r of ['fixer', 'reviewer', 'scribe']) assert.ok(denied(spawn(env, r)), `${r} before the Checker`);
  assert.ok(!denied(spawn(env, 'checker')));
  finish(env, 'checker');
  assert.ok(!denied(spawn(env, 'fixer')));
  assert.ok(denied(spawn(env, 'scribe')), 'record before review');
  assert.ok(denied(spawn(env, 'reviewer')), 'reviewer before the Architecture Inspector');
  for (const r of ['architecture-inspector', 'ux-inspector', 'edge-case-inspector']) { assert.ok(!denied(spawn(env, r)), r); finish(env, r); }
  assert.ok(!denied(spawn(env, 'reviewer')));
  finish(env, 'reviewer');
  assert.ok(!denied(spawn(env, 'scribe')));
});

test('a fix sends the task back to Verify and Review', () => {
  const env = repo();
  for (const r of ['decomposer', 'researcher', 'eval-author', 'builder', 'checker', 'reviewer', 'fixer']) finish(env, r);
  for (const r of ['fixer', 'reviewer', 'scribe']) assert.ok(denied(spawn(env, r)), r);
  assert.ok(!denied(spawn(env, 'checker')));
  finish(env, 'checker');
  assert.ok(denied(spawn(env, 'scribe')), 'the review is stale');
  finish(env, 'architecture-inspector');
  assert.ok(!denied(spawn(env, 'reviewer')));
  finish(env, 'reviewer');
  assert.ok(!denied(spawn(env, 'scribe')));
});

test('each new task needs its own Tiers 1 and 2', () => {
  const env = repo();
  finish(env, 'decomposer'); finish(env, 'researcher'); finish(env, 'scribe');
  assert.ok(denied(spawn(env, 'builder')));
});

test('inspectors run alone, wait for the Checker after code changes, and cannot change source', () => {
  const env = repo();
  const inspectors = ['ux-inspector', 'architecture-inspector', 'edge-case-inspector'];
  for (const r of inspectors) assert.ok(!denied(spawn(env, r)), `${r} on its own`);
  finish(env, 'builder');
  for (const r of inspectors) assert.ok(denied(spawn(env, r)), `${r} before the Checker`);
  const as = (role, path) => denied(roleWrite(env, role, path));
  for (const r of ['ux-inspector', 'architecture-inspector']) assert.ok(as(r, 'tests/a.test.ts') && as(r, 'src/a.ts'), r);
  assert.ok(!as('edge-case-inspector', 'tests/stress/orders.test.ts'));
  assert.ok(as('edge-case-inspector', 'src/a.ts'));
  assert.ok(as('edge-case-inspector', 'documentation/guardrails.md'));
});

test('other agents are not held back by tier order', () => {
  assert.ok(!denied(run(repo(), 'pre', { tool_name: 'Agent', tool_input: { subagent_type: 'Explore', prompt: 'x' } })));
});

test('tier agents can write only their own file', () => {
  const env = repo();
  const d = 'documentation/task_runs/P1-1/decomposition.md', r = 'documentation/task_runs/P1-1/research.md';
  assert.ok(!denied(roleWrite(env, 'decomposer', d)));
  assert.ok(!denied(roleWrite(env, 'researcher', r)));
  for (const p of [r, 'src/a.ts', 'documentation/a.md']) assert.ok(denied(roleWrite(env, 'decomposer', p)), p);
  for (const p of [d, 'src/a.ts', 'evals/a.mjs']) assert.ok(denied(roleWrite(env, 'researcher', p)), p);
});

test('the owner force stop refuses every Unslop agent action until resumed', () => {
  const env = repo();
  const read = () => asRole(env, 'checker', 'Read', { file_path: join(env.root, 'a.txt') });
  assert.ok(!denied(read()));
  say(env, '/unslop:stop the checker is looping');
  const r = read();
  assert.ok(denied(r));
  assert.match(r.permissionDecisionReason, /force-stopped.*the checker is looping/);
  assert.ok(denied(spawn(env, 'decomposer')), 'no new Unslop agent');
  assert.ok(!denied(run(env, 'pre', { tool_name: 'Agent', tool_input: { subagent_type: 'Explore', prompt: 'x' } })), 'other agents untouched');
  assert.ok(!denied(bash(env, 'git status')), 'the Lead can still take stock');
  say(env, 'what happened?');
  assert.ok(denied(read()), 'an ordinary message does not lift the stop');
  say(env, '/unslop:stop resume');
  assert.ok(!denied(read()));
  assert.ok(!denied(spawn(env, 'decomposer')));
});

test('a stop command from another plugin or mid-sentence does nothing', () => {
  const env = repo();
  say(env, '/stop');
  say(env, 'please do not /unslop:stop yet');
  assert.ok(!denied(spawn(env, 'decomposer')));
});

test('an agent repeating the same call is stopped as a loop', () => {
  const env = repo();
  const same = () => asRole(env, 'checker', 'Bash', { command: 'npm test' });
  assert.ok(!denied(same()));
  assert.ok(!denied(same()));
  const r = same();
  assert.ok(denied(r));
  assert.match(r.permissionDecisionReason, /loop detected/);
  assert.ok(!denied(asRole(env, 'builder', 'Bash', { command: 'npm test' })), 'another agent has its own count');
});

test('a call repeated often among others is a loop; a finished agent starts afresh', () => {
  const env = repo();
  const call = (c) => asRole(env, 'checker', 'Bash', { command: c });
  let last;
  for (let i = 0; i < 5; i++) { assert.ok(!denied(call(`ls ${i}`))); last = call('npm test'); }
  assert.ok(denied(last));
  finish(env, 'checker');
  assert.ok(!denied(call('npm test')));
});

test('a third fix needs the owner', () => {
  const env = repo();
  for (const r of ['decomposer', 'researcher', 'eval-author', 'builder', 'checker', 'fixer', 'checker', 'fixer', 'checker']) finish(env, r);
  const r = spawn(env, 'fixer');
  assert.ok(denied(r));
  assert.match(r.permissionDecisionReason, /2 fix attempts/);
  say(env, 'proceed');
  assert.ok(!denied(spawn(env, 'fixer')));
});

function gitRepo() {
  const env = setup(null);
  const g = (...args) => spawnSync('git', args, { cwd: env.root, encoding: 'utf8' }).stdout.trim();
  g('init', '-q');
  writeFileSync(join(env.root, '.gitignore'), '.data/\n'); // the hook's own data folder, outside the project in real use
  writeFileSync(join(env.root, 'a.txt'), 'one\n');
  g('add', '-A');
  g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  return { ...env, labels: () => g('for-each-ref', '--format=%(subject)', 'refs/unslop/checkpoints/').split('\n').filter(Boolean) };
}

test('checkpoints are saved before writing agents start and after agents finish', () => {
  const env = gitRepo();
  for (const r of ['decomposer', 'researcher', 'eval-author']) finish(env, r);
  assert.deepEqual(env.labels(), ['after decomposer'], 'unchanged files are not saved again');
  writeFileSync(join(env.root, 'a.txt'), 'two\n');
  assert.ok(!denied(spawn(env, 'builder')));
  writeFileSync(join(env.root, 'a.txt'), 'three\n');
  finish(env, 'builder');
  assert.deepEqual(env.labels().sort(), ['after builder', 'after decomposer', 'before builder']);
  assert.ok(!denied(spawn(env, 'checker')));
  assert.equal(env.labels().length, 3, 'read-only agents get no "before" checkpoint');
});

test('only the owner can roll back', () => {
  const env = gitRepo();
  const restore = 'node tools/unslop-checkpoint.mjs restore 20261130-101010-000';
  assert.ok(denied(bash(env, restore)), 'needs approval');
  assert.ok(!denied(bash(env, 'node tools/unslop-checkpoint.mjs list')));
  assert.ok(!denied(bash(env, 'git revert --no-edit HEAD')), 'ordinary git is untouched outside an Unslop project');
  say(env, 'proceed');
  assert.ok(!denied(bash(env, restore)));
  assert.ok(denied(asRole(env, 'fixer', 'Bash', { command: restore })), 'agents never roll back');
  assert.ok(denied(asRole(env, 'fixer', 'Bash', { command: 'git reset --hard HEAD~1' })));
  const project = setup(6);
  assert.ok(denied(bash(project, 'git revert --no-edit HEAD')), 'in an Unslop project a revert needs approval');
  say(project, 'proceed');
  assert.ok(!denied(bash(project, 'git revert --no-edit HEAD')));
});

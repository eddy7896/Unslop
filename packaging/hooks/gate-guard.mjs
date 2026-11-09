#!/usr/bin/env node
// Enforces the bootstrap gates (00, section 4; 08, section 9) as Claude Code hooks. Zero dependencies.
//   gate-guard.mjs prompt   UserPromptSubmit: notes whether the owner's latest message approves a gate.
//   gate-guard.mjs stop     SubagentStop: records which of this plugin's agents finished.
//   gate-guard.mjs pre      PreToolUse: denies writes and commands the current phase does not allow.
// Gate rules do nothing in a project without documentation/bootstrap_state.json, or once the bootstrap is complete.
// Role rules apply whenever one of this plugin's agents is acting (13-multi-agent-mode.md, section 2).
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

const STATE = 'documentation/bootstrap_state.json';
const PREFS = 'documentation/working_preferences.json';
const PLUGIN_PREFIX = 'project-kit:';
const GATES = ['1', '2', '3', '3b', '4', '5'];
const PHASES = ['0', '1', '2', '2b', '3', '4', 'complete'];
const LOCKFILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'pubspec.lock', 'Cargo.lock', 'go.sum', 'poetry.lock']);

const deny = (reason) => {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Bootstrap gate guard: ${reason}` } }));
  process.exit(0);
};

function dataFile(prefix, sessionId) {
  const dir = process.env.CLAUDE_PLUGIN_DATA || join(homedir(), '.claude', 'project-kit-data');
  mkdirSync(dir, { recursive: true });
  return join(dir, `${prefix}-${String(sessionId || 'none').replace(/[^A-Za-z0-9_-]/g, '_')}`);
}
const approvalFile = (sessionId) => dataFile('gate-approval', sessionId);
const ledgerFile = (sessionId) => dataFile('team-ledger', sessionId);

// Each stage of a team task needs the one before it (13, section 3). A Scribe marks the end of the previous task.
function checkTierOrder(input) {
  const target = String(input.tool_input?.subagent_type || '');
  if (!target.startsWith(PLUGIN_PREFIX)) return;
  const file = ledgerFile(input.session_id);
  const ran = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  const since = ran.slice(ran.lastIndexOf('scribe') + 1);
  const lastWrite = Math.max(since.lastIndexOf('builder'), since.lastIndexOf('fixer'));
  const after = (role) => lastWrite >= 0 && since.lastIndexOf(role) > lastWrite;
  const has = (role) => since.includes(role);
  const STAGES = {
    'eval-author': ['Tier 3.1 Evals', { decomposer: has('decomposer'), researcher: has('researcher') }],
    builder: ['Tier 3.2 Code', { decomposer: has('decomposer'), researcher: has('researcher'), 'eval-author': has('eval-author') }],
    checker: ['Tier 3.3 Verify', { 'builder or fixer': lastWrite >= 0 }],
    fixer: ['A fix', { 'checker (after the last code change)': after('checker') }],
    reviewer: ['Tier 3.4 Review', { 'checker (after the last code change)': after('checker') }],
    scribe: ['Tier 3.5 Record', { 'checker (after the last code change)': after('checker'), 'reviewer (after the last code change)': after('reviewer') }],
  };
  const stage = STAGES[target.slice(PLUGIN_PREFIX.length)];
  if (!stage) return;
  const missing = Object.entries(stage[1]).filter(([, done]) => !done).map(([name]) => name);
  if (missing.length) deny(`${stage[0]} cannot start until ${missing.join(' and ')} finished for this task (13, section 3).`);
}

// A team task's pull request needs a Checker and a Reviewer that finished after the last code change.
function checkPullRequest(input) {
  const command = String(input.tool_input?.command || '').replace(/'[^']*'|"[^"]*"/g, "''");
  if (!/\b(gh\s+pr\s+create|glab\s+mr\s+create)\b/.test(command)) return;
  const file = ledgerFile(input.session_id);
  const ran = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  const lastWrite = Math.max(ran.lastIndexOf('builder'), ran.lastIndexOf('fixer'));
  if (lastWrite < 0) return; // Solo work: no team agents wrote code in this session.
  const missing = ['checker', 'reviewer'].filter((role) => ran.lastIndexOf(role) < lastWrite);
  if (missing.length) deny(`this team task needs ${missing.join(' and ')} to run after the last code change before a pull request (13, section 3).`);
}

function isApproval(prompt) {
  const text = String(prompt || '').trim();
  if (!text || text.length > 200) return false;
  if (/\b(don'?t|do not|not|never|before|wait|stop|no)\b/i.test(text)) return false;
  return /\b(proceed|confirmed|approved?)\b/i.test(text);
}

function allowedAt(n, path) {
  if (n >= 6) return true;
  if (n === 0) return false;
  if (n === 1) return path === 'documentation/project_brief.md' || path.startsWith('documentation/decisions/');
  if (path === 'AGENTS.md' || path === 'CLAUDE.md' || path.startsWith('documentation/')) return true;
  if (n >= 3 && path.startsWith('hub/')) return true;
  if (n >= 4) {
    const name = basename(path);
    if (/^(tools|evals|tests?)\//.test(path) || /\/(tests?|__tests__)\//.test(path) || /\.(test|spec)\.[^/]+$/.test(name)) return true;
    if (name === 'package.json' || LOCKFILES.has(name) || name === '.gitignore' || name === '.env.example') return true;
  }
  return n >= 5 && (path.startsWith('.github/') || basename(path) === 'CODEOWNERS');
}

const isTest = (path) => /^(evals|tests?)\//.test(path) || /\/(tests?|__tests__)\//.test(path) || /\.(test|spec)\.[^/]+$/.test(basename(path));
const isSourceOnlyForbidden = (path) => isTest(path) || /^(tools|documentation|hub|\.github)\//.test(path) || ['AGENTS.md', 'CLAUDE.md', 'CODEOWNERS'].includes(basename(path));
const taskRunFile = (name) => (path) => new RegExp(`^documentation/task_runs/[^/]+/${name}$`).test(path);
const ROLES = {
  decomposer: taskRunFile('decomposition\\.md'),
  researcher: taskRunFile('research\\.md'),
  'eval-author': isTest,
  builder: (path) => !isSourceOnlyForbidden(path),
  fixer: (path) => !isSourceOnlyForbidden(path),
  scribe: (path) => (path === 'AGENTS.md' || /^(documentation|hub)\//.test(path)) && !/^documentation\/(decisions\/|guardrails\.md|hallucination_checks\.md|bootstrap_state\.json|working_preferences\.json)/.test(path),
  checker: () => false,
  reviewer: () => false,
};

// Path inside whichever checkout holds the file, so a worktree counts the same as the main checkout.
function repoPath(base, raw) {
  const abs = isAbsolute(raw) ? raw : resolve(base, raw);
  for (let dir = dirname(abs); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return relative(dir, abs).split('\\').join('/');
    if (dir === dirname(dir)) return null;
  }
}

function checkRole(role, input) {
  const allowed = ROLES[role];
  if (!allowed) deny(`unknown agent role: ${role}.`);
  const t = input.tool_input || {};
  const base = input.cwd || process.cwd();
  const raw = t.file_path || t.notebook_path;
  if (raw) {
    const path = repoPath(base, raw);
    if (path && !allowed(path)) deny(`the ${role} role may not change ${path} (13, section 2). Report this to the Lead.`);
    return;
  }
  if (input.tool_name !== 'Bash') return;
  const bare = String(t.command || '').replace(/'[^']*'|"[^"]*"/g, "''");
  const quiet = bare.replace(/\d*>&\d+/g, '').replace(/\d*>\s*\/dev\/null/g, '');
  if (/\bgit\s+(push|merge|rebase|pull)\b|\bgh\s+pr\b/.test(bare)) deny(`the ${role} role may not push, merge or open pull requests. The Lead does that.`);
  const verb = />|\b(rm|mv|cp|touch|tee|truncate)\b|\bsed\b[^|;&]*\s-i/.test(quiet);
  if (['checker', 'reviewer'].includes(role) && (verb || /\bgit\s+(add|commit|checkout|switch|stash|restore|clean|reset|apply)\b/.test(bare))) deny(`the ${role} role changes nothing. Report this to the Lead.`);
  if (!verb) return;
  for (const token of quiet.split(/[\s;&|<>()]+/).filter((x) => x.includes('/') || /\.[A-Za-z0-9]+$/.test(x))) {
    const path = repoPath(base, token);
    if (path && !allowed(path)) deny(`the ${role} role may not change ${path} (13, section 2). Report this to the Lead.`);
  }
}

function checkPrefs(input, root) {
  const file = join(root, PREFS);
  const prefs = JSON.parse(nextContent(input, existsSync(file) ? readFileSync(file, 'utf8') : null));
  const valid = { agentMode: ['auto', 'solo', 'team'], control: ['step', 'checkpoints', 'autonomous'], chatDetail: ['minimal', 'standard', 'detailed'] };
  for (const [key, options] of Object.entries(valid)) if (!options.includes(prefs[key])) throw new Error(`${key} must be one of ${options.join(', ')}`);
  if (!Number.isInteger(prefs.maxParallel) || prefs.maxParallel < 1 || prefs.maxParallel > 5) throw new Error('maxParallel must be 1 to 5');
}

function readState(root) {
  const state = JSON.parse(readFileSync(join(root, STATE), 'utf8'));
  validateShape(state);
  return state;
}

function validateShape(state) {
  if (!Array.isArray(state.passedGates)) throw new Error('passedGates must be a list');
  const n = state.passedGates.length;
  if (n > GATES.length) throw new Error('too many passed gates');
  state.passedGates.forEach((g, i) => { if (g.gate !== GATES[i]) throw new Error(`gates must pass in order; expected ${GATES[i]}, found ${g.gate}`); });
  if (state.phase !== PHASES[n]) throw new Error(`phase must be ${PHASES[n]} after ${n} passed gates, found ${state.phase}`);
  if (n < GATES.length && state.gate !== GATES[n]) throw new Error(`next gate must be ${GATES[n]}, found ${state.gate}`);
}

function nextContent(input, current) {
  const t = input.tool_input || {};
  if (input.tool_name === 'Write') return t.content;
  if (current === null) throw new Error('the state file does not exist yet, so it cannot be edited');
  const edits = input.tool_name === 'MultiEdit' ? t.edits : [t];
  let text = current;
  for (const e of edits) {
    if (!text.includes(e.old_string)) throw new Error('edit text not found in the state file');
    text = e.replace_all ? text.split(e.old_string).join(e.new_string) : text.replace(e.old_string, () => e.new_string);
  }
  return text;
}

function checkStateWrite(input, root) {
  const file = join(root, STATE);
  const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
  const next = JSON.parse(nextContent(input, current));
  validateShape(next);
  const before = current === null ? [] : JSON.parse(current).passedGates;
  if (next.passedGates.length < before.length || JSON.stringify(next.passedGates.slice(0, before.length)) !== JSON.stringify(before)) throw new Error('passed gates cannot be changed or removed');
  const added = next.passedGates.length - before.length;
  if (added === 0) return;
  if (added > 1) throw new Error('only one gate can pass at a time');
  const marker = approvalFile(input.session_id);
  if (!existsSync(marker)) throw new Error(`gate ${GATES[before.length]} needs the owner's approval in their latest message (for example "proceed")`);
  rmSync(marker); // One approval passes one gate.
}

function projectPath(root, base, raw) {
  const abs = isAbsolute(raw) ? raw : resolve(base, raw);
  const rel = relative(root, abs).split('\\').join('/');
  return rel.startsWith('..') || isAbsolute(rel) ? null : rel;
}

function checkBash(command, n, root, base) {
  const bare = command.replace(/'[^']*'|"[^"]*"/g, "''");
  const noFdRedirects = bare.replace(/\d*>&\d+/g, '').replace(/\d*>\s*\/dev\/null/g, '');
  const writesAnything = /\b(rm|mv|cp|tee|touch|truncate|perl|python3?|node|ruby|dd)\b|\bsed\b[^|;&]*\s-i|\bgit\s+(checkout|restore|rm|mv|clean|reset)\b|>/;
  if (/bootstrap_state\.json|working_preferences\.json/.test(command) && writesAnything.test(noFdRedirects)) return 'the state and preferences files can only be changed with the file-editing tools, so each change can be checked';
  if (n >= 6) return null;

  if (n < 2 && (/>/.test(noFdRedirects) || /\b(touch|mkdir|rm|mv|cp|tee|ln|chmod|truncate)\b|\bsed\b[^|;&]*\s-i|\bgit\s+(init|add|commit|merge|rebase|checkout\s+-b|switch\s+-c|branch\s+\S)/.test(bare))) {
    return `no files or repository changes are allowed before gate ${GATES[n]}`;
  }
  if (n < 4 && /\b(npm|pnpm|yarn|bun)\s+(i|install|add|create|init)\b|\bnpx\s+create-|\bpipx?3?\s+install\b|\bbrew\s+install\b|\bcargo\s+(add|install|new|init)\b|\bgo\s+(get|install)\b|\bflutter\s+(create|pub\s+add)\b|\bdotnet\s+new\b/.test(bare)) {
    return `installing or scaffolding is not allowed before gate ${GATES[n]}`;
  }
  if (n < 5 && /\bgit\s+push\b|\bgh\s+pr\s+(create|merge)\b/.test(bare)) return `pushing or opening a pull request is not allowed before gate ${GATES[n]}`;

  for (const [, target] of noFdRedirects.matchAll(/(?:>>?|\btee\s+(?:-a\s+)?)\s*([^\s;&|'"]+)/g)) {
    const path = projectPath(root, base, target);
    if (path && path !== STATE && !allowedAt(n, path)) return `phase ${PHASES[n]} does not allow writing ${path}; gate ${GATES[n]} comes first`;
  }
  return null;
}

function pre(input) {
  const agent = String(input.agent_type || '');
  if (agent.startsWith(PLUGIN_PREFIX)) checkRole(agent.slice(PLUGIN_PREFIX.length), input);
  else if (input.tool_name === 'Bash') checkPullRequest(input);
  if (input.tool_name === 'Agent' || input.tool_name === 'Task') checkTierOrder(input);
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const stateExists = existsSync(join(root, STATE));
  const tool = input.tool_name;
  const t = input.tool_input || {};
  const fileRaw = t.file_path || t.notebook_path;
  const base = input.cwd || root;
  if (fileRaw && projectPath(root, base, fileRaw) === STATE) {
    try { checkStateWrite(input, root); } catch (e) { deny(`${e.message}. The state file was not changed.`); }
    return;
  }
  if (fileRaw && projectPath(root, base, fileRaw) === PREFS) {
    try { checkPrefs(input, root); } catch (e) { deny(`${e.message}. The preferences file was not changed.`); }
    return;
  }
  if (!stateExists) return;

  const n = readState(root).passedGates.length;
  if (tool === 'Bash') {
    const problem = checkBash(String(t.command || ''), n, root, base);
    if (problem) deny(`${problem}. Finish the current gate and wait for the owner.`);
    return;
  }
  if (fileRaw) {
    const path = projectPath(root, base, fileRaw);
    if (path && !allowedAt(n, path)) deny(`phase ${PHASES[n]} does not allow writing ${path}. Gate ${GATES[n]} must pass first, and only the owner can pass it.`);
  }
}

function main() {
  const mode = process.argv[2];
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
    if (mode === 'prompt') {
      const marker = approvalFile(input.session_id);
      if (isApproval(input.prompt)) writeFileSync(marker, new Date().toISOString());
      else rmSync(marker, { force: true });
      return;
    }
    if (mode === 'stop') {
      const agent = String(input.agent_type || '');
      if (agent.startsWith(PLUGIN_PREFIX)) appendFileSync(ledgerFile(input.session_id), `${agent.slice(PLUGIN_PREFIX.length)}\n`);
      return;
    }
    pre(input);
  } catch (e) {
    if (mode !== 'pre') return;
    const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
    if (String(input.agent_type || '').startsWith(PLUGIN_PREFIX) || existsSync(join(root, STATE))) deny(`could not check this action (${e.message}). Ask the owner to look at ${STATE}.`);
  }
}

main();

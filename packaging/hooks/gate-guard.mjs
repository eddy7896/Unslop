#!/usr/bin/env node
// Enforces the bootstrap gates (00, section 4; 08, section 9) as Claude Code hooks. Zero dependencies.
//   gate-guard.mjs prompt   UserPromptSubmit: notes whether the owner's latest message approves a gate,
//                           and turns the force stop (/unslop:stop) on or off.
//   gate-guard.mjs answer   PostToolUse (AskUserQuestion): notes an approval the owner selected on a question card.
//   gate-guard.mjs stop     SubagentStop: records which of this plugin's agents finished.
//   gate-guard.mjs pre      PreToolUse: denies writes and commands the current phase does not allow,
//                           every action of this plugin's agents while the force stop is on,
//                           and an agent's calls once it repeats itself (13-multi-agent-mode.md, section 5).
// Checkpoints: before a writing agent starts and after any of this plugin's agents finishes, the files are
// snapshotted with unslop-checkpoint.mjs so the owner can /unslop:recall and /unslop:rollback. A restore or
// a git revert needs the owner's approval in their latest message, and this plugin's agents may never roll back.
// Gate rules do nothing in a project without documentation/bootstrap_state.json, or once the bootstrap is complete.
// Role rules apply whenever one of this plugin's agents is acting (13-multi-agent-mode.md, section 2).
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const STATE = 'documentation/bootstrap_state.json';
const PREFS = 'documentation/working_preferences.json';
const PLUGIN_PREFIX = 'unslop:';
const GATES = ['1', '2', '3', '3b', '4', '5'];
const PHASES = ['0', '1', '2', '2b', '3', '4', 'complete'];
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Bash', 'Agent', 'Task']);
// Loop limits for this plugin's agents: the same call this many times in a row, the same call this many
// times among the recent calls, and the most calls one agent may make before it must report back.
const SAME_IN_A_ROW = 3;
const SAME_RECENT = 5;
const RECENT = 20;
const MAX_CALLS = 250;
const MAX_FIXES = 2;
const WRITERS = new Set(['eval-author', 'builder', 'fixer', 'scribe', 'edge-case-inspector']);
const HERE = dirname(fileURLToPath(import.meta.url));
const CHECKPOINT = [join(HERE, 'unslop-checkpoint.mjs'), join(HERE, '..', '..', 'scripts', 'unslop-checkpoint.mjs')].find((p) => existsSync(p));
const ROLLBACK = /\bunslop-checkpoint\.mjs\b[^;&|]*\brestore\b/;
const REVERT = /\bgit\s+(revert|reset\s+--hard)\b/;
const LOCKFILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'pubspec.lock', 'Cargo.lock', 'go.sum', 'poetry.lock']);

const deny = (reason) => {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Bootstrap gate guard: ${reason}` } }));
  process.exit(0);
};

function dataFile(prefix, sessionId) {
  const dir = process.env.CLAUDE_PLUGIN_DATA || join(homedir(), '.claude', 'unslop-data');
  mkdirSync(dir, { recursive: true });
  return join(dir, `${prefix}-${String(sessionId || 'none').replace(/[^A-Za-z0-9_-]/g, '_')}`);
}
const approvalFile = (sessionId) => dataFile('gate-approval', sessionId);
const ledgerFile = (sessionId) => dataFile('team-ledger', sessionId);
const haltFile = (sessionId) => dataFile('halt', sessionId);
const callsFile = (input) => dataFile('calls', `${input.session_id}-${input.agent_id || input.agent_type}`);

// The owner's force stop: "/unslop:stop [reason]" turns it on, "/unslop:stop resume" (or clear, off) turns it off.
function readStopCommand(prompt) {
  const m = String(prompt || '').trim().match(/^\/unslop:stop\b\s*(.*)$/is);
  if (!m) return null;
  const rest = m[1].trim();
  return /^(resume|clear|off)\b/i.test(rest) ? { on: false } : { on: true, reason: rest };
}

function checkHalt(input, agent) {
  const file = haltFile(input.session_id);
  if (!existsSync(file)) return;
  const reason = readFileSync(file, 'utf8').trim();
  const why = reason ? ` (${reason})` : '';
  if (agent) deny(`the owner force-stopped all agents${why}. Do nothing more: end now and report what you finished, what is half done, and the files you touched.`);
  const target = String(input.tool_input?.subagent_type || '');
  if ((input.tool_name === 'Agent' || input.tool_name === 'Task') && target.startsWith(PLUGIN_PREFIX)) deny(`the owner force-stopped all agents${why}. Start no agents until the owner runs /unslop:stop resume.`);
}

// Snapshot the files so the owner can roll back. Never blocks: a failed checkpoint is skipped.
function checkpoint(cwd, label) {
  if (!CHECKPOINT) return;
  spawnSync(process.execPath, [CHECKPOINT, 'save', label, '--quiet'], { cwd, stdio: 'ignore', timeout: 20000 });
}

// Rolling back is the owner's call: this plugin's agents never do it, and the Lead needs the owner's approval.
function checkRollback(input, ours, root) {
  if (input.tool_name !== 'Bash') return;
  const command = String(input.tool_input?.command || '');
  const restore = ROLLBACK.test(command);
  const revert = REVERT.test(command.replace(/'[^']*'|"[^"]*"/g, "''"));
  if (!restore && !revert) return;
  if (ours) deny('agents may not roll back, revert or hard-reset. Report to the Lead; only the owner decides a rollback (/unslop:rollback).');
  if (revert && !existsSync(join(root, STATE))) return; // Not an Unslop project: leave ordinary git alone.
  if (!existsSync(approvalFile(input.session_id))) deny('a rollback changes files back and needs the owner\'s approval. Show the preview, then ask with a question card whose question names the rollback (/unslop:rollback).');
}

// An agent that repeats the same call, or keeps going far past a normal task, is stopped and must report back.
function checkLoop(input) {
  const file = callsFile(input);
  const key = createHash('sha1').update(`${input.tool_name}\0${JSON.stringify(input.tool_input || {})}`).digest('hex').slice(0, 16);
  const calls = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  calls.push(key);
  writeFileSync(file, `${calls.slice(-MAX_CALLS - 1).join('\n')}\n`);
  const row = calls.slice(-SAME_IN_A_ROW);
  const how = `Stop retrying. Report to the Lead what you tried, the exact error or output, and what you think blocks you (13, section 5).`;
  if (row.length === SAME_IN_A_ROW && row.every((k) => k === key)) deny(`loop detected: this is the same ${input.tool_name} call ${SAME_IN_A_ROW} times in a row. ${how}`);
  if (calls.slice(-RECENT).filter((k) => k === key).length >= SAME_RECENT) deny(`loop detected: this ${input.tool_name} call repeated ${SAME_RECENT} times in your last ${RECENT} calls. ${how}`);
  if (calls.length > MAX_CALLS) deny(`this agent has made more than ${MAX_CALLS} calls, which is far past a normal task. ${how}`);
}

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
  // Inspectors may also run on their own; once code changed in this task they inspect only what the Checker has run.
  const inspect = ['Tier 3.4 Inspect', lastWrite >= 0 ? { 'checker (after the last code change)': after('checker') } : {}];
  const STAGES = {
    'eval-author': ['Tier 3.1 Evals', { decomposer: has('decomposer'), researcher: has('researcher') }],
    builder: ['Tier 3.2 Code', { decomposer: has('decomposer'), researcher: has('researcher'), 'eval-author': has('eval-author') }],
    checker: ['Tier 3.3 Verify', { 'builder or fixer': lastWrite >= 0 }],
    fixer: ['A fix', { 'checker (after the last code change)': after('checker') }],
    'ux-inspector': inspect,
    'architecture-inspector': inspect,
    'edge-case-inspector': inspect,
    reviewer: ['Tier 3.4 Review', { 'checker (after the last code change)': after('checker'), 'architecture-inspector (after the last code change)': after('architecture-inspector') }],
    scribe: ['Tier 3.5 Record', { 'checker (after the last code change)': after('checker'), 'reviewer (after the last code change)': after('reviewer') }],
  };
  const role = target.slice(PLUGIN_PREFIX.length);
  const stage = STAGES[role];
  if (!stage) return;
  const fixes = since.filter((r) => r === 'fixer').length;
  if (role === 'fixer' && fixes >= MAX_FIXES && !existsSync(approvalFile(input.session_id))) deny(`${fixes} fix attempts have not made the checks pass. Stop and ask the owner; a third fix needs their approval on a question card that names the fix (13, section 3).`);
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
  'ux-inspector': () => false,
  'architecture-inspector': () => false,
  'edge-case-inspector': (path) => isTest(path),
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
  if (['checker', 'reviewer', 'ux-inspector', 'architecture-inspector'].includes(role) && (verb || /\bgit\s+(add|commit|checkout|switch|stash|restore|clean|reset|apply)\b/.test(bare))) deny(`the ${role} role changes nothing. Report this to the Lead.`);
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
  if (!existsSync(marker)) throw new Error(`gate ${GATES[before.length]} needs the owner's approval in their latest message (a question card that names the gate; 07, section 6)`);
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

// An approval selected on a question card (07, section 6). Only the answer the tool returned counts, the card must
// name what is being approved, and the selected label must be an approval and nothing else.
const APPROVABLE = /\b(gate|roll ?back|restore|revert|fix)\b/i;
const APPROVAL_LABEL = /^(proceed|approve|confirm)$/i;
function cardApproval(response) {
  const answers = response && typeof response === 'object' ? response.answers : null;
  if (!answers || typeof answers !== 'object') return null;
  const entries = Object.entries(answers);
  if (!entries.length) return null;
  return entries.some(([question, answer]) => APPROVABLE.test(question) && APPROVAL_LABEL.test(String(answer).replace(/\s*\(recommended\)\s*$/i, '').trim()));
}

function pre(input) {
  const agent = String(input.agent_type || '');
  const ours = agent.startsWith(PLUGIN_PREFIX);
  checkHalt(input, ours);
  if (ours) checkLoop(input);
  if (input.tool_name === 'AskUserQuestion' && Object.keys(input.tool_input?.answers || {}).length) deny('a question card must not arrive with its answer filled in. Ask again without answers and let the owner choose.');
  if (!WRITE_TOOLS.has(input.tool_name)) return;
  checkRollback(input, ours, process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (ours) checkRole(agent.slice(PLUGIN_PREFIX.length), input);
  else if (input.tool_name === 'Bash') checkPullRequest(input);
  if (input.tool_name === 'Agent' || input.tool_name === 'Task') {
    checkTierOrder(input);
    const target = String(input.tool_input?.subagent_type || '');
    if (target.startsWith(PLUGIN_PREFIX) && WRITERS.has(target.slice(PLUGIN_PREFIX.length))) checkpoint(input.cwd || process.cwd(), `before ${target.slice(PLUGIN_PREFIX.length)}`);
  }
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
      const stop = readStopCommand(input.prompt);
      if (stop?.on) writeFileSync(haltFile(input.session_id), `${stop.reason.slice(0, 200)}\n`);
      else if (stop) rmSync(haltFile(input.session_id), { force: true });
      const marker = approvalFile(input.session_id);
      if (isApproval(input.prompt)) writeFileSync(marker, new Date().toISOString());
      else rmSync(marker, { force: true });
      return;
    }
    if (mode === 'answer') {
      if (input.tool_name !== 'AskUserQuestion' || input.agent_id || String(input.agent_type || '').startsWith(PLUGIN_PREFIX)) return;
      const approved = cardApproval(input.tool_response);
      if (approved === null) return;
      const marker = approvalFile(input.session_id);
      if (approved) writeFileSync(marker, new Date().toISOString());
      else rmSync(marker, { force: true });
      return;
    }
    if (mode === 'stop') {
      const agent = String(input.agent_type || '');
      if (agent.startsWith(PLUGIN_PREFIX)) {
        appendFileSync(ledgerFile(input.session_id), `${agent.slice(PLUGIN_PREFIX.length)}\n`);
        rmSync(callsFile(input), { force: true });
        checkpoint(input.cwd || process.cwd(), `after ${agent.slice(PLUGIN_PREFIX.length)}`);
      }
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

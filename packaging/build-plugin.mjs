#!/usr/bin/env node
// Builds the Claude Code marketplace and plugin from the numbered kit files, then verifies the result.
// The kit files stay the source of truth: never edit dist/ by hand.
// Usage, from the kit root: node packaging/build-plugin.mjs [--out dist/engineering-kit]
//        Verify only:       node packaging/build-plugin.mjs --verify dist/engineering-kit
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = 'project-kit';
const MARKETPLACE = 'engineering-kit';
const PUBLISHER = 'Easyio Technologies';
const DESCRIPTION = 'Takes a new software project from idea to a documented, guarded and tested repository, then keeps every later task under the same rules. An interview, architecture proposal, documents, Project Hub, automated checks and git workflow each pass through an owner approval, six gates in all, and nothing is built before its gate. Each task then runs in order: decompose, research, evals, code, verify, review and record. It can run solo or with eight specialist agents, and you choose how much control you keep and how much appears in chat. Hooks block work past the current gate, keep each agent to its own files and enforce the stage order. Merging and deploying stay with you.';
const MAX_LINES = 500; // Claude Code's recommended SKILL.md limit.
const MAX_TOKENS = 5000; // Compaction keeps only this much of an invoked skill.

const read = (name) => readFileSync(join(KIT, name), 'utf8');
const kitFiles = () => readdirSync(KIT).filter((f) => /^\d\d-.*\.md$/.test(f)).sort();
const byNumber = (n) => kitFiles().find((f) => f.startsWith(`${n}-`));

function version() {
  const m = read('README.md').match(/^Version (\d+\.\d+)/m);
  if (!m) throw new Error('README.md has no "Version x.y" line');
  return m[1];
}

function frontmatter(fields) {
  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${typeof v === 'boolean' ? v : JSON.stringify(v)}`);
  return `---\n${lines.join('\n')}\n---\n\n`;
}

const paths = `Files for this skill are in \`\${CLAUDE_SKILL_DIR}\`. In the text below, a two-digit name such as \`09\` means the file with that number in \`references/\`, and \`hub-template/\` means \`assets/hub-template/\`.\n\n`;

function writeSkill(root, name, { meta, body, references }) {
  const dir = join(root, 'skills', name);
  mkdirSync(join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), frontmatter(meta) + paths + body);
  for (const n of references) cpSync(join(KIT, byNumber(n)), join(dir, 'references', byNumber(n)));
  return dir;
}

function build(out) {
  rmSync(out, { recursive: true, force: true });
  const plugin = join(out, 'plugins', PLUGIN);
  const v = version();

  const writeMarketplace = (root, source) => {
    mkdirSync(join(root, '.claude-plugin'), { recursive: true });
    writeFileSync(join(root, '.claude-plugin', 'marketplace.json'), JSON.stringify({
      name: MARKETPLACE,
      description: 'Internal engineering skills.',
      owner: { name: PUBLISHER },
      plugins: [{ name: PLUGIN, displayName: PUBLISHER, source, description: DESCRIPTION, version: v, author: { name: PUBLISHER } }],
    }, null, 2) + '\n');
  };
  writeMarketplace(out, `./plugins/${PLUGIN}`);
  // Git installs read the marketplace at the repository root, so it points into the built folder.
  const fromKit = relative(KIT, plugin).split('\\').join('/');
  if (!fromKit.startsWith('..')) writeMarketplace(KIT, `./${fromKit}`);

  mkdirSync(join(plugin, '.claude-plugin'), { recursive: true });
  writeFileSync(join(plugin, '.claude-plugin', 'plugin.json'), JSON.stringify({
    name: PLUGIN,
    displayName: PUBLISHER,
    version: v,
    description: DESCRIPTION,
    author: { name: PUBLISHER },
    icon: './logo.png',
  }, null, 2) + '\n');
  cpSync(join(KIT, 'packaging', 'logo.png'), join(plugin, 'logo.png'));

  writeFileSync(join(plugin, 'README.md'), `# project-kit\n\nGenerated from the project bootstrap kit, version ${v}. Do not edit this folder; change the kit and rebuild.\n\n${DESCRIPTION}\n\n## Commands\n\n- \`/project-kit:bootstrap [idea]\`: start or resume a project through the six approval gates.\n- \`/project-kit:task <ID>\`: work on one plan task under the operating protocol.\n- \`/project-kit:hub-refresh\`: bring the Project Hub up to date.\n\n## The six gates\n\n1. Project Brief confirmed\n2. Architecture approved\n3. Documents reviewed\n3b. Project Hub live\n4. Checks green\n5. Git workflow enforced\n\n## How a task runs\n\n| Stage | Agent | Output |\n|---|---|---|\n| 1 Decompose | Decomposer | sub-problems, file ownership, order, unknowns |\n| 2 Research | Researcher | each unknown answered with evidence |\n| 3.1 Evals | Eval author | tests shown failing before the code exists |\n| 3.2 Code | Builders | one module each, in separate worktrees |\n| 3.3 Verify | Checker, Fixer | full checks; at most two fix attempts, then ask |\n| 3.4 Review | Reviewer | diff compared with the task, ADRs and guardrails |\n| 3.5 Record | Scribe | status, documents and Project Hub updated |\n\nThe first time, the agent asks three things: solo or team, how much control you keep (each stage, checkpoints or autonomous), and how much it writes in chat.\n\n## Requirements and limits\n\n- Hooks need \`node\` on the machine and a Claude Code surface that runs plugin hooks.\n- Control and chat-detail settings are followed as instructions; hooks do not enforce them.\n- Solo tasks follow the stage order as instructions only.\n- This kit has not yet been run end to end on a fresh project. Pilot it on a small, low-risk one first.\n`);

  cpSync(join(KIT, 'packaging', 'hooks'), join(plugin, 'hooks'), { recursive: true });
  cpSync(join(KIT, 'packaging', 'agents'), join(plugin, 'agents'), { recursive: true });

  const master = read('00-master-system-prompt.md').replace(/\]\((\d\d-[^)]+)\)/g, '](references/$1)').replace('](hub-template/index.html)', '](assets/hub-template/index.html)');
  const bootstrap = writeSkill(plugin, 'bootstrap', {
    meta: {
      name: 'bootstrap',
      'allowed-tools': 'Read',
      description: 'Start a new software project through a gated interview, architecture approval, documents, guardrails, Project Hub, checks and git workflow, or resume one in progress. Use only when explicitly asked to bootstrap a project.',
      'argument-hint': '[rough project idea]',
      'disable-model-invocation': true,
    },
    body: master,
    references: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13'],
  });
  cpSync(join(KIT, 'hub-template'), join(bootstrap, 'assets', 'hub-template'), { recursive: true });
  cpSync(join(KIT, 'scripts'), join(bootstrap, 'scripts'), { recursive: true });

  writeSkill(plugin, 'task', {
    meta: {
      name: 'task',
      'allowed-tools': 'Read',
      description: 'Work on one task from a bootstrapped project\'s plan by task ID: read, plan, evals first, build, check, document, open a pull request and report. Use only when explicitly asked to run a task this way.',
      'argument-hint': '[task ID, for example P1-3a]',
      'disable-model-invocation': true,
    },
    body: `The task to work on is the argument below. If there is none, read the plan and ask which task to take. Read the working preferences first, as section 4 below says. Solo or team, every task runs in three tiers: decompose, research, build (evals, code, verify, review, record). If the preferences call for a team, every stage in [13](references/${byNumber('13')}) is required: read it before step 1, and never do an agent's stage yourself. For definition-of-done item 7, follow the \`hub-refresh\` skill. Phase, gate and plan-change rules are in [08](references/${byNumber('08')}).\n\n${read('07-agent-operating-protocol.md')}`,
    references: ['08', '12', '13'],
  });

  writeSkill(plugin, 'hub-refresh', {
    meta: {
      name: 'hub-refresh',
      'allowed-tools': 'Read',
      description: 'Refresh a bootstrapped project\'s Project Hub after a task, pull request or state change: plan data, git facts, screens, diagrams and owner reviews. Use when a task finishes or the hub is stale.',
    },
    body: `# Refresh the Project Hub

1. Read \`documentation/live_documents.md\` in the project to find where this hub lives and how it is written.
2. Follow the refresh routine in [09, section 5](references/${byNumber('09')}), in order. Skip a step only when nothing it covers changed, and say so.
3. Use the shapes and the versioned-write protocol in [10](references/${byNumber('10')}). Never overwrite a document without checking its version.
4. Read git facts with the commands in [11, section 3](references/${byNumber('11')}). If the host cannot be read, write "unverified: could not read the host"; do not reuse old facts.
5. Never put secrets, tokens or real personal data on the hub.
6. Before saying the hub is current, go through the checklist in [11, section 5](references/${byNumber('11')}).
7. End by saying what changed on the hub and what could not be verified.
`,
    references: ['09', '10', '11'],
  });
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

export function verify(out) {
  const problems = [];
  const plugin = join(out, 'plugins', PLUGIN);
  const json = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { problems.push(`missing or invalid JSON: ${relative(out, p)}`); return {}; } };
  const market = json(join(out, '.claude-plugin', 'marketplace.json'));
  const manifest = json(join(plugin, '.claude-plugin', 'plugin.json'));
  const entry = (market.plugins || [])[0] || {};
  if (entry.name !== manifest.name) problems.push('marketplace entry name differs from plugin.json name');
  if (entry.version !== manifest.version) problems.push('marketplace entry version differs from plugin.json version');
  if (!market.owner?.name) problems.push('marketplace owner.name is missing');

  json(join(plugin, 'hooks', 'hooks.json'));
  if (!existsSync(join(plugin, 'hooks', 'gate-guard.mjs'))) problems.push('hooks/gate-guard.mjs is missing');

  for (const role of ['decomposer', 'researcher', 'eval-author', 'builder', 'checker', 'fixer', 'reviewer', 'scribe']) {
    const file = join(plugin, 'agents', `${role}.md`);
    if (!existsSync(file)) { problems.push(`agent missing: ${role}`); continue; }
    const text = readFileSync(file, 'utf8');
    for (const key of ['name', 'description', 'tools', 'model']) if (!new RegExp(`^${key}: .+`, 'm').test(text)) problems.push(`agent ${role} has no ${key}`);
  }

  const files = existsSync(out) ? walk(out) : [];
  for (const f of files) if (f.endsWith('.DS_Store')) problems.push(`stray file: ${relative(out, f)}`);
  const skills = files.filter((f) => f.endsWith('/SKILL.md'));
  if (skills.length !== 3) problems.push(`expected 3 skills, found ${skills.length}`);
  for (const file of skills) {
    const at = relative(out, file);
    const text = readFileSync(file, 'utf8');
    const head = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!head) { problems.push(`${at}: no frontmatter on line 1`); continue; }
    const desc = head[1].match(/^description: (.*)$/m);
    if (!desc) problems.push(`${at}: no description`);
    else if (JSON.parse(desc[1]).length > 1536) problems.push(`${at}: description over 1536 characters`);
    if (text.split('\n').length > MAX_LINES) problems.push(`${at}: over ${MAX_LINES} lines`);
    if (text.length / 4 > MAX_TOKENS) problems.push(`${at}: about ${Math.round(text.length / 4)} tokens, over ${MAX_TOKENS}`);
    if (/\$\d|!`/.test(text.slice(head[0].length))) problems.push(`${at}: contains text that skill substitution would change`);
    for (const [, target] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (!/^[a-z]+:/i.test(target) && !existsSync(join(dirname(file), target))) problems.push(`${at}: broken link: ${target}`);
    }
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const flag = (n) => (argv.indexOf(n) >= 0 ? argv[argv.indexOf(n) + 1] : null);
  const verifyOnly = flag('--verify');
  const out = resolve(verifyOnly || flag('--out') || join(KIT, 'dist', MARKETPLACE));
  if (!verifyOnly) build(out);
  const problems = verify(out);
  for (const p of problems) console.log(`error [package] ${p}`);
  console.log(problems.length ? `package: ${problems.length} problems` : `package: ok at ${out}`);
  process.exit(problems.length ? 1 : 0);
}

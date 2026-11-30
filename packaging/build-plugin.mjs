#!/usr/bin/env node
// Builds the Claude Code marketplace and plugin from the numbered kit files, then verifies the result.
// The kit files stay the source of truth: never edit dist/ by hand.
// Usage, from the kit root: node packaging/build-plugin.mjs [--out dist/unslop]
//        Verify only:       node packaging/build-plugin.mjs --verify dist/unslop
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = 'unslop';
const MARKETPLACE = 'unslop';
const PUBLISHER = 'Easyio Technologies';
const DISPLAY_NAME = 'Unslop';
const DESCRIPTION = 'Takes a new project from idea to a documented, guarded and tested repository through six owner-approved gates, then runs every task in order: decompose, research, evals, code, verify, review, record. Work solo or with eight specialist agents, and choose how much control you keep and how much appears in chat. Hooks block work past the current gate, keep each agent to its own files and enforce the stage order. Merging and deploying stay with you.';
const MAX_DESCRIPTION = 500; // Limit on plugin uploads.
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

const ref = (n, section = '') => `[${n}${section ? `, section ${section}` : ''}](references/${byNumber(n)})`;

// Smaller commands for work the kit already describes. Each points at the kit section it follows.
const EXTRA = [
  {
    name: 'status',
    hint: '',
    summary: 'say where the project stands, what is next and what is blocked; changes nothing',
    description: 'Say where a bootstrapped project stands: phase or current task, next step, blockers and owner actions. Read-only.',
    references: ['07', '08'],
    body: () => `# Project status

Change nothing. This command only reads and reports.

1. Read \`AGENTS.md\`, \`documentation/bootstrap_state.json\` if it exists, the latest gate document, the implementation plan and \`documentation/working_preferences.json\`.
2. List open pull requests with the host CLI (for example \`gh pr list\`). If that fails, say "open pull requests: unverified" and do not guess.
3. Reply in this order, as ${ref('07', '7')} asks:
   - **Where we are:** two lines. During the bootstrap, name the phase and the next gate; afterwards, the current phase and its percent.
   - **In progress:** tasks marked doing, with their pull requests.
   - **Blocked:** tasks marked blocked and why.
   - **Owner actions:** anything waiting on the owner, including an unpassed gate.
   - **Next:** the one step you would take next.
4. Name each file you could not find instead of filling the gap. Phase and gate rules are in ${ref('08')}.
`,
  },
  {
    name: 'settings',
    hint: '[setting value]',
    summary: 'show or change solo/team mode, control level, chat detail and parallel Builders',
    description: 'Show or change the working preferences: agent mode, control level, chat detail and the most Builders at once.',
    references: ['12', '13'],
    body: () => `# Working preferences

The preferences live in \`documentation/working_preferences.json\`, in the shape and with the options in ${ref('13', '1')}.

- **With no argument:** show the current values in one short table, then ask the three questions from ${ref('13', '1')} together, each with its default marked as recommended. Use a structured question tool if you have one.
- **With an argument** such as \`control autonomous\` or \`chatDetail standard\`: change only that value.
- If ${ref('12')} sets a highest allowed control level, do not offer or save anything above it; say why.
- Write the file with the file-editing tools, never the shell, and set \`setBy\` and \`setOn\`. In Claude Code a hook checks every value and refuses invalid ones.
- A change for one task only is not saved: say it applies until that task ends.
- Finish by stating the values now in force.
`,
  },
  {
    name: 'check',
    hint: '[strict]',
    summary: 'run the project checks and report exact numbers; changes nothing',
    description: 'Run the project\'s full check set (drift check, evals, tests) and report exact results without changing anything.',
    references: ['05', '07'],
    body: () => `# Run the checks

1. Find the check commands in \`AGENTS.md\`. If it has none, say so and stop.
2. Run each one. Add \`--strict\` to the drift check if the argument is \`strict\`, as the weekly run in ${ref('05', '6')} does.
3. Report a table: command, result, numbers (passed, failed, warnings), taken from the command output only.
4. For each failure, quote the first useful lines of output and name the file or rule involved.
5. Change nothing: do not fix code, edit tests or loosen a check. A failing check is a finding (${ref('07', '2')}). Offer the fix as a next step.
6. End with **Not verified**: anything you could not run, and why.
`,
  },
  {
    name: 'decision',
    hint: '<what was decided>',
    summary: 'record a decision as an ADR, superseding the old one if it changed',
    description: 'Record a decision as an ADR: new, or superseding an accepted one, then update the tasks and checks it affects.',
    references: ['03', '04', '05', '08'],
    body: () => `# Record a decision

The decision is the argument below. If it is missing or vague, ask what was decided and by whom.

1. Read \`documentation/decisions/\` and find any ADR this decision touches.
2. Write \`documentation/decisions/ADR-NNNN-short-title.md\` using the template and lifecycle in ${ref('03')}: the next unused number, Context, Decision, at least one alternative considered, Consequences and Enforcement.
3. Mark the origin honestly. Only the owner's own words make it **Decided by the owner** and **Accepted**; otherwise it is **Proposed** and you ask the owner.
4. If it replaces an accepted ADR, set the old one's status to **Superseded by ADR-NNNN**. Never edit an accepted ADR's Decision section.
5. Follow ${ref('08', '7')}: update the affected plan tasks, and if the old belief could come back, add a golden item (${ref('04')}) or a drift rule (${ref('05', '2')}).
6. Report the ADR number, its status, and every file you changed.
`,
  },
  {
    name: 'feature',
    hint: '<feature description>',
    summary: 'add a new feature to the plan as sized tasks, before any code',
    description: 'Add a new feature to the plan: module document first, then sized tasks with acceptance, dependencies and what moves.',
    references: ['02', '08'],
    body: () => `# Add a feature to the plan

The feature is the argument below. Write no code in this command.

1. Read the plan, the module documents and the ADRs the feature touches. Ask at most four questions if the feature is unclear.
2. Write or update the module document first (${ref('02')}).
3. Add task rows in the format of ${ref('08', '3')}: new IDs never reused, size S, M or L (split anything larger), acceptance as E-IDs and observable behaviour, dependencies and status \`todo\`. Order them ADR, server, contract, screens, docs.
4. If a decision is needed, propose it as an ADR with status **Proposed** (${ref('08', '7')}).
5. State what the feature depends on, what it moves later, and the new phase percent.
6. Ask the owner whether to proceed before any task starts. Refresh the hub's plan data afterwards, or say it is stale.
`,
  },
  {
    name: 'hallucination',
    hint: '<what the agent got wrong>',
    summary: 'turn a seen hallucination into a golden-set item and, if mechanical, a drift rule',
    description: 'Turn a hallucination seen in a session into a golden-set item and, where it can be detected mechanically, a drift rule.',
    references: ['04', '05'],
    body: () => `# Record a hallucination

The argument says what an agent claimed and what is true. If either part is missing, ask.

1. Confirm the truth from the repository, installed versions or a primary source. If you cannot, say so and stop: a golden item must rest on a verified answer.
2. Add an item to \`evals/hallucination-golden.json\` as ${ref('04')} describes: the next unused ID, \`fact\` or \`trap\`, severity (\`critical\` for security or data isolation), \`mustInclude\` groups and \`mustNotInclude\` for the wrong claim.
3. Write the ideal answer and run the grader on it. The new item must pass, and the wrong claim must fail.
4. If the mistake can be detected in files (a path, a version, a banned import), add a drift rule (${ref('05', '2')}) and show it failing on the wrong input.
5. Add one line to \`documentation/system_memory.md\`.
6. Report the item ID, the grader output, and the drift rule or why there is none.
`,
  },
  {
    name: 'retro',
    hint: '[gate or phase]',
    summary: 'write the gate retrospective and draft improvements for the kit owner',
    description: 'Write the retrospective for a gate or phase and draft improvements for the kit owner.',
    references: ['08'],
    body: () => `# Gate retrospective

The gate or phase is the argument below; without one, use the latest passed gate.

1. Gather evidence: the gate document, merged pull requests since the last gate, check failures and fixes, blocked tasks, and \`documentation/system_memory.md\`.
2. Write the three lines from ${ref('08', '8')} into \`system_memory.md\`: what slowed us, what the checks caught, what to change in the kit next time. Each line names its evidence.
3. Draft each kit improvement as a short note for the kit owner: the project, the failure, and the rule or check that would have prevented it. Do not send it; give it to the owner.
4. Report the three lines and the draft notes.
`,
  },
  {
    name: 'rules',
    hint: '[area or rule ID]',
    summary: 'adopt, tailor or show the project\'s unslop rules for AI-written code',
    description: 'Adopt, tailor or show the project\'s unslop rules (engineering rules for AI-written code) in documentation/code_rules.md.',
    references: ['14', '03'],
    scripts: true,
    body: () => `# Unslop rules for this project

The rule catalogue is ${ref('14')}. The project's copy is \`documentation/code_rules.md\`.

**If the project's copy does not exist yet:**
1. Read the project brief, the architecture and the accepted ADRs, so you know whether the project has a UI, a database, a public API, payments, uploads and so on.
2. Write \`documentation/code_rules.md\` with one table per area from ${ref('14')} (BE, API, CODE, UI, SEC, CI). Columns: ID, rule in one line, status, enforced by (the actual tool or command in this project, or "review"), and reason or ADR.
3. Status is **adopted**, **adapted** (name the project's tool, for example "Pydantic" for API-2) or **not applicable** (say why, for example "no user interface"). Never drop a rule silently.
4. A rule that needs an architecture choice (BE-1 layering, API-1 contract source, BE-10 queues, CI-5 migrations, SEC-1 auth middleware) points to the ADR that decides it. If there is none, propose one with status **Proposed** (${ref('03')}) and ask the owner.
5. Add a "Rules" line to \`AGENTS.md\` that links \`code_rules.md\` and says to follow it in every change.
6. During the bootstrap, do this in Phase 2 or later; the gate guard blocks it earlier.

**If it exists:**
- With an area (BE, API, CODE, UI, SEC, CI) or a rule ID as the argument: show those rules with their status and how each is enforced.
- With no argument: show counts by status, then list the adopted rules enforced only by review, because those are the ones most likely to slip.
- To change a rule's status, edit that row and give the reason. Waiving a rule for the whole project needs an ADR (${ref('14', '8')}).

**The scan:** if \`tools/checks/unslop-scan.mjs\` is missing and the project is at Gate 4 or later, copy \`scripts/unslop-scan.mjs\` and \`scripts/test/unslop-scan.test.mjs\` from this skill's folder into \`tools/checks/\`, fix the test's import path, and add the scan to the check commands in \`AGENTS.md\` and CI (${ref('14', '9')}).

End by listing what you changed and any owner decisions waiting.
`,
  },
  {
    name: 'audit',
    hint: '[path or area]',
    summary: 'check code against the unslop rules and report violations; changes nothing',
    description: 'Audit code against the unslop rules (engineering rules for AI-written code) and report violations with file, line and rule ID. Read-only.',
    references: ['14', '07'],
    scripts: true,
    body: () => `# Unslop audit

Change nothing. This command reads, runs the scan and reports.

1. **Scope.** The argument is a path or an area (BE, API, CODE, UI, SEC, CI). With no argument, audit the changes on the current branch against its base branch; if there are none, audit the application source.
2. **Rules.** Read \`documentation/code_rules.md\`. If it does not exist, use every rule in ${ref('14')} and say that the project has not adopted its rules yet (\`/unslop:rules\`). Skip rules marked not applicable.
3. **Scan.** Run the project's \`tools/checks/unslop-scan.mjs\` if it exists, otherwise \`scripts/unslop-scan.mjs\` from this skill's folder, with \`--root\` set to the project and \`--config tools/checks/unslop-config.json\` if that file exists. Keep only findings inside the scope. Open each finding and mark it **confirmed** or **false positive**, with the reason.
4. **Review.** Read the code in scope against the adopted rules the scan cannot see (layering, idempotency, transactions, N+1 queries, validation, DTOs, error envelopes, failure tests and so on), as ${ref('14', '10')} describes. Report only what you can point to in a file. Do not guess about code you did not open.
5. **Report**, most severe first, as a table: file and line, rule ID, what is wrong, **blocking** or **minor**. Then:
   - counts per area;
   - scan findings that were false positives, so the pattern can be improved in the kit;
   - **Not judged:** rules that cannot be checked from the code here (host settings, preview environments, deploy rollback) and anything you did not open.
6. Offer the fixes as plan tasks (\`/unslop:feature\`) or as part of the current task. Never fix them in this command, and never add an \`unslop-allow\` comment (${ref('14', '8')}). Facts follow ${ref('07', '1')}: verify before asserting.
`,
  },
];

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
      plugins: [{ name: PLUGIN, displayName: DISPLAY_NAME, source, description: DESCRIPTION, version: v, author: { name: PUBLISHER } }],
    }, null, 2) + '\n');
  };
  writeMarketplace(out, `./plugins/${PLUGIN}`);
  // Git installs read the marketplace at the repository root, so it points into the built folder.
  const fromKit = relative(KIT, plugin).split('\\').join('/');
  if (!fromKit.startsWith('..')) writeMarketplace(KIT, `./${fromKit}`);

  mkdirSync(join(plugin, '.claude-plugin'), { recursive: true });
  writeFileSync(join(plugin, '.claude-plugin', 'plugin.json'), JSON.stringify({
    name: PLUGIN,
    displayName: DISPLAY_NAME,
    version: v,
    description: DESCRIPTION,
    author: { name: PUBLISHER },
    icon: './logo.png',
  }, null, 2) + '\n');
  cpSync(join(KIT, 'packaging', 'logo.png'), join(plugin, 'logo.png'));

  writeFileSync(join(plugin, 'README.md'), `# unslop\n\nGenerated from the project bootstrap kit, version ${v}. Do not edit this folder; change the kit and rebuild.\n\n${DESCRIPTION}\n\n## Commands\n\n- \`/unslop:bootstrap [idea]\`: start or resume a project through the six approval gates.\n- \`/unslop:task <ID>\`: work on one plan task under the operating protocol.\n- \`/unslop:hub-refresh\`: bring the Project Hub up to date.\n${EXTRA.map((s) => `- \`/unslop:${s.name}${s.hint ? ` ${s.hint}` : ''}\`: ${s.summary}.\n`).join('')}\n## The six gates\n\n1. Project Brief confirmed\n2. Architecture approved\n3. Documents reviewed\n3b. Project Hub live\n4. Checks green\n5. Git workflow enforced\n\n## How a task runs\n\n| Stage | Agent | Output |\n|---|---|---|\n| 1 Decompose | Decomposer | sub-problems, file ownership, order, unknowns |\n| 2 Research | Researcher | each unknown answered with evidence |\n| 3.1 Evals | Eval author | tests shown failing before the code exists |\n| 3.2 Code | Builders | one module each, in separate worktrees |\n| 3.3 Verify | Checker, Fixer | full checks; at most two fix attempts, then ask |\n| 3.4 Review | Reviewer | diff compared with the task, ADRs and guardrails |\n| 3.5 Record | Scribe | status, documents and Project Hub updated |\n\nThe first time, the agent asks three things: solo or team, how much control you keep (each stage, checkpoints or autonomous), and how much it writes in chat.\n\n## Requirements and limits\n\n- Hooks need \`node\` on the machine and a Claude Code surface that runs plugin hooks.\n- Control and chat-detail settings are followed as instructions; hooks do not enforce them.\n- Solo tasks follow the stage order as instructions only.\n- This kit has not yet been run end to end on a fresh project. Pilot it on a small, low-risk one first.\n`);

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
    references: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14'],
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
    references: ['08', '12', '13', '14'],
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

  for (const s of EXTRA) {
    const dir = writeSkill(plugin, s.name, {
      meta: {
        name: s.name,
        'allowed-tools': 'Read',
        description: `${s.description} Use only when explicitly asked.`,
        ...(s.hint ? { 'argument-hint': s.hint } : {}),
        'disable-model-invocation': true,
      },
      body: s.body(),
      references: s.references,
    });
    if (s.scripts) {
      mkdirSync(join(dir, 'scripts', 'test'), { recursive: true });
      cpSync(join(KIT, 'scripts', 'unslop-scan.mjs'), join(dir, 'scripts', 'unslop-scan.mjs'));
      cpSync(join(KIT, 'scripts', 'test', 'unslop-scan.test.mjs'), join(dir, 'scripts', 'test', 'unslop-scan.test.mjs'));
    }
  }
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
  if ((manifest.description || '').length > MAX_DESCRIPTION) problems.push(`plugin description is over ${MAX_DESCRIPTION} characters`);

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
  if (skills.length !== 3 + EXTRA.length) problems.push(`expected ${3 + EXTRA.length} skills, found ${skills.length}`);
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

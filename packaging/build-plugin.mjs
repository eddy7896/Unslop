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
const DESCRIPTION = 'Takes a project from idea to a documented, guarded and tested repository through six owner-approved gates. Every task runs in order (decompose, research, evals, code, verify, review, record), solo or with eleven specialist agents. Includes engineering and design rules with code scans, a Project Hub, loop limits, force stop and rollback. Hooks block work past the current gate. Merging and deploying stay with you.';
const REPO = 'https://github.com/eddy7896/Unslop';
const MAX_DESCRIPTION = 500; // Limit on plugin uploads.
const MAX_LINES = 500; // Claude Code's recommended SKILL.md limit.
const MAX_TOKENS = 5000; // Compaction keeps only this much of an invoked skill.

const read = (name) => readFileSync(join(KIT, name), 'utf8');
const kitFiles = () => readdirSync(KIT).filter((f) => /^\d\d-.*\.md$/.test(f)).sort();
const byNumber = (n) => kitFiles().find((f) => f.startsWith(`${n}-`));

function version() {
  const m = read('README.md').match(/^Version (\d+\.\d+(?:\.\d+)?)/m);
  if (!m) throw new Error('README.md has no "Version x.y" line');
  return m[1];
}

function frontmatter(fields) {
  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${typeof v === 'boolean' ? v : JSON.stringify(v)}`);
  return `---\n${lines.join('\n')}\n---\n\n`;
}

const ASK = `**Asking the owner:** every question or decision is an \`AskUserQuestion\` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option \`Proceed\`. Without the tool, number the four options so the owner replies with one number.\n\n`;
const paths = `Files for this skill are in \`\${CLAUDE_SKILL_DIR}\`. In the text below, a two-digit name such as \`09\` means the file with that number in \`references/\`, and \`hub-template/\` means \`assets/hub-template/\`.\n\n`;

function writeSkill(root, name, { meta, body, references }) {
  const dir = join(root, 'skills', name);
  mkdirSync(join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), frontmatter(meta) + paths + ASK + body);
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
    scripts: ['unslop-scan'],
    body: () => `# Unslop rules for this project

The rule catalogue is ${ref('14')}. The project's copy is \`documentation/code_rules.md\`.

**If the project's copy does not exist yet:**
1. Read the project brief, the architecture and the accepted ADRs, so you know whether the project has a UI, a database, a public API, payments, uploads and so on.
2. Write \`documentation/code_rules.md\` with one table per area from ${ref('14')} (BE, API, CODE, UI, SEC, CI). Columns: ID, rule in one line, status, enforced by (the actual tool or command in this project, or "review"), and reason or ADR. End it with the "Don'ts at a glance" list from ${ref('14', '11')}, leaving out lines for rules that are not applicable.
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
    name: 'stop',
    hint: '[reason] | resume',
    summary: 'force-stop every Unslop agent that is stuck or looping, then report what is half done; `resume` lifts it',
    description: 'Force-stop all Unslop agents (for example when one is stuck in a loop), take stock of half-done work and wait for the owner. "resume" lifts the stop.',
    references: ['13', '07'],
    body: () => `# Force stop

The owner typed this command. In Claude Code the plugin's hook has already acted on it when you read this:
- **\`/unslop:stop [reason]\`**: every action of every Unslop agent is now refused, and no new Unslop agent can start.
- **\`/unslop:stop resume\`** (or \`clear\`, \`off\`): the stop is lifted.

## If the argument is \`resume\`, \`clear\` or \`off\`
Say the stop is lifted. Do not restart anything on your own: ask the owner which task to continue, and start it again from its last finished stage (${ref('13', '3')}).

## Otherwise: stop everything
1. **Start nothing.** Launch no agents, run no checks, change no files, and do not retry what was stuck.
2. **End running agents.** If you have a tool that stops a background agent or task, use it on every Unslop agent still running. Agents you cannot stop end at their next action, because the hook refuses it.
3. **Take stock, reading only:** \`git status\`, \`git worktree list\` and \`git stash list\`. For each agent that was running or stopped, say what it was doing and, if it was looping, the call it kept repeating and the error it got.
4. **Report** in under 15 lines, leading with the result as ${ref('07', '5')} asks:
   - **Stopped:** each agent and its task stage.
   - **Half done:** uncommitted changes and worktrees, by file. Do not discard, reset or delete them; that is the owner's call.
   - **Likely cause:** what blocked the loop, quoting the exact output. Say "unverified" if you are not sure.
   - **Options:** resume from the last finished stage, hand the task to solo mode, change the task, or roll back to the checkpoint taken before the stuck agent started (\`/unslop:rollback\`). Recommend one.
   - **Not verified:** anything you could not check, such as an agent you could not confirm has ended.
5. Wait for the owner. Remind them that \`/unslop:stop resume\` lifts the stop.

Outside Claude Code, or if hooks are not running, nothing enforces the stop: follow the steps above as instructions and say so. The automatic loop limits are in ${ref('13', '5')}.
`,
  },
  {
    name: 'stress',
    hint: '[target, flow or area]',
    summary: 'stress-test the software and hunt edge cases until it breaks or reaches a safety cap, on local or test environments only',
    description: 'Stress-test this project and hunt edge cases with the Edge-case Inspector, then have any defects tested in full. Local or owner-named test environments only.',
    references: ['13', '07', '05'],
    body: () => `# Stress test

The owner typed this command to find where the software breaks. The argument is the target; with none, ask which part with a question card.

1. **Agree the target and limits first,** with a question card that states them: what will be tested, where it runs (localhost, or a test environment the owner names), the highest load, the time limit and what is stubbed. Start only after the owner approves.
2. **Refuse** production, third-party services and anything the project does not own, even if asked. If you cannot tell where requests will go, stop and say why.
3. **Run** the \`unslop:edge-case-inspector\` agent with the approved limits, under its safety rules (${ref('13', '3')}). Without agents, follow the same rules yourself.
4. **If the verdict is FAIL,** each defect is tested in full: reproduced or ruled out, with the edge cases around it. Give the report to \`unslop:reviewer\` when the hook allows it (it needs a Checker and the Architecture Inspector first); otherwise do that testing yourself and say the Reviewer did not run.
5. **Report:** verdicts, the load steps with numbers, the breaking point or the cap reached, confirmed defects by severity, tests written and what was **not tested**. One machine's numbers do not predict production capacity.
6. Offer fixes as plan tasks (\`/unslop:feature\`). Fix nothing in this command.
`,
  },
  {
    name: 'recall',
    hint: '[checkpoint | task ID | file]',
    summary: 'show the checkpoints, commits and agent stages behind the work, and what changed since each; changes nothing',
    description: 'Recall what happened: checkpoints taken around each agent, commits, task stages and what changed since. Read-only; pairs with rollback.',
    references: ['07', '13'],
    scripts: ['unslop-checkpoint'],
    body: () => `# Recall

Change nothing. This command reads and reports, so the owner can see what happened and choose where to go back to.

The checkpoint tool is \`node "\${CLAUDE_SKILL_DIR}/scripts/unslop-checkpoint.mjs"\`, run from the project root. In Claude Code the plugin's hook saves a checkpoint of every file git can see (untracked files included, ignored files never) before each writing agent starts and after any Unslop agent finishes. Checkpoints live under \`refs/unslop/checkpoints/\`, outside every branch, and are never pushed. The newest 50 are kept.

## With no argument: the timeline
1. \`list\` the checkpoints. Show the newest 15 as a table: id, time, label (such as "before builder" or "after checker").
2. \`git log --oneline -15\` on the current branch, and open pull requests with the host CLI (say "unverified" if it fails).
3. The current task and its stage: the plan's task marked doing, and its \`documentation/task_runs/<ID>/\` files if they exist.
4. For the newest three checkpoints, run \`diff <id>\` and give the number of files changed since each.

## With a checkpoint id (or \`latest\`)
Run \`diff <id>\` and list each file added, deleted or changed since then. To show one file as it was, use \`git show <commit>:<path>\` with the commit from \`list --json\`. Summarise large differences instead of pasting them.

## With a task ID
Show the task's plan entry and status, its commits (\`git log --oneline --grep <ID>\`), its pull request, its \`task_runs\` files, and the checkpoints taken while it ran (by time).

## With a file path
Show its \`git log --oneline -10 -- <path>\`, and the checkpoints whose version differs from the file now (\`diff <id>\` lists it).

## Finish
- Name anything you could not read instead of guessing (${ref('07', '1')}).
- Builders working in separate worktrees (${ref('13', '3')}) are not in the main checkout's checkpoints; list them with \`git worktree list\`.
- End with how to go back: \`/unslop:rollback <checkpoint id>\` for files, or \`/unslop:rollback <task ID or commit>\` for commits.
`,
  },
  {
    name: 'rollback',
    hint: '<checkpoint | before <agent> | task ID | commit>',
    summary: 'put files or commits back to an earlier point after showing exactly what changes; needs the owner\'s approval',
    description: 'Roll back to a checkpoint, to before an agent ran, or undo a task\'s commits, after a preview and the owner\'s approval. The rollback can itself be undone.',
    references: ['06', '07', '08', '13'],
    scripts: ['unslop-checkpoint'],
    body: () => `# Roll back

The owner typed this command to undo work. Nothing changes until they approve the preview. In Claude Code the plugin's hook refuses a restore or a revert until the owner approves the rollback (a question card, or a typed "proceed"), and never lets an Unslop agent roll back.

The checkpoint tool is \`node "\${CLAUDE_SKILL_DIR}/scripts/unslop-checkpoint.mjs"\`, run from the project root (see \`/unslop:recall\`).

## 1. Find the target
The argument is one of:
- **a checkpoint id** (or \`latest\`): the files as they were then;
- **\`before <agent>\`**, such as \`before builder\`: the newest checkpoint with that label in \`list\`;
- **a task ID**: that task's commits (\`git log --oneline --grep <ID>\`) and its uncommitted work;
- **a commit**: that commit only.

With no argument, show the newest 10 checkpoints and the last 10 commits and ask which. If any Unslop agent is still running, ask the owner to run \`/unslop:stop\` first, because a running agent would keep changing files.

## 2. Choose the safe way back
- **Files not yet committed:** \`restore <id> [paths...]\` puts them back as they were at the checkpoint. It saves a checkpoint of the current files first, so the rollback can be undone. HEAD, branches, the index and ignored files (such as \`.env\`) are left alone.
- **Commits:** undo them with \`git revert --no-edit\`, newest first, which adds new commits and keeps history. Commits already on a shared or protected branch are reverted on a new branch and merged by pull request, as ${ref('06')} requires.
- **Never:** \`git reset --hard\`, \`git push --force\`, \`git clean\`, deleting branches, worktrees or stashes, or touching ignored files. If the only way back needs one of these, stop and tell the owner why.

## 3. Preview and wait
Show, in under 15 lines:
- the target, and the way back you chose;
- every file that will be added, deleted or changed (\`diff <id>\`), or every commit that will be reverted, with its subject;
- what will be lost: nothing, because a safety checkpoint is saved first, or say exactly what if that is not so;
- what happens to the task in the plan.

Then ask with a question card such as *Run this rollback?* with \`Proceed\`, \`Choose another target\`, \`Show one file first\` and \`Cancel\`. Any answer but \`Proceed\` means do nothing.

## 4. Roll back
Run the restore or the reverts. If a revert conflicts, run \`git revert --abort\`, change nothing else, and report the conflicting files.

## 5. Afterwards
1. Run the project checks from \`AGENTS.md\` and report the exact results.
2. Set the task's status in the plan (${ref('08')}) back to \`todo\` or \`doing\`, with a line saying what was rolled back, when and why. If the rollback means a decision changed, offer \`/unslop:decision\`.
3. Report: what was rolled back, the safety checkpoint id (\`/unslop:rollback <id>\` undoes this rollback), the check results, the files or worktrees you did not touch, and **Not verified** (${ref('07', '5')}).

Builders' separate worktrees (${ref('13', '3')}) are not covered by checkpoints; removing one is the owner's call. Outside Claude Code nothing enforces the approval: follow these steps as instructions and say so.
`,
  },
  {
    name: 'design',
    hint: '[direction | update <what> | check | scan | refresh]',
    summary: 'create or change the design system: tokens, typography, logo concepts, components, design rules, a code scan and artboards for owner review',
    description: 'Create or update the project design system: design tokens, typography, logo concepts, components, design guardrails and reference artboards, checked by a script and reviewed on the hub.',
    references: ['15', '03', '07', '09', '14'],
    scripts: ['design-check'],
    tests: false,
    assets: ['design-template'],
    body: () => `# Design system

Everything you need is in ${ref('15')}: read it first. The starting files are in \`assets/design-template/\` in this skill's folder: \`tokens.json\`, the generated \`tokens.css\` and \`tokens.js\`, \`logo/\` and \`artboards/index.html\`. The check is \`scripts/design-check.mjs\` in this skill's folder, or the project's \`tools/checks/design-check.mjs\` once copied.

The argument picks the mode:
- **none or \`direction\`:** create the design system (below). If \`documentation/design-system/\` already exists, show its status and ask what to change instead.
- **\`update <what>\`:** change one part (a colour, the type scale, the logo, a component) by ${ref('15', '11')}.
- **\`check\`:** run the token check and report; change nothing.
- **\`scan [path]\`:** run \`design-check.mjs scan --root <path or the app source>\`, open each finding, mark it confirmed or false positive, and report by rule ID; change nothing. Then review the code against the rules the scan cannot see (${ref('15', '9')}).
- **\`refresh\`:** rebuild the generated files and copy the folder to \`hub/design/\`; change no design values.

## Create it
1. **Read** the Project Brief, ADR-0010 if it exists, \`documentation/code_rules.md\` (the UI rules) and any brand material the owner has. Existing brand material wins.
2. **Interview** with the questions in ${ref('15', '2')}, at most four at a time, with defaults. Skip what the brief already answers.
3. **Propose two or three directions** in one table (mood, primary colour, font pairing with its licence, what each suits) with a recommendation. Wait for the owner's choice. Record it in ADR-0010 as *Proposed* (${ref('03')}).
4. **Build** \`documentation/design-system/\` (${ref('15', '3')}) from the template:
   - \`tokens.json\` with the chosen direction (${ref('15', '4')}). Choose colours so every contrast pair passes in both themes; compute, do not eyeball.
   - typography from ${ref('15', '5')}: verify each font's licence at its source, or mark it **unverified**.
   - two or three logo concepts as simple SVG files in \`logo/\` (${ref('15', '6')}), with the same file names as the template so the artboards find them. Say plainly that they are concepts and that the owner must check the name and trademark.
   - \`design-system.md\` (direction, colour use, typography, components with their states, voice) and \`guardrails.md\` (every table in ${ref('15', '9')}, each rule adopted, adapted or not applicable with a reason; decide the *added* rules explicitly).
   - \`artboards/index.html\` copied unchanged from the template; replace only the sample screen with the product's most important screen, built from tokens.
5. **Build and check:** \`node "\${CLAUDE_SKILL_DIR}/scripts/design-check.mjs" build --dir documentation/design-system\`, then the same command without \`build\`. Fix every finding in \`tokens.json\`, never in the generated files and never by loosening a limit.
6. **Show it:** copy \`documentation/design-system/\` to \`hub/design/\` and list each board in the hub's \`design.json\` (${ref('09')}). Give the owner the hub link, or the path of \`artboards/index.html\` if there is no hub yet.
7. **From Gate 4 on**, copy \`design-check.mjs\` into \`tools/checks/\`, add the token check and the code scan to the check commands in \`AGENTS.md\` and CI as \`E-DS\`, and show each failing once on a deliberately bad input (${ref('15', '10')}).
8. **Report:** the direction, each file written, the check result with numbers, the boards waiting for review, and **Not verified** (font licences, trademark, anything you could not load) (${ref('07', '5')}).

The system is \`proposed\` until the owner approves every board. Never set \`meta.status\` to \`approved\` or mark ADR-0010 *Accepted* without the owner's own words.
`,
  },
  {
    name: 'audit',
    hint: '[path or area]',
    summary: 'check code against the unslop rules and report violations; changes nothing',
    description: 'Audit code against the unslop rules (engineering rules for AI-written code) and report violations with file, line and rule ID. Read-only.',
    references: ['14', '07'],
    scripts: ['unslop-scan'],
    body: () => `# Unslop audit

Change nothing. This command reads, runs the scan and reports.

1. **Scope.** The argument is a path or an area (BE, API, CODE, UI, SEC, CI). With no argument, audit the changes on the current branch against its base branch; if there are none, audit the application source.
2. **Rules.** Read \`documentation/code_rules.md\`. If it does not exist, use every rule in ${ref('14')} and say that the project has not adopted its rules yet (\`/unslop:rules\`). Skip rules marked not applicable.
3. **Scan.** Run the project's \`tools/checks/unslop-scan.mjs\` if it exists, otherwise \`scripts/unslop-scan.mjs\` from this skill's folder, with \`--root\` set to the project and \`--config tools/checks/unslop-config.json\` if that file exists. Keep only findings inside the scope. Open each finding and mark it **confirmed** or **false positive**, with the reason.
4. **Review.** Read the code in scope against the adopted rules the scan cannot see (layering, idempotency, transactions, N+1 queries, validation, DTOs, error envelopes, failure tests and so on), as ${ref('14', '10')} describes. Report only what you can point to in a file. Do not guess about code you did not open.
5. **Report**, most severe first, as a table: file and line, rule ID, what is wrong, **blocking** or **minor**. Every confirmed rule violation is blocking (${ref('14', '10')}); minor is only for notes that break no rule. Then:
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
      description: 'Unslop by Easyio Technologies: gated, tested and reviewed AI-assisted software delivery.',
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
    author: { name: PUBLISHER, url: REPO },
    homepage: `${REPO}#readme`,
    repository: REPO,
    license: 'LicenseRef-Proprietary',
    keywords: ['workflow', 'quality-gates', 'multi-agent', 'testing', 'code-review', 'design-system'],
    icon: './logo.png',
    documentationUrl: `${REPO}#readme`,
    supportUrl: `${REPO}/issues`,
    privacyPolicyUrl: `${REPO}/blob/HEAD/PRIVACY.md`,
  }, null, 2) + '\n');
  cpSync(join(KIT, 'packaging', 'logo.png'), join(plugin, 'logo.png'));

  // The directory shows this README as the listing, so the plugin carries the repository's own README and license.
  for (const f of ['README.md', 'LICENSE', 'PRIVACY.md']) cpSync(join(KIT, f), join(plugin, f));

  cpSync(join(KIT, 'packaging', 'hooks'), join(plugin, 'hooks'), { recursive: true });
  cpSync(join(KIT, 'scripts', 'unslop-checkpoint.mjs'), join(plugin, 'hooks', 'unslop-checkpoint.mjs'));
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
    references: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15'],
  });
  cpSync(join(KIT, 'hub-template'), join(bootstrap, 'assets', 'hub-template'), { recursive: true });
  cpSync(join(KIT, 'design-template'), join(bootstrap, 'assets', 'design-template'), { recursive: true });
  cpSync(join(KIT, 'scripts'), join(bootstrap, 'scripts'), { recursive: true, filter: (src) => !src.endsWith('design-check.test.mjs') });

  writeSkill(plugin, 'task', {
    meta: {
      name: 'task',
      'allowed-tools': 'Read',
      description: 'Work on one task from a bootstrapped project\'s plan by task ID: read, plan, evals first, build, check, document, open a pull request and report. Use only when explicitly asked to run a task this way.',
      'argument-hint': '[task ID, for example P1-3a]',
      'disable-model-invocation': true,
    },
    body: `The task to work on is the argument below. If there is none, read the plan and ask which task to take. Read the working preferences first, as section 4 below says. Solo or team, every task runs in three tiers: decompose, research, build (evals, code, verify, review, record). If the preferences call for a team, every stage in [13](references/${byNumber('13')}) is required: read it before step 1, and never do an agent's stage yourself. For definition-of-done item 7, follow the \`hub-refresh\` skill. Phase, gate and plan-change rules are in [08](references/${byNumber('08')}).\n\n${read('07-agent-operating-protocol.md')}`,
    references: ['08', '12', '13', '14', '15'],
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
    for (const name of s.assets || []) cpSync(join(KIT, name), join(dir, 'assets', name), { recursive: true });
    for (const name of s.scripts || []) {
      mkdirSync(join(dir, 'scripts', s.tests === false ? '' : 'test'), { recursive: true });
      cpSync(join(KIT, 'scripts', `${name}.mjs`), join(dir, 'scripts', `${name}.mjs`));
      if (s.tests !== false) cpSync(join(KIT, 'scripts', 'test', `${name}.test.mjs`), join(dir, 'scripts', 'test', `${name}.test.mjs`));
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
  for (const f of ['gate-guard.mjs', 'unslop-checkpoint.mjs']) if (!existsSync(join(plugin, 'hooks', f))) problems.push(`hooks/${f} is missing`);

  for (const role of ['decomposer', 'researcher', 'eval-author', 'builder', 'checker', 'fixer', 'reviewer', 'scribe', 'ux-inspector', 'architecture-inspector', 'edge-case-inspector']) {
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

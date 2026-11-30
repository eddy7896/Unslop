# Unslop

Unslop, by Easyio Technologies, is a Claude Code plugin and prompt kit. It turns an idea into a documented, guarded, tested repository with disciplined branches and a live Project Hub, and it keeps AI-written code to 60 engineering rules. It follows the way the OruSchools platform was built. It is **generic**: nothing in these files assumes schools, Flutter, NestJS or any other stack. The agent learns what you are building by asking you, proposes an architecture, you approve it, and only then does it write documents, guardrails, checks, the hub and code.

Version 0.19.1, updated 2026-11-30; first written 2026-10-31 from how OruSchools is organised (checked against its files). **It has not yet been run end to end on a fresh project.** Section 3.4 says how to pilot it safely before relying on it company-wide.

**At a glance**
- **Six approval gates** from the first interview to an enforced git workflow; plugin hooks stop the agent writing past the current gate.
- **Tiered tasks:** every task is decomposed, researched, then built in five sub-tiers (evals, code, verify, review, record), solo or with eight specialist agents. Agents that loop are stopped automatically, `/unslop:stop` force-stops them all, and `/unslop:recall` and `/unslop:rollback` take you back to a checkpoint saved around every agent.
- **Unslop rules:** 60 rules for AI-written code (backend, API, code, UI, security, CI) with a one-page "Don'ts at a glance", a zero-dependency scan, and `rules` and `audit` commands. Every confirmed violation blocks the merge.
- **Checks that fail:** drift checks, a hallucination golden set with trap questions, evals and tests, each shown failing before it passes.
- **Design system:** for any product with a user interface, `/unslop:design` builds design tokens, typography, logo concepts, components and 61 design rules (corners, 8pt grid, alignment, type, surfaces, hierarchy, responsive, motion, forms), proved by a token check and a code scan and shown on artboards you approve.
- **Project Hub:** one page, light or dark, showing progress, a timeline, a Gantt chart, owner reviews, screens, the design boards, system flows, git and the glossary.

## Quick start
The kit is packaged as a Claude Code plugin called `unslop`. It needs `node` on the machine. The repository is public, so no git login is needed. In Claude Code:

```
/plugin marketplace add eddy7896/Unslop
/plugin install unslop@unslop
```

To get a new version later, run `/plugin marketplace update unslop`. Each [release](https://github.com/eddy7896/Unslop/releases) also has the plugin as a zip (`unslop-<version>.zip`) for uploading where a plugin file is asked for.

| Command | Use it to |
|---|---|
| `/unslop:bootstrap [idea]` | start or resume a project through the six approval gates |
| `/unslop:task <ID>` | work on one plan task |
| `/unslop:hub-refresh` | bring the Project Hub up to date |
| `/unslop:status` | say where the project stands, what is next and what is blocked |
| `/unslop:settings [setting value]` | show or change solo/team mode, control level, chat detail and parallel Builders |
| `/unslop:check [strict]` | run the project checks and report exact numbers |
| `/unslop:decision <what was decided>` | record a decision as an ADR, superseding the old one if it changed |
| `/unslop:feature <description>` | add a feature to the plan as sized tasks, before any code |
| `/unslop:hallucination <what was wrong>` | turn a hallucination into a golden-set item and, if possible, a drift rule |
| `/unslop:retro [gate]` | write the gate retrospective and draft kit improvements |
| `/unslop:rules [area or rule ID]` | adopt, tailor or show the project's unslop rules for AI-written code |
| `/unslop:audit [path or area]` | check code against the unslop rules and report violations; changes nothing |
| `/unslop:stop [reason]` | force-stop every Unslop agent that is stuck or looping and report what is half done; `/unslop:stop resume` lifts it |
| `/unslop:recall [checkpoint, task ID or file]` | see the checkpoints taken around each agent, the commits and what changed since; changes nothing |
| `/unslop:rollback <target>` | go back to a checkpoint, to before an agent ran, or undo a task's commits, after a preview and your "proceed" |
| `/unslop:design [direction, update, check, scan or refresh]` | create or change the design system: tokens, typography, logo concepts, components, design rules, a code scan and artboards for your review |

Every task runs in order: **1 Decompose, 2 Research, 3 Build**. Build has five sub-tiers: Evals, Code, Verify, Review, Record. The first time, the agent asks whether to work solo or as a team, how much control you keep, and how much it writes in chat. See [13-multi-agent-mode.md](13-multi-agent-mode.md).

After changing the kit, rebuild the plugin and run the tests:

```bash
node packaging/build-plugin.mjs
```

```bash
node --test scripts/test/scripts.test.mjs scripts/test/unslop-scan.test.mjs scripts/test/unslop-checkpoint.test.mjs scripts/test/design-check.test.mjs packaging/test/gate-guard.test.mjs
```

---

## 1. What you get at the end
A repository where:
- the **decisions** are written down as ADRs and win any argument with the code or the chat;
- **guardrails** (security, privacy, money, offline, roles ...) exist as prose *and* as automated checks;
- **unslop rules** keep AI-written code to 60 checked engineering rules, with a scan in CI;
- **hallucination checks** give an AI agent ground truths, a golden question set with "trap" questions, and a grader;
- a **Project Hub** shows progress, a timeline and Gantt chart, owner review, screens, architecture, git and decisions on one page the owner can read and review, kept current as part of every task;
- a **drift check** fails the build when documents, configuration, schema and code disagree;
- **evals** and **tests** prove each rule and each phase gate;
- **git** follows a written branching and pull-request system that CI enforces;
- every change ends with a summary of **what was run and what was not verified**.

## 2. The files
```
Unslop/
  README.md                                  this file
  .claude-plugin/marketplace.json            the marketplace GitHub installs read (generated)
  00-master-system-prompt.md                 LOAD THIS FIRST: role, rules, phases, gates
  01-discovery-interview.md                  the questions, defaults, and the Project Brief template
  02-documentation-set.md                    every document to produce and its required sections
  03-adr-templates.md                        ADR template, lifecycle, 15 starter ADRs
  04-guardrails-and-hallucination-checks.md  guardrail derivation; golden set, traps, grader
  05-drift-evals-tests.md                    drift checks, eval catalogue, test pyramid, CI, cadence
  06-git-branching-and-pr.md                 branching model, branch-policy check, PR template, settings
  07-agent-operating-protocol.md             standing rules for every later session
  08-phase-plan-and-gates.md                 phases, task IDs, gate documents, the live record
  09-project-hub.md                          what the hub shows, systems it needs, build and refresh
  10-hub-data-model.md                       the hub's JSON documents and the versioned-write protocol
  11-hub-screens-and-architecture.md         capturing screens, honest diagrams, reading git facts
  12-company-defaults.md                     company-wide standards; fill in once
  13-multi-agent-mode.md                     agent roles, working preferences, chat detail
  14-unslop-rules.md                         60 engineering rules for AI-written code, and how each is enforced
  15-design-system.md                        design tokens, typography, logo, components, 61 design rules, artboards
  scripts/                                   drift, branch-policy, grader, plan-seed, unslop-scan, checkpoint and design-check scripts, with tests
  packaging/build-plugin.mjs                 builds the Claude Code plugin from these files
  packaging/hooks/                           the guard that enforces gates and agent roles
  packaging/agents/                          the eight specialist agents
  packaging/logo.svg, logo.png               the plugin logo
  dist/unslop/                               the generated marketplace and plugin; never edit by hand
  dist/unslop-<version>.zip                  the plugin as a zip, also attached to each release
  hub-template/
    index.html                               a working single-file hub page (light and dark)
    data/*.json                              sample plan with dates and milestones, reviews, screens, design, flows, git, glossary, info
    design/                                  a copy of design-template/, shown on the Design tab
  design-template/
    tokens.json, tokens.css, tokens.js       sample design tokens and the files generated from them
    logo/*.svg                               sample logo concepts in every variant
    artboards/index.html                     the reference boards, drawn from the tokens
```

| Phase in the master prompt | Gate | Files the agent reads |
|---|---|---|
| 0 Discovery interview | 1 Project Brief confirmed | `01` |
| 1 Architecture proposal | 2 Architecture approved | `03` (starter ADRs as drafts), `15` (design direction, if UI) |
| 2 Documentation set | 3 Documents reviewed | `02`, `03`, `08`, `14`, `15` and `design-template/` (if UI) |
| 2b Project Hub | 3b Hub live | `09`, `10`, `11`, `hub-template/` |
| 3 Guardrails, hallucination checks, drift, evals, tests | 4 Checks green | `04`, `05` |
| 4 Repository, branching, pull requests | 5 Workflow enforced | `06` |
| 5 onward: build in phases | each phase gate | `07`, `08` (and the `09` refresh routine) |

---

## 3. The best way to establish it (once, for the company)

### 3.1 Give the kit one home and one owner
- The **canonical copy** is the public repository [`eddy7896/Unslop`](https://github.com/eddy7896/Unslop). It is public, so never commit secrets, client names or real project data to it. Local copies are working copies; changes go back by pull request.
- Name an **owner** (a person, not a team) who accepts changes. Version it: the version line at the top, a changelog line, and a GitHub release tagged `v0.14`, `v0.15` and so on with the plugin zip attached. Every project records the kit version it started from in `documentation/project_brief.md`.
- Changes arrive by pull request with a reason from a real project ("the agent skipped X; we added a check"), never by editing a single project's copy.

### 3.2 Choose the company defaults once, so every project starts from them
Edit the kit (not each project) for things that are the same everywhere:
1. **Stack standards** you want by default (languages, cloud, identity provider). List them and the *banned* alternatives in `12-company-defaults.md`, which `00` already reads. Leave the kit stack-neutral if teams really differ.
2. **Regulatory guardrails** your sector always needs (data protection, payments, health, children's data). Put the categories in `04`, marked "unverified until counsel confirms", with the name of your legal contact.
3. **Branch and release rules** (`06`): branch names, who approves production, required CI checks, the host-settings checklist.
4. **Where the hub lives** (`09`): which page host, who can view, who can write reviews. Fill this in once so no team invents its own.
5. **Attribution and commit conventions** your company requires for AI-assisted work (`06`, section 4).
6. **Security contacts and escalation** (`07`, section 8): who to ask when a secret or personal data appears.

### 3.3 Prepare the tooling the kit assumes
- An AI coding agent that can read and write files, run commands and open pull requests (written for Claude Code; it should also suit agents that read `AGENTS.md`, such as Google Antigravity, but that is untested).
- A code host with pull requests, required status checks, protected branches and environments (examples use GitHub and GitHub Actions; the host CLI, for example `gh`, makes git facts reliable).
- A scripting runtime for the zero-dependency drift and branch-policy scripts (examples are `.mjs`; use your standard language).
- A place for the hub page (3.2, item 4) and, if the project has screens, a headless browser or the stack's golden-test tooling for screenshots.
- A secret store the team already uses. **No secret ever goes in the repository, the prompt, or the hub.**

### 3.4 Pilot before you roll it out
1. Pick a **small, low-risk, real project** (two or three apps at most, no regulated data). Do not pilot on a critical system.
2. Run the whole kit on it with the project owner present at every gate.
3. Keep a **pilot log**: where the agent asked a bad question, skipped a step, invented a path, wrote a check that never failed, or the owner got confused. Time each gate.
4. After the pilot, fix the kit from the log (the retrospective in `08`, section 8), bump the version, and only then offer it to other teams.
5. Judge it with three numbers: time from idea to Gate 5; how many documents or checks were wrong when first written; whether a new person could run the checks and understand the hub in an hour.

### 3.5 Roles
| Role | Does |
|---|---|
| **Kit owner** | accepts changes, tags versions, keeps the company defaults current |
| **Project owner** | answers the interview, approves each gate, decides open questions, holds the owner actions |
| **Tech lead** | reviews the architecture (Gate 2) and the guardrails (Gate 4); required reviewer on security rules |
| **Security / legal contact** | confirms any legal statement the agent marks "unverified"; reviews the privacy ADR |
| **Developers** | work through pull requests under `AGENTS.md`; run the checks locally |
| **The agent** | interviews, proposes, writes, checks, reports honestly |

### 3.6 Habits that make it stick
- **Never skip a gate** to save time. The gates are what make the later phases cheap.
- **Put every decision in an ADR the same day.** Chat is not a record.
- **Refresh the hub as part of finishing a task**, not afterwards.
- **Start every new session by reading `AGENTS.md`** and the open pull requests, and have the agent say where things stand in two lines before it acts.
- **Run the monthly golden-set check** and add an item for every hallucination you see.
- **Read the weekly drift report.** Warnings that grow are a smell.
- **Keep the owner in the loop through the hub**, not long chat threads.

---

## 4. How to use it on a new project

### Before the first session (about 15 minutes)
1. Create an empty repository (or a clean branch) on your code host. Do not add code.
2. Copy this folder into it as `documentation/templates/project-bootstrap-prompt/`, **or** keep it outside and give the agent its absolute path. Either way the agent must be able to read every file (`00` to `15`, `hub-template/` and `design-template/`).
3. Write down, in a note you can paste, what you already know: what you are building, who for, what exists today, constraints (law, deadline, company standards), and the apps you imagine. Rough is fine; section 5 has an example.
4. Decide who the **project owner** is (the person who approves gates) and make sure they are in the session.
5. Decide where the hub will live and who may view it (3.2, item 4).

### The first session
1. Open the AI agent in the repository root.
2. Load `00-master-system-prompt.md` as a skill, or paste its **entire contents** as your first message, plus one line: *"The companion files are in `<path>`. Read each when the phase names it."*
3. The agent replies with one question: what are you building, who is it for, what problem does it solve, what exists, and what apps you imagine. Paste your note.
4. **Answer the interview** (`01`). It asks at most four questions at a time. If you do not know, say "you decide"; it records the default and why.
5. **Gate 1:** it reads the **Project Brief** back. Correct anything wrong, then say "confirmed". Nothing is built before this.
6. **Gate 2:** it proposes the architecture (apps, boundaries, stack with one rejected alternative each, diagrams, tenancy/identity/authorization, phases, open decisions) and drafts the starter ADRs. **This is the cheapest time to change your mind.** Accept, change or strike each ADR and answer the open decisions, or let defaults stand (they stay marked as defaults).
7. **Gate 3:** it writes the documents, `AGENTS.md` and the ADRs. Read `AGENTS.md`, `guardrails.md` and the plan: every later session will obey them.
8. **Gate 3b:** it builds the **Project Hub** from `hub-template/`, seeds the plan, draws the diagrams, reads git facts, and gives you the link. Open it on a phone and with the keyboard only; tell the agent what is unclear.
9. **Gate 4:** it writes the drift check, evals, golden set (and grader) and the first tests, **each shown failing before it passes**, and reports what ran. Ask it to show one check failing on a deliberately wrong input.
10. **Gate 5:** it creates the branch model, CI, PR template and CODEOWNERS and opens the first pull request through that very workflow. It lists the **owner actions** it cannot do (branch protection, environments, secrets, hub access). **Do them.**
11. Merge that PR (the owner merges). The project is established.

### What you say at each gate
| You say | Meaning |
|---|---|
| "proceed" | accept the gate and continue |
| "change X" | revise; the agent updates the documents, not just the chat |
| "what are the options for X" | the agent lists 2 to 4 with a recommendation and cost |
| "you decide" | the agent picks the default and records it as **Decided by the assistant** |
| "stop, explain" | the agent summarises state in under 15 lines |

If a bootstrap session is lost, start a new one the same way: the agent resumes from `documentation/bootstrap_state.json`.

### Every later session
1. Start with: *"Read `AGENTS.md`, the latest gate document and the open pull requests, and tell me in two lines where we are."*
2. Give one task at a time by ID (for example `P1-3a`). The agent follows the task loop in `07`: read, plan in 8 lines, **evals first**, build, check, document, open a PR with evidence, refresh the hub, report.
3. It reports in a fixed format (Done / PR / Ran / Not verified / Owner actions / Next). Read **Not verified** and **Owner actions** first.
4. Merging and deploying are yours. The agent opens PRs and does not merge to the pre-production or production branches.
5. When you answer a question in chat, check the agent wrote it into the ADR or plan.

### Changing the project later
- **A new feature:** add it to the plan with task IDs; the agent says what it depends on and what it displaces; write the module document first.
- **A decision changes:** a new ADR that supersedes the old one; update the affected tasks; add a golden item or drift rule if the old belief could return.
- **A hallucination:** add a golden item and, if it can be detected mechanically, a drift rule.
- **A new app or service:** update the architecture, the ownership map in the branch-policy config, the hub diagrams, and the drift planned-paths.

---

## 4b. Using it as a Claude Code plugin
The `unslop` plugin has sixteen commands. The main three are `/unslop:bootstrap [idea]` (replaces pasting `00`), `/unslop:task <ID>` and `/unslop:hub-refresh`. The others cover status, settings, checks, decisions, new features, hallucinations, retrospectives, the unslop code rules and audits, a force stop for stuck agents, recall and rollback, and the design system (see Quick start).

After any change to the kit, rebuild and commit `dist/`:
```bash
node packaging/build-plugin.mjs
```
The build fails on a broken link, an oversized skill or mismatched manifests. To try it without installing:
```bash
claude --plugin-dir dist/unslop/plugins/unslop
```
To install for yourself:
```bash
claude plugin marketplace add ./dist/unslop
```
```bash
claude plugin install unslop@unslop
```
The plugin's hooks enforce the gates: the agent cannot write past the current phase or pass a gate without your message (`08`, section 9). They do nothing in projects with no bootstrap in progress. The first time, the agent asks how you want to work: solo or team, how much control you keep, and how much it writes in chat (`13`). Every task runs in three tiers: decompose, research, then build, and build has five sub-tiers: evals, code, verify, review, record. In team mode, eight specialist agents divide the work, and the hooks stop any of them changing work that isn't theirs. Other agents, such as Antigravity, get the gates as instructions only and run solo. The hooks need `node` on the machine.

To roll out to a team, publish the kit repository, register the marketplace with `extraKnownMarketplaces`, and turn on `unslop@unslop` with `enabledPlugins`, in managed settings or a project's `.claude/settings.json`.

## 5. Worked example of an opening answer
> "We're building a booking and invoicing system for small physiotherapy clinics. Clinic staff use it at a desk; patients book from their phones. Today they use paper diaries and WhatsApp. We have to follow Indian data-protection law for health data and want a pilot with three clinics in four months. I imagine a staff web app, a patient phone app, an admin site for us to manage clinics, and an API. Payments through an Indian provider. Our company standard is TypeScript and Postgres."

The agent should then ask about tenancy (one database for all clinics?), sensitive data, offline needs, who approves refunds, languages and so on, a few questions at a time, and write the brief.

## 6. Troubleshooting
| Symptom | Fix |
|---|---|
| The agent starts coding or choosing a stack before Gate 2 | Say "stop, you skipped a gate; return to Gate 1/2" and point at `00`, section 2, rules 1 and 3. |
| The agent invents file names or library versions | Remind it: "verify before asserting" (`07`, section 1). Add the miss to the golden set. |
| Documents contradict each other | Ask it to run the drift check and list the conflicts; resolve with an ADR. |
| The context window fills mid-project | State lives in the documents. Start a new session with the "two lines where we are" prompt. |
| The hub is stale | Ask for the refresh routine (`09`, section 5) and make "hub refreshed" part of every PR checklist. |
| A check never fails | It is decoration. Ask the agent to prove it fails on a bad input (`05`, section 8). |
| Branch rules are ignored | Host protection is not on; do the owner actions from the Gate 5 report. |
| The kit does not fit our stack | Edit the company defaults (3.2) and bump the version; do not hand-patch one project. |

## 7. Placeholders
Files use `{{LIKE_THIS}}` for values the agent fills in from your answers. A placeholder left in a delivered document is a bug; the drift check searches for them.

## 8. Honest limits
The kit makes errors cheaper to catch; it does not make an agent infallible. Anything about the law, a vendor's current API, a price or a deadline must be checked by a person against the source. The kit tells the agent to say "unverified" instead of guessing, and the golden set includes trap questions to test that. The kit has not been piloted yet (3.4); treat the first project as the test.

## 9. Changing the kit
1. Raise a pull request against the canonical copy.
2. State the project, the failure, and the rule or check that would have prevented it.
3. Update the version line and add a changelog line, rebuild the plugin, and run the tests.
4. After merging, tag the release (`v<version>`) and attach `dist/unslop-<version>.zip`.

### Changelog
- 0.19.1 (2026-11-30): Mermaid diagrams render in the hub when it is a plain HTML page, not only as an artifact. The hub loads Mermaid 11.4.1 from jsDelivr, pinned and checked against its integrity hash, or a self-hosted copy named in `data/info.json`; it shows the source with a note when neither loads, and redraws diagrams when the theme changes.
- 0.19 (2026-11-30): the Project Hub follows the design rules. Its styles use the design system's token names (`--color-*`, `--space-*`, `--radius-*`), 16px body text, the 8pt grid, concentric corners, a charcoal dark mode with top highlights, one flat accent (no gradients), blur only on the tab bar, 44px touch targets and no layout animation, and the design scan passes on it. Nine tabs become seven: Schedule holds Timeline and Gantt, and Git and glossary holds both views; old `#timeline` and `#gantt` links still work.
- 0.18 (2026-11-30): the anti-slop don'ts. `14` gains a "Don'ts at a glance" list and a stricter enforcement rule: every confirmed violation blocks the merge. The unslop scan now also finds queries inside loops, unbounded `findMany`, errors sent with 200 OK, floating-point money, cookies missing `HttpOnly`, `Secure` or `SameSite`, uploads checked by extension and loosened tsconfig settings. Design rules grow to 61: one typeface plus mono (TYP-6), readable text (TYP-7), the right container (HIE-5) and native behaviour (INT-2); the design scan adds transitions over 300ms, coloured glows, justified text and thin weights, emoji icons, buzzword copy, "Click here" links, blocked paste and links without `href`. The sample design system drops its second font family and keeps a charcoal dark canvas.
- 0.17 (2026-11-30): the company design guidelines become 57 design rules in `15` (tokens, corners and concentricity, 8pt grid and proximity, grids and alignment, typography, surfaces and elevation, hierarchy, responsive, motion, forms, accessibility) plus 10 added rules (layers, icons, copy, locale, destructive actions, toasts, loading, hover, charts, fonts). Tokens gain roles, micro spacing, four radii, grids, per-theme elevation, blur and layers; the design check proves 30 of them and a new `scan` mode finds breaches in code; the artboards demonstrate them. DS-1 to DS-14 map to the new IDs.
- 0.16 (2026-11-30): design system (`15`) and `/unslop:design`: design tokens with light and dark themes, typography with licences, SVG logo concepts, core components, 14 design guardrails (DS-1 to DS-14), a design check that proves the measurable ones and keeps generated token files current, reference artboards, and a Design tab on the Project Hub with per-board owner review.
- 0.15 (2026-11-30): manual controls. `/unslop:stop` force-stops every Unslop agent and has the Lead report half-done work (`resume` lifts it); the hook stops an agent that repeats the same call or runs past 250 calls, and enforces the two-fix limit. Checkpoints are saved around every agent; `/unslop:recall` shows them and `/unslop:rollback` goes back to one, or reverts a task's commits, only after the owner says "proceed".
- 0.14 (2026-11-30): Project Hub redesign: design tokens with dark mode and a theme switch (auto, light, dark), a summary row (complete, tasks done, overdue, next milestone), refreshed tabs, cards and tables, and task rows that become cards on a phone.
- 0.13 (2026-11-30): unslop rules (`14`): 60 engineering rules for AI-written code, a zero-dependency scan, and the `rules` and `audit` commands; wired into Gate 2 to 4, the definition of done, and the Builder, Fixer and Reviewer.
- 0.12 (2026-11-30): Project Hub Timeline and Gantt tabs; plan tasks take optional start, due and done dates, and the plan takes milestones.
- 0.11 (2026-11-30): plugin and marketplace renamed to `unslop`; commands are now `/unslop:<command>`.
- 0.10 (2026-11-30): seven more commands: status, settings, check, decision, feature, hallucination, retro.
- 0.9 (2026-11-09): plugin description shortened to the 500-character upload limit; the build now checks it.
- 0.8 (2026-11-09): detailed plugin description and plugin README.
- 0.7 (2026-11-09): plugin shown as Easyio Technologies, with publisher, description and logo; root marketplace for GitHub installs.
- 0.6 (2026-11-09): Build tier split into five sub-tiers (evals, code, verify, review, record); hooks enforce each hand-off.
- 0.5 (2026-11-09): three-tier task flow (decompose, research, build) with two new agents and hook-enforced order.
- 0.4 (2026-11-09): multi-agent team mode with six roles enforced by hooks; working preferences for agent mode, control and chat detail.
- 0.3 (2026-11-09): gate guard hooks in the plugin.
- 0.2 (2026-11-09): Claude Code plugin build; bootstrap state file for resuming across sessions; skill-ready wording and relative links; `AGENTS.md` as the single entry file (`CLAUDE.md` imports it); hub reviews without a shared database; working scripts with tests; company-defaults file; project-specific examples removed.
- 0.1 (2026-10-31): first version: interview, documents, ADRs, guardrails, hallucination checks, drift/evals/tests, git and PR system, agent protocol, phase plan, Project Hub and template.

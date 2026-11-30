# Unslop

![Unslop logo](logo.png)

**A Claude Code plugin that keeps AI-built software from turning into slop.** Unslop takes a project from a rough idea to a documented, guarded and tested repository. You approve each gate, every task follows the same order, and written rules are checked instead of trusted.

Version 0.23.0. Published by Easyio Technologies.

> **Status: early release.** Parts of Unslop are covered by automated tests, but the whole workflow has not yet been run end to end on a new project. Try it on a small, low-risk project first.

## What it does
- **Six approval gates.** Interview, architecture, documents, Project Hub, checks, then an enforced git workflow. Hooks block work past the current gate until you approve it.
- **Click, don't type.** Questions and decisions arrive as cards with four options and a recommendation, plus "Other" for your own answer.
- **Ordered tasks.** Each task is decomposed and researched, then built in order: evals, code, verify, review, record. Work solo or with eleven specialist agents, and choose how much control you keep and how much appears in chat.
- **Inspectors.** Architecture, UX and UI, and edge-case inspectors look for deviations, guardrail breaches and breaking points. When one finds a defect, the Reviewer tests it in full.
- **60 engineering rules** for AI-written code (backend, API, code, UI, security, CI), with a scanner for common violations. A confirmed violation blocks the merge.
- **A design system** for products with a user interface: design tokens, typography, logo concepts, components, 78 design rules, a token check, a code scan and boards you approve.
- **A Project Hub.** One web page, light or dark, showing progress, schedule, your reviews, screens, design boards, system diagrams, git and a glossary.
- **Checks against drift and hallucination.** Instructions and scripts for drift checks, a question set with trap questions, evals and tests.
- **Brakes.** Looping agents are stopped, you can force-stop all of them, and you can roll files back to a checkpoint.

Unslop does not assume a language, framework or industry. It asks what you are building, proposes an architecture, and waits for your approval.

## Requirements
- Claude Code, in a version that supports plugins with hooks.
- `node` on your PATH. The hooks and checks run on it; without it, the hooks cannot protect anything.
- `git`, for checkpoints, rollback and the branch workflow.
- Optional: your git host's command-line tool, such as `gh`, for pull requests and repository facts.

## Install
In Claude Code:

```
/plugin marketplace add eddy7896/Unslop
/plugin install unslop@unslop
```

On Claude Code 2.1.275 or later, one step also works:

```
/plugin install unslop --marketplace eddy7896/Unslop
```

To update, run `/plugin marketplace update unslop`.

## Examples
**1. Start a new product.**

```
/unslop:bootstrap a booking app for independent physiotherapists
```

Unslop interviews you and writes a Project Brief for you to confirm. Select **Proceed** to pass a gate. It proposes the architecture next, and writes no application code before the gates allow it.

**2. Build one planned task.**

```
/unslop:task P1-3a
```

It reads the task, breaks it down, researches open questions, shows the tests failing, writes the code, runs the checks, reviews the change and updates the documents.

**3. Check existing code without changing it.**

```
/unslop:audit src/
```

You get each finding with its file, line and rule ID.

**4. Create a design system.**

```
/unslop:design a calm, precise brand for a finance dashboard
```

It proposes directions, builds the one you choose, and shows reference boards for your approval.

**5. Recover from a bad agent run.**

```
/unslop:stop agents keep retrying the same test
/unslop:recall
```

Pick a checkpoint and run `/unslop:rollback` with it. You see a preview, and nothing is restored until you select **Proceed**.

## Commands
| Command | What it does |
|---|---|
| `/unslop:bootstrap [idea]` | start or resume a project through the six gates |
| `/unslop:task <ID>` | work on one plan task |
| `/unslop:feature <description>` | add a feature to the plan as sized tasks, before any code |
| `/unslop:status` | show where the project stands, what is next and what is blocked |
| `/unslop:check [strict]` | run the project checks and report exact numbers |
| `/unslop:audit [path or area]` | report rule violations; changes nothing |
| `/unslop:stress [target]` | stress-test and hunt edge cases on local or named test environments, within limits you approve |
| `/unslop:rules [area or rule ID]` | adopt, adjust or show the project's engineering rules |
| `/unslop:design [direction, update, check, scan or refresh]` | create, change or check the design system |
| `/unslop:decision <what was decided>` | record a decision, replacing an older one if it changed |
| `/unslop:hub-refresh` | bring the Project Hub up to date |
| `/unslop:settings [setting value]` | show or change solo or team mode, control level, chat detail and parallel builders |
| `/unslop:hallucination <what was wrong>` | turn a mistake by the AI into a test question and, where possible, a drift rule |
| `/unslop:retro [gate]` | write a gate retrospective |
| `/unslop:stop [reason]` | force-stop Unslop agents; `/unslop:stop resume` lifts it |
| `/unslop:recall [checkpoint, task ID or file]` | list checkpoints and what changed since; changes nothing |
| `/unslop:rollback <target>` | restore a checkpoint or undo a task's commits, after a preview and your approval |

## Agents
In team mode the main session leads these agents: **Decomposer**, **Researcher**, **Eval author**, **Builder** (each in its own git worktree), **Checker**, **Fixer**, **Architecture Inspector**, **UX and UI Inspector**, **Edge-case Inspector**, **Reviewer** and **Scribe**. Each has limited tools and a defined job. Merging and deploying stay with you.

## What the plugin runs, reads and connects to
Read this before installing.

- **Hooks.** One local script, `hooks/gate-guard.mjs`, runs with `node` on every prompt you send, before every tool call, after each question card and when a subagent stops. It reads your prompt to spot approvals and `/unslop:stop`. It can deny a tool call. It also reads your answers on question cards, to record approvals you select. Gate rules apply only in a project that has an unfinished Unslop bootstrap; agent rules apply only to Unslop's agents. A force stop applies until you resume. In an Unslop project, a `git revert` or hard reset also needs your approval.
- **Checkpoints.** Before an Unslop agent that writes files starts, and after any Unslop agent finishes, the project's files are saved as git commits under `refs/unslop/checkpoints/`. The newest 50 are kept, and your branches are not moved. Files ignored by `.gitignore` are left out; **other untracked files are included**, so keep secret files ignored. Checkpoints do not cover a builder's separate worktree.
- **Local state.** Approval, stop and loop information is kept in the plugin data folder, or `~/.claude/unslop-data`.
- **Changes to your project.** Commands such as bootstrap, task and design write documents, scripts and pages into your project and run commands there, under your Claude Code permission settings.
- **Network.** The hooks and bundled scripts make no network requests and send no telemetry. The Researcher agent can search and fetch the web. Workflow steps may use `git` or `gh` with your sign-in. The Project Hub page loads Mermaid 11.4.1 from `cdn.jsdelivr.net`, pinned and integrity-checked, or from your own copy. The sample design system loads fonts from `fonts.googleapis.com`.

Details are in the [privacy policy](https://github.com/eddy7896/Unslop/blob/HEAD/PRIVACY.md).

## Limits
- The stress rules (local or owner-named test environments only, made-up data, capped load) are instructions to Claude; no hook can tell where a command sends traffic. Keep production credentials out of the environment you test.
- The guard requires the Architecture Inspector before a team review. Running the UX and edge-case inspectors is the lead session's responsibility.
- Control level and chat detail are instructions to Claude; hooks do not enforce them. In solo mode, the order of task stages is not enforced by hooks either.
- The hooks guard against mistakes. They are not a security sandbox, so keep Claude Code's permissions and your code host's branch protection on.
- The scans match patterns. They can miss violations and can flag correct code, so confirm each finding.
- Unslop does not replace human review, a security audit or legal advice.

## Troubleshooting
| Problem | What to do |
|---|---|
| "Bootstrap gate guard" blocks a write | The current gate has not passed. Review the work, then select **Proceed** on the gate's question card. You can also type a short message such as `proceed`; one with words like "not", "wait" or "stop" does not count. |
| Nothing is blocked when it should be | Check that `node --version` works in the shell Claude Code uses, and that the plugin is enabled. |
| An agent was stopped for looping | Read its report and fix what blocks it before starting it again. |
| All agents are refused | A force stop is on. Run `/unslop:stop resume`. |
| Recall or rollback finds nothing | The project must be a git repository, and checkpoints are made only around Unslop agents. |
| The Project Hub is empty when opened from disk | Serve the project folder over HTTP, for example with `python3 -m http.server`, and open the hub's address. |
| A hub diagram shows as text | The Mermaid library did not load. Check your connection, or host a copy and set `mermaid` in the hub's `data/info.json`. |

## Support
Report bugs, ask questions or request permissions in [GitHub issues](https://github.com/eddy7896/Unslop/issues). Issues are public: never include secrets or personal data. For a security problem, open an issue asking for a private contact and leave out the details.

Release history is on the [releases page](https://github.com/eddy7896/Unslop/releases).

## License
Proprietary. Copyright (c) 2026 Easyio Technologies. You may use Unslop free of charge, including for commercial projects, and keep and edit the files it adds to your projects. Redistributing or modifying the plugin itself is not allowed. The `LICENSE` file has the full terms.

Claude and Claude Code are products of Anthropic. Unslop is an independent plugin and is not made or endorsed by Anthropic.

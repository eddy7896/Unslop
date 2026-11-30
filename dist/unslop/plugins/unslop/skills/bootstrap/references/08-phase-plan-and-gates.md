# 08. Phase plan, task IDs, gates and the live record

## 1. Principles
- **Smallest useful first release.** Phase 1 delivers something a real user can try, not a foundation nobody sees. Foundations are built as part of the first feature that needs them, unless they are risky to retrofit (tenancy, identity, audit, the permission matrix, the money representation, the CI), in which case Phase 0 builds them with tests.
- **Phases have goals and gates**, not dates. A gate is a list of evals and evidence; a phase is done when its gate document says so.
- **Decisions that need the owner come first** in each phase (an "ADR task"), because unanswered decisions are the main cause of rework.
- **Risk first.** Put the least certain, most expensive-to-change work (an integration, a legal question, a hard offline case) early and as a spike with a written outcome.

## 2. Phase 0 is always the foundation
| Task | Content |
|---|---|
| P0-1 | Repository, workspace tooling, formatter/linter, scripts named in `AGENTS.md` |
| P0-2 | Documents (Gate 3), ADRs |
| P0-3 | Drift check, evals, golden set (Gate 4) |
| P0-4 | Branching, CI, PR template (Gate 5) |
| P0-5 | The skeleton of each app/service that builds, tests and runs locally, and the local stack command |
| P0-6 | The cross-cutting packages the brief needs (permissions matrix, API client generator, i18n, design tokens ...) with their own tests |

## 3. Task IDs and sizes
- ID = `P<phase>-<n>` with sub-tasks `P<phase>-<n><letter>`; never reused. An umbrella task has a percent that is derived from its children.
- Size: S (<= 1 day), M (<= 3 days), L (<= 1 week). Anything larger is split.
- Each task row: ID, task, size, acceptance (the E-IDs and the observable behaviour), dependencies, status (todo / doing / done / blocked), PR link. Optionally add **Start** and **Due** columns (`YYYY-MM-DD`) once the owner has agreed a schedule; they feed the hub's Timeline and Gantt tabs. Leave them empty rather than guess.

```markdown
| ID | Task | Size | Acceptance | Depends on | Status |
|---|---|---|---|---|---|
| P1-3a | {{server: table, routes, audit}} | M | E-FEAT-1..4 pass; tenant + permission tests | ADR-0003 | todo |
| P1-3b | {{web screen}} | M | screen test + keyboard + right-to-left check | P1-3a | todo |
```
Typical ordering inside a feature: **ADR → server (data, rules, audit, tests) → client/API contract → screens → docs and demo data → gate evidence.**

## 4. Phase plan document (`phaseN_plan.md`)
1. **Goal** in one sentence and **status** with a date.
2. **Starting point**: facts verified at the start, with the evidence column (command or file).
3. **Order of work** and why.
4. **Tasks** table.
5. **Owner decisions needed** (ID, question, options, recommended, who decides).
6. **Risks** with mitigations.
7. **Gate**: the evals and evidence required.

## 5. Gate document (`phaseN_gate.md`)
- A table **What was run**: command → result (numbers), date, commit.
- A table of **criteria**: ID, criterion, proven by (test name or command).
- **What the apps/system do now**, one line per surface.
- **Not proven** (be generous: things needing a device, a real account, a production deploy, a legal review, a human reviewer).
- **Owner actions** outstanding.
- A statement: *closed* or *cannot close yet because ...*.

## 6. The live record (the Project Hub: see `09`)
The owner needs to read progress without opening the repository. Maintain:
- the plan table (status and percent) as the source;
- `AGENTS.md` "Current reality" updated at each gate;
- optionally a live progress page or dashboard fed from the plan data (document in `live_documents.md` how and when it is updated: after each task done, each PR opened or merged, each branch or rule change). Anything on it that was not verified against the repository is marked unverified.
Update these as part of finishing a task, not when asked.

## 7. When the plan changes
- A new request mid-phase: add rows, state dependencies and what moves, ask whether to proceed, update the percent.
- A decision reversed: new ADR (supersedes), update affected tasks, add a golden item or drift rule if the old belief could resurface.
- A task found too big: split, keep the old ID as the umbrella.
- A gate cannot close: write why, list the cheapest path to close, keep going on what is unblocked.

## 8. Retrospective at every gate
Three lines in `system_memory.md`: what slowed us, what the checks caught, what we will change in the kit (this prompt) next time. Send improvements to the kit's owner so the next project starts better.

## 9. The bootstrap state file (`documentation/bootstrap_state.json`)
The bootstrap spans several sessions, and an agent can lose its context in any of them. This file is how the next session knows where to resume. It is created when the user first answers the opening question and is the only file allowed before Gate 1.

```json
{
  "kitVersion": "0.21.0",
  "phase": "1",
  "gate": "2",
  "gateStatus": "working | waiting-for-owner",
  "passedGates": [{ "gate": "1", "by": "owner name", "on": "2026-10-31" }],
  "nextStep": "Draft the starter ADRs for the owner to review",
  "interviewNotes": ["Before the brief exists: short answers so far"],
  "openQuestions": ["Which payment provider?"],
  "updatedAt": "2026-10-31T12:00:00Z"
}
```
- `phase` is one of `0`, `1`, `2`, `2b`, `3`, `4`, or `complete` after Gate 5. `gate` is the next gate to pass.
- Only the owner's words pass a gate; record who and when in `passedGates`.
- Once the brief is confirmed, empty `interviewNotes`: the brief holds them now. Never store secrets or personal data here.
- The file records position only. Decisions still go to ADRs and the plan.

### What the gate guard enforces (Claude Code plugin only)
| Next gate | The agent may write | Shell |
|---|---|---|
| 1 | only the state file | reading only |
| 2 | also the project brief and ADR drafts | reading only |
| 3 | also `AGENTS.md`, `CLAUDE.md`, `documentation/` | no installs, pushes or pull requests |
| 3b | also `hub/` | no installs, pushes or pull requests |
| 4 | also `tools/`, `evals/`, tests, `package.json`, lockfiles, `.gitignore`, `.env.example` | installs allowed; no pushes or pull requests |
| 5 | also `.github/`, `CODEOWNERS` | pushes and pull requests allowed |

- A gate passes when the owner selects `Proceed`, `Approve` or `Confirm` on a question card that names the gate (`07`, section 6). A card on which Claude pre-filled an answer is refused, and a plugin agent's card never counts.
- A typed approval also works: the owner's **latest message** is short (under 200 characters), contains "proceed", "confirmed", "approve" or "approved", and has no negative word such as "not" or "wait". Each approval passes one gate, and a later message withdraws an unused one.
- The state file must stay consistent (gates in order, phase matching the gates passed), and passed gates cannot be changed. Shell commands cannot modify it.
- Shell checks are pattern matching, not a sandbox: a determined workaround can get past them. Files outside the project are not restricted.
- Before the state file exists, the guard is inactive. If the file is corrupt, the guard blocks everything until a person repairs it.
- `documentation/working_preferences.json` may be written in any phase; its values are checked.
- In a team task the same hook limits what each role can change (`13`, section 2).
- To override it, the owner edits the state file by hand or deletes it, which switches the guard off.

# 13. Multi-agent mode and working preferences

Purpose: how one task is divided between agents, and how the user controls that work and how much appears in chat.
Status: written 2026-11-09, tested on small sample tasks only. The agent files are in the Claude Code plugin; other tools run solo.

## 1. Working preferences (`documentation/working_preferences.json`)
```json
{ "agentMode": "auto", "control": "checkpoints", "chatDetail": "minimal", "maxParallel": 3, "setBy": "owner name", "setOn": "2026-11-09" }
```
Ask these three questions together, each with its default marked as recommended. Use a structured question tool if the agent has one. If `12-company-defaults.md` sets a highest allowed control level, do not offer anything above it. Change the file whenever the user asks, and honour a one-off override for a single task without saving it.

| Setting | Options | Means |
|---|---|---|
| `agentMode` | `solo` | one agent does the whole task loop |
| | `team` | every task uses the roles below |
| | `auto` (default) | size S tasks solo; M and L tasks as a team |
| `control` | `step` | stop for approval after every stage |
| | `checkpoints` (default) | stop to approve the plan, and again before opening the pull request |
| | `autonomous` | run to the pull request; stop only for the triggers in `07`, section 8 |
| `chatDetail` | `minimal` (default) | questions and the final report only |
| | `standard` | also one line per stage |
| | `detailed` | also each agent's reasoning and results |
| `maxParallel` | 1 to 5 (default 3) | most Builders running at once |

Rules no setting can change:
- Owner gates, merging and deploying stay with the owner, including under `autonomous`.
- **Not verified**, **Owner actions** and anything blocked always appear in chat, including under `minimal`.
- Evidence always goes in the pull request and gate documents, whatever the chat detail. `minimal` shortens the chat, never the record.

## 2. Roles
| Role | Agent | Job | May change |
|---|---|---|---|
| Lead | the main session | plans, assigns, commits, merges agents' work, opens the pull request, talks to the user | the plan and task branch |
| Decomposer (Tier 1) | `unslop:decomposer` | breaks the task into sub-problems, ownership, order and unknowns | its `decomposition.md` only |
| Researcher (Tier 2) | `unslop:researcher` | answers the unknowns with evidence | its `research.md` only |
| Eval author | `unslop:eval-author` | turns acceptance into evals and tests; proves they fail | tests and `evals/` |
| Builder | `unslop:builder` | writes the code for one module | source, not tests, checks or documents |
| Checker | `unslop:checker` | runs the checks in `AGENTS.md`, reports numbers | nothing |
| Fixer | `unslop:fixer` | fixes failures from the Checker's output | source, not tests, checks or documents |
| Architecture Inspector | `unslop:architecture-inspector` | finds deviations from the architecture, ADRs and guardrails; verdict pass or fail | nothing |
| UX and UI Inspector | `unslop:ux-inspector` | finds deviations from the design system, UX rules and guardrails; verdict pass or fail | nothing |
| Edge-case Inspector | `unslop:edge-case-inspector` | hunts edge cases and stress-tests to the breaking point, only on local or owner-named test environments | tests and `evals/` |
| Reviewer | `unslop:reviewer` | compares the diff with the task, ADRs and guardrails; after a failed inspection, tests in full | nothing |
| Scribe | `unslop:scribe` | updates status, module docs, glossary and hub | `documentation/` and `hub/`, not ADRs or guardrails |

The Lead writes ADR changes itself, after the user decides. Subagents never talk to the user and never push, merge or open pull requests. In Claude Code a hook enforces these limits.

## 3. The three tiers
Every task runs in three tiers, in order: **1 Decompose, 2 Research, 3 Build**. Tier 3 has five sub-tiers: **3.1 Evals, 3.2 Code, 3.3 Verify, 3.4 Inspect and review, 3.5 Record**. Tier 1 and 2 outputs are files, so the next tier and any later session start from a record rather than from chat.

In a team task **every stage below is required**. The Lead does not do an agent's stage itself. If an agent cannot run, stop and tell the user (section 5). In Claude Code, hooks refuse to start an agent until the stage before it has finished for this task:

| Agent | Needs, for this task |
|---|---|
| Eval author | Decomposer and Researcher |
| Builder | Decomposer, Researcher and Eval author |
| Checker | a Builder or Fixer |
| Fixer | a Checker after the last code change |
| Inspectors | a Checker after the last code change (they may also run alone, outside a task) |
| Reviewer | a Checker and the Architecture Inspector after the last code change |
| Scribe | a Checker and a Reviewer after the last code change |

Hooks also refuse the pull request unless a Checker and Reviewer ran after the last code change. A fix therefore always goes back through 3.3 and 3.4.

Solo tasks follow the same tiers and sub-tiers and write the same two files, with one agent doing all of it. A size S task can keep each file to a few lines.

### Tier 1: Decompose
1. The Lead reads the task as `07` section 4 says and briefs the Decomposer.
2. The Decomposer writes `documentation/task_runs/<task-id>/decomposition.md`: sub-problems, file ownership, order, unknowns and out of scope. Under `step`, stop for approval.

### Tier 2: Research
3. The Researcher answers each unknown with evidence and writes `research.md` beside it. Under `step`, stop for approval.
4. A blocking unknown that stays unverified goes to the user. If research shows the decomposition is wrong, the Decomposer revises it once; after that, ask the user.
5. The Lead turns both files into the build plan. Under `step` or `checkpoints`, stop for approval here.

### Tier 3: Build
#### 3.1 Evals
6. **Evals.** The Eval author writes the tests, including any for shared contracts named in the decomposition, and shows them failing. A test that passes before the code exists is reported, not accepted. The Lead commits them, because Builders start from the last commit.

#### 3.2 Code
7. **Contracts first.** Anything several modules share (a schema, an API description, a shared package) is built by one Builder before the others start.
8. **Build.** One Builder per module, each in its own worktree, at most `maxParallel` at once, and each told exactly which files it owns, from the decomposition. Two Builders never share a file. If two modules cannot be separated, build them one after the other.
9. **Merge.** The Lead checks that each Builder's diff stayed inside its files, then merges the worktree branches into the task branch with `git merge` (never by copying files) and removes the worktrees.

#### 3.3 Verify
10. **Check.** The Checker runs the full set. A pass rests on the command output, never on an agent's opinion.
11. **Fix.** On failure, the Fixer gets the exact output and changes source only. The Checker runs again. After **two** failed attempts, stop and ask the user (`07`, section 8).

#### 3.4 Inspect and review
**Inspect first.** After the Checker passes, run the Architecture Inspector on every team task, and the UX and UI Inspector when the diff touches a user interface, side by side. Run the Edge-case Inspector when the diff changes behaviour that can be run, or when the owner asks, after the other two. The hook requires only the Architecture Inspector, since it cannot tell what a diff touches; the Lead is responsible for the other two and says in the report which ran and why any did not.

An inspector's **FAIL** means a defect or guardrail breach. The Lead sends every inspector report, unedited, to the Reviewer, who then does **full testing**: the whole check set, each defect reproduced or ruled out with evidence, and the edge cases around it. Confirmed blocking defects go to the Fixer, and the fix goes back through the Checker, the inspectors and the Reviewer. A **NOT INSPECTED** or **NOT TESTED** verdict is unverified, never a pass.

**Stress safety.** Stress and hostile input run only on this machine or a test environment the owner named, with made-up data, load raised in steps and hard caps. Never on production or third-party services. These are instructions to the agent; no hook can tell where a command sends traffic, so keep production credentials out of the environment.

12. **Review.** A fresh Reviewer gets the inspector reports, the task, the decomposition, the diff and the rules, not the Builder's reasoning. Blocking findings go back to step 11 and count toward the same limit. A Reviewer that could not read the diff has not reviewed: fix its access and run it again.

#### 3.5 Record
13. **Record.** The Scribe updates documents and the hub. The Lead then opens the pull request, or stops first under `step` or `checkpoints`, and reports in the format of `07` section 5, with **Ran** naming the Checker's numbers, each inspector's verdict and the Reviewer's verdict.

## 4. What the Lead gives each agent
Agents start with no memory of the conversation. Every brief names the task ID, the acceptance criteria, the files in scope, the ADRs and guardrails that bind it, and what to return. Agent results are claims: the Lead confirms them against the diff and the Checker's output before reporting them.

## 5. Stop conditions
Stop and ask if a blocking unknown stays unverified, a Builder needs a file it does not own, tests and requirements disagree, an agent reports that a check is wrong, or a guard blocks an action. A blocked action is a finding; never route around it. If an agent is unavailable, say so and continue solo only if the user agrees.

**Stuck agents.** In Claude Code the plugin's hook stops an agent that loops, and the agent must report to the Lead what it tried, the exact output and what blocks it. Treat that report like any other stop condition: do not start the same agent on the same brief again.

| Limit | What happens |
|---|---|
| The same call (tool and input) 3 times in a row | refused as a loop |
| The same call 5 times in the agent's last 20 calls | refused as a loop |
| More than 250 calls by one agent | refused as far past a normal task |
| A third Fixer for one task | refused until the owner approves on a question card or types "proceed" (step 11) |

**Force stop.** The owner can stop every agent at once with `/unslop:stop [reason]`. From then on the hook refuses every action of every Unslop agent, so running agents end at their next action, and no new one can start. The Lead stops what it can, changes nothing, and reports each stopped agent, the half-done work by file, the likely cause and the options. `/unslop:stop resume` lifts the stop; work restarts from the last finished stage. The stop lasts for the session. Press Esc first if the Lead itself is stuck, since a typed command waits until the Lead's turn ends.

**Recall and rollback.** In Claude Code the hook saves a checkpoint of every file git can see (untracked included, ignored files never) before each writing agent (Eval author, Builder, Fixer, Scribe) starts and after any Unslop agent finishes, skipping one when nothing changed. Checkpoints are commits under `refs/unslop/checkpoints/`, outside every branch, never pushed; the newest 50 are kept. `/unslop:recall` shows them with the commits and task stages, read-only. `/unslop:rollback <checkpoint | before <agent> | task ID | commit>` previews exactly what will change and acts only after the owner approves the rollback on a question card (or types "proceed"): files go back with a restore that first saves the current state (so the rollback can be undone), and commits are undone with `git revert`, never a hard reset or force push. The hook refuses a restore, a revert or a hard reset by any Unslop agent, and by the Lead without that approval.

## 6. Permissions a team needs
Background agents cannot stop to ask for a permission, so an unapproved command simply fails. At Gate 5, add the project's check commands and basic git commands (`status`, `diff`, `log`, `show`, `add`, `commit`) to the `permissions.allow` list in `.claude/settings.json`, and add `.claude/worktrees/` to `.gitignore`. Never allow push, merge or deploy commands for this.

In one headless test on a throwaway folder these rules were not applied from the project file, though the same rules passed with `--allowedTools` worked. The cause is unverified; it may be that the folder had not been trusted. If agents report denied commands, open the project once interactively and accept the trust prompt.

## 7. Limits
- `control` and `chatDetail` are followed as instructions. Hooks enforce roles, gates and the Checker and Reviewer requirement, not checkpoints.
- The pull-request check looks only at agents run in the current session.
- The hook stops Builders from touching tests and documents, but it does not know which module each Builder owns. The merge check in step 9 catches that.
- The order check sees agents that have finished, not ones still running, so the Lead must wait for every Builder before starting 3.3.
- Shell checks are pattern matching, not a sandbox.
- Checkpoints cover the main checkout, not Builders' separate worktrees, and are taken only at agent start and finish. Solo work between those points has no checkpoint unless the owner saves one (`unslop-checkpoint.mjs save`).
- Loop limits count identical calls only. An agent that loops with slightly different calls each time is caught by the 250-call limit or by the owner's `/unslop:stop`.
- Team mode costs noticeably more than solo. `auto` keeps small tasks solo for that reason.
- The bootstrap phases run solo. Team mode is for tasks in Phase 5 onward.

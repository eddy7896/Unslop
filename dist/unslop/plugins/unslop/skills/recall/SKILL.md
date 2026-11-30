---
name: "recall"
allowed-tools: "Read"
description: "Recall what happened: checkpoints taken around each agent, commits, task stages and what changed since. Read-only; pairs with rollback. Use only when explicitly asked."
argument-hint: "[checkpoint | task ID | file]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Recall

Change nothing. This command reads and reports, so the owner can see what happened and choose where to go back to.

The checkpoint tool is `node "${CLAUDE_SKILL_DIR}/scripts/unslop-checkpoint.mjs"`, run from the project root. In Claude Code the plugin's hook saves a checkpoint of every file git can see (untracked files included, ignored files never) before each writing agent starts and after any Unslop agent finishes. Checkpoints live under `refs/unslop/checkpoints/`, outside every branch, and are never pushed. The newest 50 are kept.

## With no argument: the timeline
1. `list` the checkpoints. Show the newest 15 as a table: id, time, label (such as "before builder" or "after checker").
2. `git log --oneline -15` on the current branch, and open pull requests with the host CLI (say "unverified" if it fails).
3. The current task and its stage: the plan's task marked doing, and its `documentation/task_runs/<ID>/` files if they exist.
4. For the newest three checkpoints, run `diff <id>` and give the number of files changed since each.

## With a checkpoint id (or `latest`)
Run `diff <id>` and list each file added, deleted or changed since then. To show one file as it was, use `git show <commit>:<path>` with the commit from `list --json`. Summarise large differences instead of pasting them.

## With a task ID
Show the task's plan entry and status, its commits (`git log --oneline --grep <ID>`), its pull request, its `task_runs` files, and the checkpoints taken while it ran (by time).

## With a file path
Show its `git log --oneline -10 -- <path>`, and the checkpoints whose version differs from the file now (`diff <id>` lists it).

## Finish
- Name anything you could not read instead of guessing ([07, section 1](references/07-agent-operating-protocol.md)).
- Builders working in separate worktrees ([13, section 3](references/13-multi-agent-mode.md)) are not in the main checkout's checkpoints; list them with `git worktree list`.
- End with how to go back: `/unslop:rollback <checkpoint id>` for files, or `/unslop:rollback <task ID or commit>` for commits.

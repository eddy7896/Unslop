---
name: "rollback"
allowed-tools: "Read"
description: "Roll back to a checkpoint, to before an agent ran, or undo a task's commits, after a preview and the owner's approval. The rollback can itself be undone. Use only when explicitly asked."
argument-hint: "<checkpoint | before <agent> | task ID | commit>"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Roll back

The owner typed this command to undo work. Nothing changes until they approve the preview. In Claude Code the plugin's hook refuses a restore or a revert until the owner approves the rollback (a question card, or a typed "proceed"), and never lets an Unslop agent roll back.

The checkpoint tool is `node "${CLAUDE_SKILL_DIR}/scripts/unslop-checkpoint.mjs"`, run from the project root (see `/unslop:recall`).

## 1. Find the target
The argument is one of:
- **a checkpoint id** (or `latest`): the files as they were then;
- **`before <agent>`**, such as `before builder`: the newest checkpoint with that label in `list`;
- **a task ID**: that task's commits (`git log --oneline --grep <ID>`) and its uncommitted work;
- **a commit**: that commit only.

With no argument, show the newest 10 checkpoints and the last 10 commits and ask which. If any Unslop agent is still running, ask the owner to run `/unslop:stop` first, because a running agent would keep changing files.

## 2. Choose the safe way back
- **Files not yet committed:** `restore <id> [paths...]` puts them back as they were at the checkpoint. It saves a checkpoint of the current files first, so the rollback can be undone. HEAD, branches, the index and ignored files (such as `.env`) are left alone.
- **Commits:** undo them with `git revert --no-edit`, newest first, which adds new commits and keeps history. Commits already on a shared or protected branch are reverted on a new branch and merged by pull request, as [06](references/06-git-branching-and-pr.md) requires.
- **Never:** `git reset --hard`, `git push --force`, `git clean`, deleting branches, worktrees or stashes, or touching ignored files. If the only way back needs one of these, stop and tell the owner why.

## 3. Preview and wait
Show, in under 15 lines:
- the target, and the way back you chose;
- every file that will be added, deleted or changed (`diff <id>`), or every commit that will be reverted, with its subject;
- what will be lost: nothing, because a safety checkpoint is saved first, or say exactly what if that is not so;
- what happens to the task in the plan.

Then ask with a question card such as *Run this rollback?* with `Proceed`, `Choose another target`, `Show one file first` and `Cancel`. Any answer but `Proceed` means do nothing.

## 4. Roll back
Run the restore or the reverts. If a revert conflicts, run `git revert --abort`, change nothing else, and report the conflicting files.

## 5. Afterwards
1. Run the project checks from `AGENTS.md` and report the exact results.
2. Set the task's status in the plan ([08](references/08-phase-plan-and-gates.md)) back to `todo` or `doing`, with a line saying what was rolled back, when and why. If the rollback means a decision changed, offer `/unslop:decision`.
3. Report: what was rolled back, the safety checkpoint id (`/unslop:rollback <id>` undoes this rollback), the check results, the files or worktrees you did not touch, and **Not verified** ([07, section 5](references/07-agent-operating-protocol.md)).

Builders' separate worktrees ([13, section 3](references/13-multi-agent-mode.md)) are not covered by checkpoints; removing one is the owner's call. Outside Claude Code nothing enforces the approval: follow these steps as instructions and say so.

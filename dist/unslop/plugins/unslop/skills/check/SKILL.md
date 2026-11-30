---
name: "check"
allowed-tools: "Read"
description: "Run the project's full check set (drift check, evals, tests) and report exact results without changing anything. Use only when explicitly asked."
argument-hint: "[strict]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Run the checks

1. Find the check commands in `AGENTS.md`. If it has none, say so and stop.
2. Run each one. Add `--strict` to the drift check if the argument is `strict`, as the weekly run in [05, section 6](references/05-drift-evals-tests.md) does.
3. Report a table: command, result, numbers (passed, failed, warnings), taken from the command output only.
4. For each failure, quote the first useful lines of output and name the file or rule involved.
5. Change nothing: do not fix code, edit tests or loosen a check. A failing check is a finding ([07, section 2](references/07-agent-operating-protocol.md)). Offer the fix as a next step.
6. End with **Not verified**: anything you could not run, and why.

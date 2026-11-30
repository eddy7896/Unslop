---
name: "status"
allowed-tools: "Read"
description: "Say where a bootstrapped project stands: phase or current task, next step, blockers and owner actions. Read-only. Use only when explicitly asked."
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Project status

Change nothing. This command only reads and reports.

1. Read `AGENTS.md`, `documentation/bootstrap_state.json` if it exists, the latest gate document, the implementation plan and `documentation/working_preferences.json`.
2. List open pull requests with the host CLI (for example `gh pr list`). If that fails, say "open pull requests: unverified" and do not guess.
3. Reply in this order, as [07, section 7](references/07-agent-operating-protocol.md) asks:
   - **Where we are:** two lines. During the bootstrap, name the phase and the next gate; afterwards, the current phase and its percent.
   - **In progress:** tasks marked doing, with their pull requests.
   - **Blocked:** tasks marked blocked and why.
   - **Owner actions:** anything waiting on the owner, including an unpassed gate.
   - **Next:** the one step you would take next.
4. Name each file you could not find instead of filling the gap. Phase and gate rules are in [08](references/08-phase-plan-and-gates.md).

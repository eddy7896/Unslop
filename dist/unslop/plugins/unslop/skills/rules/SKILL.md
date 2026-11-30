---
name: "rules"
allowed-tools: "Read"
description: "Adopt, tailor or show the project's unslop rules (engineering rules for AI-written code) in documentation/code_rules.md. Use only when explicitly asked."
argument-hint: "[area or rule ID]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Unslop rules for this project

The rule catalogue is [14](references/14-unslop-rules.md). The project's copy is `documentation/code_rules.md`.

**If the project's copy does not exist yet:**
1. Read the project brief, the architecture and the accepted ADRs, so you know whether the project has a UI, a database, a public API, payments, uploads and so on.
2. Write `documentation/code_rules.md` with one table per area from [14](references/14-unslop-rules.md) (BE, API, CODE, UI, SEC, CI). Columns: ID, rule in one line, status, enforced by (the actual tool or command in this project, or "review"), and reason or ADR. End it with the "Don'ts at a glance" list from [14, section 11](references/14-unslop-rules.md), leaving out lines for rules that are not applicable.
3. Status is **adopted**, **adapted** (name the project's tool, for example "Pydantic" for API-2) or **not applicable** (say why, for example "no user interface"). Never drop a rule silently.
4. A rule that needs an architecture choice (BE-1 layering, API-1 contract source, BE-10 queues, CI-5 migrations, SEC-1 auth middleware) points to the ADR that decides it. If there is none, propose one with status **Proposed** ([03](references/03-adr-templates.md)) and ask the owner.
5. Add a "Rules" line to `AGENTS.md` that links `code_rules.md` and says to follow it in every change.
6. During the bootstrap, do this in Phase 2 or later; the gate guard blocks it earlier.

**If it exists:**
- With an area (BE, API, CODE, UI, SEC, CI) or a rule ID as the argument: show those rules with their status and how each is enforced.
- With no argument: show counts by status, then list the adopted rules enforced only by review, because those are the ones most likely to slip.
- To change a rule's status, edit that row and give the reason. Waiving a rule for the whole project needs an ADR ([14, section 8](references/14-unslop-rules.md)).

**The scan:** if `tools/checks/unslop-scan.mjs` is missing and the project is at Gate 4 or later, copy `scripts/unslop-scan.mjs` and `scripts/test/unslop-scan.test.mjs` from this skill's folder into `tools/checks/`, fix the test's import path, and add the scan to the check commands in `AGENTS.md` and CI ([14, section 9](references/14-unslop-rules.md)).

End by listing what you changed and any owner decisions waiting.

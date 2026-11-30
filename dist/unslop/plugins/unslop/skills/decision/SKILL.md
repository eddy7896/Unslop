---
name: "decision"
allowed-tools: "Read"
description: "Record a decision as an ADR: new, or superseding an accepted one, then update the tasks and checks it affects. Use only when explicitly asked."
argument-hint: "<what was decided>"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Record a decision

The decision is the argument below. If it is missing or vague, ask what was decided and by whom.

1. Read `documentation/decisions/` and find any ADR this decision touches.
2. Write `documentation/decisions/ADR-NNNN-short-title.md` using the template and lifecycle in [03](references/03-adr-templates.md): the next unused number, Context, Decision, at least one alternative considered, Consequences and Enforcement.
3. Mark the origin honestly. Only the owner's own words make it **Decided by the owner** and **Accepted**; otherwise it is **Proposed** and you ask the owner.
4. If it replaces an accepted ADR, set the old one's status to **Superseded by ADR-NNNN**. Never edit an accepted ADR's Decision section.
5. Follow [08, section 7](references/08-phase-plan-and-gates.md): update the affected plan tasks, and if the old belief could come back, add a golden item ([04](references/04-guardrails-and-hallucination-checks.md)) or a drift rule ([05, section 2](references/05-drift-evals-tests.md)).
6. Report the ADR number, its status, and every file you changed.

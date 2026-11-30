---
name: "feature"
allowed-tools: "Read"
description: "Add a new feature to the plan: module document first, then sized tasks with acceptance, dependencies and what moves. Use only when explicitly asked."
argument-hint: "<feature description>"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Add a feature to the plan

The feature is the argument below. Write no code in this command.

1. Read the plan, the module documents and the ADRs the feature touches. Ask at most four questions if the feature is unclear.
2. Write or update the module document first ([02](references/02-documentation-set.md)).
3. Add task rows in the format of [08, section 3](references/08-phase-plan-and-gates.md): new IDs never reused, size S, M or L (split anything larger), acceptance as E-IDs and observable behaviour, dependencies and status `todo`. Order them ADR, server, contract, screens, docs.
4. If a decision is needed, propose it as an ADR with status **Proposed** ([08, section 7](references/08-phase-plan-and-gates.md)).
5. State what the feature depends on, what it moves later, and the new phase percent.
6. Ask the owner whether to proceed before any task starts. Refresh the hub's plan data afterwards, or say it is stale.

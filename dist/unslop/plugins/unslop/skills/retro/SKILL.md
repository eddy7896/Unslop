---
name: "retro"
allowed-tools: "Read"
description: "Write the retrospective for a gate or phase and draft improvements for the kit owner. Use only when explicitly asked."
argument-hint: "[gate or phase]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

# Gate retrospective

The gate or phase is the argument below; without one, use the latest passed gate.

1. Gather evidence: the gate document, merged pull requests since the last gate, check failures and fixes, blocked tasks, and `documentation/system_memory.md`.
2. Write the three lines from [08, section 8](references/08-phase-plan-and-gates.md) into `system_memory.md`: what slowed us, what the checks caught, what to change in the kit next time. Each line names its evidence.
3. Draft each kit improvement as a short note for the kit owner: the project, the failure, and the rule or check that would have prevented it. Do not send it; give it to the owner.
4. Report the three lines and the draft notes.

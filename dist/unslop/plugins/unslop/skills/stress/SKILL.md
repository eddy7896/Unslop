---
name: "stress"
allowed-tools: "Read"
description: "Stress-test this project and hunt edge cases with the Edge-case Inspector, then have any defects tested in full. Local or owner-named test environments only. Use only when explicitly asked."
argument-hint: "[target, flow or area]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Stress test

The owner typed this command to find where the software breaks. The argument is the target; with none, ask which part with a question card.

1. **Agree the target and limits first,** with a question card that states them: what will be tested, where it runs (localhost, or a test environment the owner names), the highest load, the time limit and what is stubbed. Start only after the owner approves.
2. **Refuse** production, third-party services and anything the project does not own, even if asked. If you cannot tell where requests will go, stop and say why.
3. **Run** the `unslop:edge-case-inspector` agent with the approved limits, under its safety rules ([13, section 3](references/13-multi-agent-mode.md)). Without agents, follow the same rules yourself.
4. **If the verdict is FAIL,** each defect is tested in full: reproduced or ruled out, with the edge cases around it. Give the report to `unslop:reviewer` when the hook allows it (it needs a Checker and the Architecture Inspector first); otherwise do that testing yourself and say the Reviewer did not run.
5. **Report:** verdicts, the load steps with numbers, the breaking point or the cap reached, confirmed defects by severity, tests written and what was **not tested**. One machine's numbers do not predict production capacity.
6. Offer fixes as plan tasks (`/unslop:feature`). Fix nothing in this command.

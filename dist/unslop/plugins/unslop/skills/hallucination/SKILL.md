---
name: "hallucination"
allowed-tools: "Read"
description: "Turn a hallucination seen in a session into a golden-set item and, where it can be detected mechanically, a drift rule. Use only when explicitly asked."
argument-hint: "<what the agent got wrong>"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Record a hallucination

The argument says what an agent claimed and what is true. If either part is missing, ask.

1. Confirm the truth from the repository, installed versions or a primary source. If you cannot, say so and stop: a golden item must rest on a verified answer.
2. Add an item to `evals/hallucination-golden.json` as [04](references/04-guardrails-and-hallucination-checks.md) describes: the next unused ID, `fact` or `trap`, severity (`critical` for security or data isolation), `mustInclude` groups and `mustNotInclude` for the wrong claim.
3. Write the ideal answer and run the grader on it. The new item must pass, and the wrong claim must fail.
4. If the mistake can be detected in files (a path, a version, a banned import), add a drift rule ([05, section 2](references/05-drift-evals-tests.md)) and show it failing on the wrong input.
5. Add one line to `documentation/system_memory.md`.
6. Report the item ID, the grader output, and the drift rule or why there is none.

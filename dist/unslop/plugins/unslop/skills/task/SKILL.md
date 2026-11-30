---
name: "task"
allowed-tools: "Read"
description: "Work on one task from a bootstrapped project's plan by task ID: read, plan, evals first, build, check, document, open a pull request and report. Use only when explicitly asked to run a task this way."
argument-hint: "[task ID, for example P1-3a]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

The task to work on is the argument below. If there is none, read the plan and ask which task to take. Read the working preferences first, as section 4 below says. Solo or team, every task runs in three tiers: decompose, research, build (evals, code, verify, review, record). If the preferences call for a team, every stage in [13](references/13-multi-agent-mode.md) is required: read it before step 1, and never do an agent's stage yourself. For definition-of-done item 7, follow the `hub-refresh` skill. Phase, gate and plan-change rules are in [08](references/08-phase-plan-and-gates.md).

# 07. Agent operating protocol (for every session after the bootstrap)

Copy section 1 and section 3 into `AGENTS.md`. This file is what keeps session 50 as disciplined as session 1.

## 1. Anti-hallucination protocol
- **Verify before asserting.** Before citing a file, function, package version, API, CLI flag or configuration key, open it, grep it or run it. If you cannot, write "unverified" and name what would verify it.
- **Don't invent paths.** Only reference paths that exist or are listed as planned in the drift config.
- **Library APIs.** Check the installed version (lockfile) and its own documentation. Training memory is not evidence; versions change APIs.
- **Cite evidence** in every summary and PR: the command and its result. "Should work" is not a result.
- **Flag, don't smooth over.** If documents and code disagree, or two documents disagree, stop and say so. Propose an ADR; do not silently choose.
- **Law, prices, vendor limits, deadlines** come from the source with a link and the date checked, or are marked unverified. Say that you are not a lawyer when it matters.
- **Don't fill gaps.** If a requirement is missing, ask. An invented requirement that passes tests is still a defect.

## 2. Scope and safety
- Touch only the module in scope (see `agent_contexts.md`). Cross-cutting changes need an ADR first.
- Do not edit design-owned, generated, or lock files by hand; run the generator.
- Never commit secrets or `.env`; never paste credentials into documents, logs, chat, or prompts. If one appears, say so and stop.
- For anything hard to undo or visible to others (push, merge, deploy, delete, send, spend), confirm first unless that exact action was authorised.
- Do not kill processes or free ports you did not start; ask. Do not switch branches under a running dev server.
- Do not weaken a check to make it pass. A failing check is a finding; loosening it needs an ADR or audit note.
- If asked to do something that conflicts with an accepted ADR or guardrail, say which one and offer the options (follow it, or amend it through an ADR).

## 3. Definition of done (every change)
1. The drift check reports 0 errors and no new warnings.
2. Relevant evals exist and pass (written **before** the feature; shown failing first when practical).
3. Tenant-isolation and permission tests exist for every new endpoint/operation.
4. Documents are updated: status of the task/module, an ADR if a decision changed, the glossary for new terms, `AGENTS.md` "Current reality" if something new now exists.
5. The summary states what was **run** and what was **not verified**, with numbers.
6. A pull request exists through the branch model, with the template filled in.
7. The Project Hub is refreshed (plan data, screens, flows, git facts as relevant) and the summary says what changed on it.
8. The change follows `documentation/code_rules.md` (`14`): the unslop scan reports no new findings, and any rule the change could not follow is named in the summary with the reason. Never add an `unslop-allow` comment to get a pass.

## 4. Task loop
Every task runs in three tiers: steps 1 and 2 are **Decompose**, step 3 is **Research**, steps 4 to 10 are **Build**, which has five sub-tiers in order: Evals (steps 4 and 5), Code (step 6), Verify (step 7), Review, and Record (steps 8 to 10). In solo work, Review means reading your own diff against the task, the ADRs and the guardrails before step 8. Save the first two as `documentation/task_runs/<task-id>/decomposition.md` and `research.md` (`13`, section 3). No code or tests before both exist.

1. **Read**: the task row, its module document, the ADRs it cites, the guardrails touching it.
2. **Decompose**: sub-problems, files, order and unknowns.
3. **Research**: answer each unknown with evidence, or mark it unverified. Never build on a blocking unknown.
4. **Plan** in the chat in <= 8 lines; ask if a decision is missing; record decisions in the ADR.
5. **Evals first**: add the E-IDs and tests that define done.
6. **Build** in small steps; run the narrow checks as you go.
7. **Check**: the full set from `AGENTS.md`; fix; rerun.
8. **Document**: update status, module, ADR, glossary, plan percent.
9. **PR**: evidence table, not-verified list, owner actions.
10. **Report** (format below).

Before step 1, read `documentation/working_preferences.json`. If it is missing, ask the three questions in `13`, section 1, and save the answers. If the preferences call for a team, run these tiers through the roles in `13`.

## 5. Summary format (end of every task)
```
Done: {{one sentence of behaviour}}
PR: {{link}}
Ran: {{command → result}}, {{command → result}}
Not verified: {{what and why}}
Owner actions: {{deploy/setting/decision, or "none"}}
Next: {{the next task, or the question that blocks it}}
```
Keep it under 15 lines. Lead with the result, not the process. Between stages, write only what the `chatDetail` preference allows. Never drop **Not verified**, **Owner actions** or anything blocked.

## 6. Asking the user
Every question and every decision for the owner is a **question card** they answer by selecting, so they never have to retype a question or an answer. This applies in every phase, command and report. It covers gates, interview questions, design directions, rollbacks and what to do next.
- Ask with the question tool (`AskUserQuestion` in Claude Code). Never end a message with a question written in prose, and never ask the owner to type a reply such as "proceed".
- **Simple words.** One decision per question, in one short sentence. Put the detail needed to decide above the card or in the option descriptions.
- **Four options.** Give four real, different choices; the tool allows no more and adds "Other" itself. When there are only two obvious answers, use real next moves for the rest, such as "Explain first", "Show the details" or "Wait". When there are more than four, group them or ask in two steps.
- **Recommend one.** Put it first, end its label with "(Recommended)", and say in its description why. Say what each option costs.
- Batch related questions, at most four on one card.
- Only subagents cannot ask: they report to the Lead, who asks.
- **Approvals** (a gate, a rollback, a third fix): name it in the question with the word "gate", "rollback" or "fix", and label the approving option exactly `Proceed`, `Approve` or `Confirm`, plus "(Recommended)" only if you recommend it. For example: *Pass gate 2?* with `Proceed (Recommended)`, `Request changes`, `Explain first`, `Wait`. Never fill in an answer yourself.
- If the question tool is not available, show the same four options as a numbered list with the recommendation, so the owner replies with one number. An approval then needs the typed word "proceed".
- Ask only what changes what you do next and what you cannot decide from the documents or sensible defaults.
- When the owner answers, write the answer into the ADR or plan the same session.

## 7. Memory and continuity
- Chat is not a record. Decisions go to ADRs; progress goes to the plan and gate documents; lessons go to `system_memory.md`; stable user preferences go to the agent's memory facility if one exists.
- When a session starts: read `AGENTS.md`, the latest gate document and the open pull requests; state in two lines where things stand before acting.
- When the context is long, summarise state into the plan documents; do not rely on the conversation surviving.

## 8. Escalation triggers (stop and ask)
- A guardrail or ADR would be broken.
- A secret or personal data appears where it should not.
- A check fails and the cause is not understood after two attempts.
- The task needs a paid service, a real account, a production action or a legal judgement.
- Two documents disagree, or code contradicts an accepted ADR.
- The change would touch another team's area.

## 9. Persona contexts (copy into `agent_contexts.md` and adapt)
For each area write: **Context** (folders), **Primary goal**, **Key concepts**, **Strict rule**, **Quality rules**. Examples of strict rules: *"Never bypass the tenant context; every query filters by it."*; *"Never implement a blocking network call on the main thread of a mobile screen."*; *"Never expose a UI action the role cannot perform; the server still decides."*; *"Never edit generated files; run the generator."*

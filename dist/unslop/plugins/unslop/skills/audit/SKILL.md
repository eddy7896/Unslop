---
name: "audit"
allowed-tools: "Read"
description: "Audit code against the unslop rules (engineering rules for AI-written code) and report violations with file, line and rule ID. Read-only. Use only when explicitly asked."
argument-hint: "[path or area]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Unslop audit

Change nothing. This command reads, runs the scan and reports.

1. **Scope.** The argument is a path or an area (BE, API, CODE, UI, SEC, CI). With no argument, audit the changes on the current branch against its base branch; if there are none, audit the application source.
2. **Rules.** Read `documentation/code_rules.md`. If it does not exist, use every rule in [14](references/14-unslop-rules.md) and say that the project has not adopted its rules yet (`/unslop:rules`). Skip rules marked not applicable.
3. **Scan.** Run the project's `tools/checks/unslop-scan.mjs` if it exists, otherwise `scripts/unslop-scan.mjs` from this skill's folder, with `--root` set to the project and `--config tools/checks/unslop-config.json` if that file exists. Keep only findings inside the scope. Open each finding and mark it **confirmed** or **false positive**, with the reason.
4. **Review.** Read the code in scope against the adopted rules the scan cannot see (layering, idempotency, transactions, N+1 queries, validation, DTOs, error envelopes, failure tests and so on), as [14, section 10](references/14-unslop-rules.md) describes. Report only what you can point to in a file. Do not guess about code you did not open.
5. **Report**, most severe first, as a table: file and line, rule ID, what is wrong, **blocking** or **minor**. Every confirmed rule violation is blocking ([14, section 10](references/14-unslop-rules.md)); minor is only for notes that break no rule. Then:
   - counts per area;
   - scan findings that were false positives, so the pattern can be improved in the kit;
   - **Not judged:** rules that cannot be checked from the code here (host settings, preview environments, deploy rollback) and anything you did not open.
6. Offer the fixes as plan tasks (`/unslop:feature`) or as part of the current task. Never fix them in this command, and never add an `unslop-allow` comment ([14, section 8](references/14-unslop-rules.md)). Facts follow [07, section 1](references/07-agent-operating-protocol.md): verify before asserting.

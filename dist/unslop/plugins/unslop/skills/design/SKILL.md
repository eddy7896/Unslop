---
name: "design"
allowed-tools: "Read"
description: "Create or update the project design system: design tokens, typography, logo concepts, components, design guardrails and reference artboards, checked by a script and reviewed on the hub. Use only when explicitly asked."
argument-hint: "[direction | update <what> | check | scan | refresh]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Design system

Everything you need is in [15](references/15-design-system.md): read it first. The starting files are in `assets/design-template/` in this skill's folder: `tokens.json`, the generated `tokens.css` and `tokens.js`, `logo/` and `artboards/index.html`. The check is `scripts/design-check.mjs` in this skill's folder, or the project's `tools/checks/design-check.mjs` once copied.

The argument picks the mode:
- **none or `direction`:** create the design system (below). If `documentation/design-system/` already exists, show its status and ask what to change instead.
- **`update <what>`:** change one part (a colour, the type scale, the logo, a component) by [15, section 11](references/15-design-system.md).
- **`check`:** run the token check and report; change nothing.
- **`scan [path]`:** run `design-check.mjs scan --root <path or the app source>`, open each finding, mark it confirmed or false positive, and report by rule ID; change nothing. Then review the code against the rules the scan cannot see ([15, section 9](references/15-design-system.md)).
- **`refresh`:** rebuild the generated files and copy the folder to `hub/design/`; change no design values.

## Create it
1. **Read** the Project Brief, ADR-0010 if it exists, `documentation/code_rules.md` (the UI rules) and any brand material the owner has. Existing brand material wins.
2. **Interview** with the questions in [15, section 2](references/15-design-system.md), at most four at a time, with defaults. Skip what the brief already answers.
3. **Propose two or three directions** in one table (mood, primary colour, font pairing with its licence, what each suits) with a recommendation. Wait for the owner's choice. Record it in ADR-0010 as *Proposed* ([03](references/03-adr-templates.md)).
4. **Build** `documentation/design-system/` ([15, section 3](references/15-design-system.md)) from the template:
   - `tokens.json` with the chosen direction ([15, section 4](references/15-design-system.md)). Choose colours so every contrast pair passes in both themes; compute, do not eyeball.
   - typography from [15, section 5](references/15-design-system.md): verify each font's licence at its source, or mark it **unverified**.
   - two or three logo concepts as simple SVG files in `logo/` ([15, section 6](references/15-design-system.md)), with the same file names as the template so the artboards find them. Say plainly that they are concepts and that the owner must check the name and trademark.
   - `design-system.md` (direction, colour use, typography, components with their states, voice) and `guardrails.md` (every table in [15, section 9](references/15-design-system.md), each rule adopted, adapted or not applicable with a reason; decide the *added* rules explicitly).
   - `artboards/index.html` copied unchanged from the template; replace only the sample screen with the product's most important screen, built from tokens.
5. **Build and check:** `node "${CLAUDE_SKILL_DIR}/scripts/design-check.mjs" build --dir documentation/design-system`, then the same command without `build`. Fix every finding in `tokens.json`, never in the generated files and never by loosening a limit.
6. **Show it:** copy `documentation/design-system/` to `hub/design/` and list each board in the hub's `design.json` ([09](references/09-project-hub.md)). Give the owner the hub link, or the path of `artboards/index.html` if there is no hub yet.
7. **From Gate 4 on**, copy `design-check.mjs` into `tools/checks/`, add the token check and the code scan to the check commands in `AGENTS.md` and CI as `E-DS`, and show each failing once on a deliberately bad input ([15, section 10](references/15-design-system.md)).
8. **Report:** the direction, each file written, the check result with numbers, the boards waiting for review, and **Not verified** (font licences, trademark, anything you could not load) ([07, section 5](references/07-agent-operating-protocol.md)).

The system is `proposed` until the owner approves every board. Never set `meta.status` to `approved` or mark ADR-0010 *Accepted* without the owner's own words.

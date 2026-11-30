---
name: "settings"
allowed-tools: "Read"
description: "Show or change the working preferences: agent mode, control level, chat detail and the most Builders at once. Use only when explicitly asked."
argument-hint: "[setting value]"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Working preferences

The preferences live in `documentation/working_preferences.json`, in the shape and with the options in [13, section 1](references/13-multi-agent-mode.md).

- **With no argument:** show the current values in one short table, then ask the three questions from [13, section 1](references/13-multi-agent-mode.md) together, each with its default marked as recommended. Use a structured question tool if you have one.
- **With an argument** such as `control autonomous` or `chatDetail standard`: change only that value.
- If [12](references/12-company-defaults.md) sets a highest allowed control level, do not offer or save anything above it; say why.
- Write the file with the file-editing tools, never the shell, and set `setBy` and `setOn`. In Claude Code a hook checks every value and refuses invalid ones.
- A change for one task only is not saved: say it applies until that task ends.
- Finish by stating the values now in force.

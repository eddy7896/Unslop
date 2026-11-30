---
name: "hub-refresh"
allowed-tools: "Read"
description: "Refresh a bootstrapped project's Project Hub after a task, pull request or state change: plan data, git facts, screens, diagrams and owner reviews. Use when a task finishes or the hub is stale."
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Refresh the Project Hub

1. Read `documentation/live_documents.md` in the project to find where this hub lives and how it is written.
2. Follow the refresh routine in [09, section 5](references/09-project-hub.md), in order. Skip a step only when nothing it covers changed, and say so.
3. Use the shapes and the versioned-write protocol in [10](references/10-hub-data-model.md). Never overwrite a document without checking its version.
4. Read git facts with the commands in [11, section 3](references/11-hub-screens-and-architecture.md). If the host cannot be read, write "unverified: could not read the host"; do not reuse old facts.
5. Never put secrets, tokens or real personal data on the hub.
6. Before saying the hub is current, go through the checklist in [11, section 5](references/11-hub-screens-and-architecture.md).
7. End by saying what changed on the hub and what could not be verified.

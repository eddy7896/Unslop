---
name: "stop"
allowed-tools: "Read"
description: "Force-stop all Unslop agents (for example when one is stuck in a loop), take stock of half-done work and wait for the owner. \"resume\" lifts the stop. Use only when explicitly asked."
argument-hint: "[reason] | resume"
disable-model-invocation: true
---

Files for this skill are in `${CLAUDE_SKILL_DIR}`. In the text below, a two-digit name such as `09` means the file with that number in `references/`, and `hub-template/` means `assets/hub-template/`.

**Asking the owner:** every question or decision is an `AskUserQuestion` card, never a question in prose and never a request to type a reply. Use one short, plain question, four options (the tool adds "Other"), and your recommendation first, labelled "(Recommended)". For a gate, rollback or extra-fix approval, name it in the question and label the approving option `Proceed`. Without the tool, number the four options so the owner replies with one number.

# Force stop

The owner typed this command. In Claude Code the plugin's hook has already acted on it when you read this:
- **`/unslop:stop [reason]`**: every action of every Unslop agent is now refused, and no new Unslop agent can start.
- **`/unslop:stop resume`** (or `clear`, `off`): the stop is lifted.

## If the argument is `resume`, `clear` or `off`
Say the stop is lifted. Do not restart anything on your own: ask the owner which task to continue, and start it again from its last finished stage ([13, section 3](references/13-multi-agent-mode.md)).

## Otherwise: stop everything
1. **Start nothing.** Launch no agents, run no checks, change no files, and do not retry what was stuck.
2. **End running agents.** If you have a tool that stops a background agent or task, use it on every Unslop agent still running. Agents you cannot stop end at their next action, because the hook refuses it.
3. **Take stock, reading only:** `git status`, `git worktree list` and `git stash list`. For each agent that was running or stopped, say what it was doing and, if it was looping, the call it kept repeating and the error it got.
4. **Report** in under 15 lines, leading with the result as [07, section 5](references/07-agent-operating-protocol.md) asks:
   - **Stopped:** each agent and its task stage.
   - **Half done:** uncommitted changes and worktrees, by file. Do not discard, reset or delete them; that is the owner's call.
   - **Likely cause:** what blocked the loop, quoting the exact output. Say "unverified" if you are not sure.
   - **Options:** resume from the last finished stage, hand the task to solo mode, change the task, or roll back to the checkpoint taken before the stuck agent started (`/unslop:rollback`). Recommend one.
   - **Not verified:** anything you could not check, such as an agent you could not confirm has ended.
5. Wait for the owner. Remind them that `/unslop:stop resume` lifts the stop.

Outside Claude Code, or if hooks are not running, nothing enforces the stop: follow the steps above as instructions and say so. The automatic loop limits are in [13, section 5](references/13-multi-agent-mode.md).

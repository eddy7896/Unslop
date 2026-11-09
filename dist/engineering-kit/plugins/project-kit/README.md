# project-kit

Generated from the project bootstrap kit, version 0.8. Do not edit this folder; change the kit and rebuild.

Takes a new software project from idea to a documented, guarded and tested repository, then keeps every later task under the same rules. An interview, architecture proposal, documents, Project Hub, automated checks and git workflow each pass through an owner approval, six gates in all, and nothing is built before its gate. Each task then runs in order: decompose, research, evals, code, verify, review and record. It can run solo or with eight specialist agents, and you choose how much control you keep and how much appears in chat. Hooks block work past the current gate, keep each agent to its own files and enforce the stage order. Merging and deploying stay with you.

## Commands

- `/project-kit:bootstrap [idea]`: start or resume a project through the six approval gates.
- `/project-kit:task <ID>`: work on one plan task under the operating protocol.
- `/project-kit:hub-refresh`: bring the Project Hub up to date.

## The six gates

1. Project Brief confirmed
2. Architecture approved
3. Documents reviewed
3b. Project Hub live
4. Checks green
5. Git workflow enforced

## How a task runs

| Stage | Agent | Output |
|---|---|---|
| 1 Decompose | Decomposer | sub-problems, file ownership, order, unknowns |
| 2 Research | Researcher | each unknown answered with evidence |
| 3.1 Evals | Eval author | tests shown failing before the code exists |
| 3.2 Code | Builders | one module each, in separate worktrees |
| 3.3 Verify | Checker, Fixer | full checks; at most two fix attempts, then ask |
| 3.4 Review | Reviewer | diff compared with the task, ADRs and guardrails |
| 3.5 Record | Scribe | status, documents and Project Hub updated |

The first time, the agent asks three things: solo or team, how much control you keep (each stage, checkpoints or autonomous), and how much it writes in chat.

## Requirements and limits

- Hooks need `node` on the machine and a Claude Code surface that runs plugin hooks.
- Control and chat-detail settings are followed as instructions; hooks do not enforce them.
- Solo tasks follow the stage order as instructions only.
- This kit has not yet been run end to end on a fresh project. Pilot it on a small, low-risk one first.

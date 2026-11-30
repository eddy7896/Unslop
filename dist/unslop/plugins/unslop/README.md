# unslop

Generated from the project bootstrap kit, version 0.19.1. Do not edit this folder; change the kit and rebuild.

Takes a new project from idea to a documented, guarded and tested repository through six owner-approved gates, then runs every task in order: decompose, research, evals, code, verify, review, record. Work solo or with eight specialist agents, and choose how much control you keep and how much appears in chat. Hooks block work past the current gate, keep each agent to its own files and enforce the stage order. Merging and deploying stay with you.

## Commands

- `/unslop:bootstrap [idea]`: start or resume a project through the six approval gates.
- `/unslop:task <ID>`: work on one plan task under the operating protocol.
- `/unslop:hub-refresh`: bring the Project Hub up to date.
- `/unslop:status`: say where the project stands, what is next and what is blocked; changes nothing.
- `/unslop:settings [setting value]`: show or change solo/team mode, control level, chat detail and parallel Builders.
- `/unslop:check [strict]`: run the project checks and report exact numbers; changes nothing.
- `/unslop:decision <what was decided>`: record a decision as an ADR, superseding the old one if it changed.
- `/unslop:feature <feature description>`: add a new feature to the plan as sized tasks, before any code.
- `/unslop:hallucination <what the agent got wrong>`: turn a seen hallucination into a golden-set item and, if mechanical, a drift rule.
- `/unslop:retro [gate or phase]`: write the gate retrospective and draft improvements for the kit owner.
- `/unslop:rules [area or rule ID]`: adopt, tailor or show the project's unslop rules for AI-written code.
- `/unslop:stop [reason] | resume`: force-stop every Unslop agent that is stuck or looping, then report what is half done; `resume` lifts it.
- `/unslop:recall [checkpoint | task ID | file]`: show the checkpoints, commits and agent stages behind the work, and what changed since each; changes nothing.
- `/unslop:rollback <checkpoint | before <agent> | task ID | commit>`: put files or commits back to an earlier point after showing exactly what changes; needs the owner's "proceed".
- `/unslop:design [direction | update <what> | check | scan | refresh]`: create or change the design system: tokens, typography, logo concepts, components, design rules, a code scan and artboards for owner review.
- `/unslop:audit [path or area]`: check code against the unslop rules and report violations; changes nothing.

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
| 3.3 Verify | Checker, Fixer | full checks; at most two fix attempts, then ask (hook-enforced) |
| 3.4 Review | Reviewer | diff compared with the task, ADRs and guardrails |
| 3.5 Record | Scribe | status, documents and Project Hub updated |

The first time, the agent asks three things: solo or team, how much control you keep (each stage, checkpoints or autonomous), and how much it writes in chat.

## Requirements and limits

- Hooks need `node` on the machine and a Claude Code surface that runs plugin hooks.
- Control and chat-detail settings are followed as instructions; hooks do not enforce them.
- Solo tasks follow the stage order as instructions only.
- An agent that repeats the same call or runs far too long is stopped and told to report; `/unslop:stop` stops them all.
- Checkpoints are saved around every agent; `/unslop:recall` shows them and `/unslop:rollback` goes back to one after your "proceed". They cover the main checkout, not Builder worktrees.
- This kit has not yet been run end to end on a fresh project. Pilot it on a small, low-risk one first.

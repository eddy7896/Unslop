# Unslop privacy policy

Last updated: 2026-11-30. Unslop is published by Easyio Technologies.

**Easyio Technologies receives no data from the plugin.** It has no account, server, analytics or telemetry, and its hooks and scripts make no network requests.

## What stays on your machine
| Data | Purpose | Where | How long |
|---|---|---|---|
| Your latest prompt and your answers on question cards are read, not saved. A timestamp is kept if one is an approval. | approve a gate or a rollback | the plugin data folder | until your next message, or until the approval is used |
| The reason typed after `/unslop:stop` (first 200 characters) | force stop | the plugin data folder | until `/unslop:stop resume` |
| Names of the Unslop agents that finished | keep task stages in order | the plugin data folder | until you delete the folder |
| Hashes of an Unslop agent's tool calls | detect loops | the plugin data folder | until that agent finishes; left behind if it is interrupted |
| Checkpoints: snapshots of the project's files, including untracked files that `.gitignore` does not exclude | recall and rollback | your project's git repository, under `refs/unslop/checkpoints/` | the newest 50 |

The plugin data folder is the one Claude Code gives the plugin, or `~/.claude/unslop-data`. You can delete it at any time. Checkpoints can contain secrets if a secret file is not ignored by git, so keep such files in `.gitignore`. Unslop does not push checkpoints; commands that copy every git reference, such as `git push --mirror`, would include them.

## What connects to other services
- **Claude.** Unslop's instructions run inside Claude Code. What Claude reads and writes is handled under your agreement with Anthropic.
- **Web research.** The Researcher agent can use web search and web fetch to check facts. Your permission settings in Claude Code control this.
- **Your git host.** Some workflow steps use `git` or your host's command-line tool, such as `gh`, with your own sign-in.
- **Pages Unslop adds to your project.** The Project Hub loads the Mermaid library from `cdn.jsdelivr.net` when you open its System flow tab, unless you host your own copy. The sample design system loads fonts from `fonts.googleapis.com`. Your browser's request gives those services your IP address and browser details, under their own privacy policies. The hub also remembers your theme choice in your browser. If you set the hub up to save reviews to a shared database, your page host stores them.

## Contact
Questions and requests: [open an issue](https://github.com/eddy7896/Unslop/issues). Issues are public, so do not include personal data or secrets.

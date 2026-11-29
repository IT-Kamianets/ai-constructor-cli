# Agent Guide: ai-constructor-cli

This is the **CLI Agent** constructor of the IT Kamianets AI Framework (AI ITKP): the starter repository
for an AI agent that people run as a command in the terminal. The same agent can also serve the
`ai-core` HTTP API, so apps on other devices can drive it.

- Constructor page: https://ai.itkamianets.com/constructors/cli
- Build an agent: https://ai.itkamianets.com/docs/build-an-agent
- All packages, as Markdown for agents: https://ai.itkamianets.com/packages.md
- Architecture: https://ai.itkamianets.com/docs/architecture
- Security: https://ai.itkamianets.com/docs/security

Status: works end to end on `ai-core` 0.3 and `ai-ollama` 0.1 (from GitHub): first-run setup, chat,
one-shot tasks, `--serve` for apps, sessions in `~/.<name>/sessions`.

## Layout

| Path | Contents |
|---|---|
| `src/agent.ts` | `config` (name, version, description, folders), `defaultProvider()`, `buildAgent()`. |
| `src/tools.ts` | The agent's tools; `files.list` is an example of a safe read-only tool. |
| `src/cli.ts` | The command: chat, one task, `--serve`, `--setup`, `--help`, `--version`. |
| `prompts/` | The system prompt and other prompts, as Markdown with a header. |
| `rules/` | Rules of the agent's domain, one Markdown file each. |
| `skills/<name>/SKILL.md` | One folder per skill, with any files it needs. |
| `test/` | `knowledge.test.js` checks the Markdown headers; `agent.test.js` runs the agent with a scripted model. |

Every Markdown file in `prompts/`, `rules/` and `skills/` starts with a header:

```markdown
---
name: scope
description: When this applies, in one line.
---
```

## When you start a new agent from this starter

1. Rename: `name` and `bin` in `package.json` (the package is `<agent>-cli`), `config.name`,
   `config.version` and `config.description` in `src/agent.ts`, the title of `README.md`.
2. Write the system prompt in `prompts/system.md`, then the rules and skills of your domain. Keep them
   about your domain: generic behavior, such as asking before a destructive action, comes from `ai-core`.
   Start with a few and add more as you see what the agent gets wrong.
3. Pick the provider in `defaultProvider()`: `ollama()` for local models (default) or `anthropic()` from
   `ai-anthropic` for Claude. Add the tools the agent needs in `src/tools.ts`, or framework packages
   (`ai-unity`, `ai-assetra`, `ai-firebase`; install them from npm as `@wawjs/<name>`, for example `npm install @wawjs/ai-unity`).
   Test the agent with `scriptedProvider` from `ai-core/testing`, as `test/agent.test.js` does.
4. Replace this section with what your agent does, so the next agent working here knows.

## Framework rules

- Layers, from generic to specific: schemas, core, providers, integrations, constructors, agent packages.
  Each layer uses only the layers above it. Domain logic never goes into `ai-core`; the agent's rules
  never go into framework packages.
- A package more than one agent could use belongs in the framework as `ai-*`, not in the agent.
- To change a framework package, clone it next to the agent, `npm link` it, work on a branch and open a
  pull request.
- Privileged work runs on the agent host; every tool declares what it touches; the user approves
  privileged actions; secrets never go to the model or to apps; the HTTP API listens on this computer
  only unless the user turns remote access on.

## Stack and commands

- Node.js 24 LTS, TypeScript 7, ESM only, few runtime dependencies.
- `npm start` builds and runs the command (`npm start -- "a task"` for one task); `npm test` builds and runs `node --test` on `test/**/*.test.js`.
- CI runs `npm test` on every push to `master` and on pull requests.

## Writing and commits

- Never use the em dash in any text: code, comments, docs or commit messages.
- Commit messages carry no Co-Authored-By or other AI attribution.

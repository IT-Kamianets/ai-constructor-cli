# ai-constructor-cli

The **CLI Agent** starter of the [IT Kamianets AI Framework](https://ai.itkamianets.com) (AI ITKP):
start here to build an AI agent that people run as a command in the terminal.

The agent holds all the logic: chat, tasks, sessions, projects, tools and approvals work in the terminal
with no app. Apps (the Agent App starter, the server starter, your own) drive the same agent through
`--serve`.

> Status: **works end to end** on `ai-core` 0.4: setup, chat with session and project commands, one-shot
> tasks, the HTTP API for apps with a kept token, project folders for servers. Tested with a scripted model
> and a real `--serve` process.

## Start a new agent

```bash
git clone https://github.com/IT-Kamianets/ai-constructor-cli <agent-name>
cd <agent-name>
git remote set-url origin https://github.com/<you>/<agent-name>.git
npm install
npm run rename -- <agent-name> "what the agent does"
npm start
```

The first run finds or installs Ollama and downloads a model that fits the computer, asking before each
step (`MY_AGENT_PROVIDER=anthropic` uses Claude instead). Then follow [AGENTS.md](AGENTS.md): write the
agent's prompt, rules and skills, and add the tools it needs.

## The command

```text
my-agent                       chat in the terminal (/help lists the chat commands)
my-agent <task...>             run one task and print the answer
my-agent --serve [--port N]    start the HTTP API for apps (this computer only, port 53011)
my-agent --sessions            list sessions
my-agent --projects            list projects
my-agent --setup               set up the model provider again
my-agent --new-token           replace the API token apps use
my-agent --help | --version
```

Options: `--resume <id>`, `--project <id|name>`, `--home <folder>` (default `~/.my-agent`),
`--workspaces <folder>` (project folders, for servers), `--cors <origins>`, `--token-file <file>`,
`--no-setup`. Environment: `MY_AGENT_PROVIDER` (`ollama` or `anthropic`), `MY_AGENT_MODEL`,
`MY_AGENT_PORT`, `MY_AGENT_HOME`, `MY_AGENT_WORKSPACES`, `MY_AGENT_CORS_ORIGINS`, `MY_AGENT_TOKEN`.

In the chat: `/new`, `/sessions`, `/resume <n|id>`, `/title <text>`, `/delete`, `/projects`,
`/project <n|name|none>`, `/move <n|name|none>`, `/exit`.

## With an app

`my-agent --serve` listens on `http://127.0.0.1:53011`, allows the Agent App in development
(`http://localhost:4200`) and keeps its token in `~/.my-agent/token`, so the app connects again after a
restart. Add your app's domain to `corsOrigins` in `src/config.ts` or with `--cors`.

On a server, `ai-server` from
[ai-constructor-server](https://github.com/IT-Kamianets/ai-constructor-server) starts the agent with the
same flags: `my-agent --serve --port <n> --home /var/lib/ai/my-agent --workspaces /srv/ai/my-agent --no-setup`.
Several instances can share one `--home`.

## What is inside

- `src/config.ts`: everything `npm run rename` changes and every agent setting
- `src/agent.ts`: the provider, tools and data folders (`buildAgent`)
- `src/tools.ts`: the agent's own tools, with one example (`system.info`)
- `src/options.ts`, `src/token.ts`, `src/cli.ts`: the command
- `prompts/`, `rules/`, `skills/`: what makes the agent yours, as Markdown files
- `test/`: checks that run with `npm test`

Included packages: `ai-core`, `ai-workspace` (files, and commands when turned on), `ai-ollama`,
`ai-anthropic`. Optional: `ai-unity`, `ai-assetra`, `ai-firebase`.

More: [constructor page](https://ai.itkamianets.com/constructors/cli),
[build an agent](https://ai.itkamianets.com/docs/build-an-agent).

## License

MIT

# ai-constructor-cli

The **CLI Agent** starter of the [IT Kamianets AI Framework](https://ai.itkamianets.com) (AI ITKP):
start here to build an AI agent that people run as a command in the terminal.

> Status: **works end to end** on `ai-core` 0.3 and `ai-ollama` 0.1: setup, chat, one-shot tasks, the
> HTTP API for apps, sessions on disk. Tested with a scripted model.

## Start a new agent

```bash
git clone https://github.com/IT-Kamianets/ai-constructor-cli <agent-name>
cd <agent-name>
git remote set-url origin https://github.com/<you>/<agent-name>.git
npm install
npm start
```

The first run finds or installs Ollama and downloads a model that fits the computer, asking before each
step. Then follow [AGENTS.md](AGENTS.md): rename the command, write the agent's prompt, rules and skills,
and add the tools it needs.

## The command

```text
my-agent                 chat in the terminal
my-agent <task...>       run one task and print the answer
my-agent --serve [port]  start the HTTP API for apps (this computer only, with a token)
my-agent --setup         set up the model provider again
my-agent --help | --version
```

Sessions are kept in `~/.my-agent/sessions`. `AGENT_MODEL` picks an Ollama model instead of `auto`.

## What is inside

- `src/agent.ts`: the agent's name, provider and folders (`buildAgent`)
- `src/tools.ts`: the agent's tools, with one example (`files.list`)
- `src/cli.ts`: the command
- `prompts/`, `rules/`, `skills/`: what makes the agent yours, as Markdown files
- `test/`: checks that run with `npm test`

Included packages: `ai-core`, `ai-ollama`. Optional: `ai-anthropic` (Claude), `ai-unity`, `ai-assetra`,
`ai-firebase`.

More: [constructor page](https://ai.itkamianets.com/constructors/cli),
[build an agent](https://ai.itkamianets.com/docs/build-an-agent).

## License

MIT

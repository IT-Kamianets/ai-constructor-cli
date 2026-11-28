# ai-constructor-cli

The **CLI Agent** starter of the [IT Kamianets AI Framework](https://ai.itkamianets.com) (AI ITKP):
start here to build an AI agent that people run as a command in the terminal.

> Status: **initialized**. The layout, build and tests work. The agent itself starts working once
> `ai-core` and `ai-ollama` are released.

## Start a new agent

```bash
git clone https://github.com/IT-Kamianets/ai-constructor-cli <agent-name>
cd <agent-name>
git remote set-url origin https://github.com/<you>/<agent-name>.git
npm install
npm start
```

Then follow [AGENTS.md](AGENTS.md): rename the command, write the agent's prompt, rules and skills, and
add the tool packages it needs.

## What is inside

- `src/`: the agent's configuration and the command's entry point
- `prompts/`, `rules/`, `skills/`: what makes the agent yours, as Markdown files
- `test/`: checks that run with `npm test`

Included packages (once released): `ai-core`, `ai-ollama`.
Optional: `ai-unity`, `ai-assetra`, `ai-firebase`.

More: [constructor page](https://ai.itkamianets.com/constructors/cli),
[build an agent](https://ai.itkamianets.com/docs/build-an-agent).

## License

MIT

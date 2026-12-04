/**
 * Everything that makes this agent yours and that `npm run rename -- <name>` changes. Keep agent
 * settings here so a new agent from the starter only edits this file, its Markdown and its tools.
 */
export const config = {
	/** The command name, also the data folder (~/.<name>) and the agent name apps see. */
	name: 'my-agent',
	version: '0.0.0',
	description: 'a command-line AI agent built on the IT Kamianets AI Framework',
	/** Environment variables start with this: MY_AGENT_PROVIDER, MY_AGENT_MODEL, MY_AGENT_PORT and so on. */
	envPrefix: 'MY_AGENT',
	/** Where `--serve` listens unless told otherwise. The Agent App starter suggests this address. */
	port: 53011,
	/** Web apps allowed to call the API from a browser; add your app's domain once it is deployed. */
	corsOrigins: ['http://localhost:4200'],
	/** The model provider unless <PREFIX>_PROVIDER says otherwise: 'ollama' (local) or 'anthropic' (Claude). */
	provider: 'ollama' as 'ollama' | 'anthropic',
	/**
	 * The workspace tools from ai-workspace: files and commands in the folder of the session. Writes,
	 * deletes and commands always ask the user first. Set readOnly to offer only the read tools.
	 */
	workspace: { readOnly: false, commands: false },
	/** Model calls per turn before the agent stops and asks how to continue. */
	maxSteps: 40,
	/** Folders of Markdown files next to dist/. */
	prompts: 'prompts',
	rules: 'rules',
	skills: 'skills',
};

/**
 * The agent's configuration: what makes this agent yours.
 *
 * Once ai-core and ai-ollama are released, this file becomes:
 *
 *   import { createAgent } from 'ai-core';
 *   import { ollama } from 'ai-ollama';
 *
 *   export const agent = createAgent({
 *     name: config.name,
 *     provider: ollama({ model: 'auto' }),
 *     tools: [],
 *     prompts: config.prompts,
 *     rules: config.rules,
 *     skills: config.skills,
 *   });
 */

export interface AgentConfig {
	/** The command name, also used for the agent's session folder. */
	name: string;
	/** One line that says what the agent is for. */
	description: string;
	/** Folders with the agent's own Markdown files, relative to the package root. */
	prompts: string;
	rules: string;
	skills: string;
}

export const config: AgentConfig = {
	name: 'my-agent',
	description: 'A command-line AI agent built on the IT Kamianets AI Framework.',
	prompts: 'prompts',
	rules: 'rules',
	skills: 'skills',
};

/**
 * The agent: what makes it yours. Rename it, pick the provider, add tools, and keep prompts,
 * rules and skills in their folders.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAgent, FileSessionStore, sessionFolder, type Provider, type SessionStore } from '@wawjs/ai-core';
import { ollama } from '@wawjs/ai-ollama';
import { tools } from './tools.js';

export const config = {
	/** The command name, also the folder for sessions (~/.<name>/sessions). */
	name: 'my-agent',
	version: '0.0.0',
	description: 'a command-line AI agent built on the IT Kamianets AI Framework',
	prompts: 'prompts',
	rules: 'rules',
	skills: 'skills',
};

/** The package root: prompts/, rules/ and skills/ live next to dist/. */
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The model provider. Local models through Ollama by default; for Claude, install @wawjs/ai-anthropic and
 * return `anthropic()` instead.
 */
export function defaultProvider(): Provider {
	return ollama({ model: process.env.AGENT_MODEL ?? 'auto' });
}

export function buildAgent(options: { provider?: Provider; sessions?: SessionStore; cwd?: string } = {}) {
	return createAgent({
		name: config.name,
		version: config.version,
		description: config.description,
		provider: options.provider ?? defaultProvider(),
		tools,
		baseDir: packageRoot,
		prompts: config.prompts,
		rules: config.rules,
		skills: config.skills,
		cwd: options.cwd ?? process.cwd(),
		sessions: options.sessions ?? new FileSessionStore(sessionFolder(config.name)),
	});
}

/**
 * The agent: provider, tools, knowledge and where it keeps its data. Agent settings live in
 * config.ts; add your own tools in tools.ts.
 */
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentFolder, createAgent, FileProjectStore, FileSessionStore, type ProjectStore, type Provider, type SessionStore } from '@wawjs/ai-core';
import { anthropic } from '@wawjs/ai-anthropic';
import { ollama } from '@wawjs/ai-ollama';
import { workspaceTools } from '@wawjs/ai-workspace';
import { config } from './config.js';
import { tools as ownTools } from './tools.js';

export { config };

/** The package root: prompts/, rules/ and skills/ live next to dist/. */
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The model provider: Ollama (local models) or Claude, from the config or <PREFIX>_PROVIDER. */
export function makeProvider(provider: 'ollama' | 'anthropic' = config.provider, model?: string): Provider {
	if (provider === 'anthropic') return anthropic(model ? { model } : {});
	return ollama({ model: model ?? 'auto' });
}

export interface BuildOptions {
	provider?: Provider;
	/** The data folder; sessions and projects go in its sessions/ and projects/ folders. */
	home?: string;
	sessions?: SessionStore;
	projects?: ProjectStore;
	/** Where sessions outside a project work. Default: the current folder. */
	cwd?: string;
	/** The root of project folders (servers). */
	workspaces?: string;
}

export function buildAgent(options: BuildOptions = {}) {
	const home = options.home ?? agentFolder(config.name);
	return createAgent({
		name: config.name,
		version: config.version,
		description: config.description,
		provider: options.provider ?? makeProvider(),
		// No root: the tools work in each session's folder (its project's folder, or cwd).
		tools: [...workspaceTools(config.workspace), ...ownTools],
		baseDir: packageRoot,
		prompts: config.prompts,
		rules: config.rules,
		skills: config.skills,
		cwd: resolve(options.cwd ?? process.cwd()),
		maxSteps: config.maxSteps,
		sessions: options.sessions ?? new FileSessionStore(join(home, 'sessions')),
		projects: options.projects ?? new FileProjectStore(join(home, 'projects')),
		...(options.workspaces ? { workspaces: options.workspaces } : {}),
	});
}

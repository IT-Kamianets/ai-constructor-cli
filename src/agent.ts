/**
 * The agent: provider, tools, knowledge and where it keeps its data. Agent settings live in
 * config.ts; add your own tools in tools.ts.
 *
 * Orchestration comes from @wawjs/ai-orchestrator. With one provider the agent works as it always did and
 * can still delegate large requests as plans. With `<home>/endpoints.json` it routes every turn across the
 * configured endpoints and balances equal ones.
 */
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentFolder, createAgent, FileProjectStore, FileSessionStore, type Agent, type ProjectStore, type Provider, type SessionStore, type Tool } from '@wawjs/ai-core';
import { anthropic } from '@wawjs/ai-anthropic';
import { ollama } from '@wawjs/ai-ollama';
import {
	agentExecutor,
	createOrchestrator,
	createRegistry,
	createRouter,
	FileTaskStore,
	modelPlanner,
	orchestratorTools,
	planTools,
	remoteExecutor,
	routedProvider,
	type EndpointDefinition,
	type Executor,
	type ModelRegistry,
	type Orchestrator,
	type Router,
	type TaskStore,
} from '@wawjs/ai-orchestrator';
import { workspaceTools } from '@wawjs/ai-workspace';
import { config } from './config.js';
import type { EndpointConfig, RemoteConfig } from './endpoints.js';
import { tools as ownTools } from './tools.js';

export { config };

/** The package root: prompts/, rules/ and skills/ live next to dist/. */
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The model provider: Ollama (local models) or Claude, from the config or <PREFIX>_PROVIDER. */
export function makeProvider(provider: 'ollama' | 'anthropic' = config.provider, model?: string): Provider {
	if (provider === 'anthropic') return anthropic(model ? { model } : {});
	return ollama({ model: model ?? 'auto' });
}

/** The provider of one endpoint from endpoints.json. */
export function makeEndpointProvider(e: EndpointConfig): Provider {
	if (e.provider === 'anthropic') return anthropic(e.model ? { model: e.model } : {});
	return ollama({ model: e.model ?? 'auto', ...(e.host ? { host: e.host } : {}) });
}

export interface BuildOptions {
	/** The one provider, when there is no endpoints file. */
	provider?: Provider;
	/** Inference endpoints: when given, every turn is routed across them. */
	endpoints?: EndpointDefinition[];
	/** Other environments that run tasks (remoteExecutor). */
	remotes?: RemoteConfig[];
	/** The data folder; sessions, projects and plans go in its folders. */
	home?: string;
	sessions?: SessionStore;
	projects?: ProjectStore;
	plans?: TaskStore;
	/** Where sessions outside a project work. Default: the current folder. */
	cwd?: string;
	/** The root of project folders (servers). */
	workspaces?: string;
	env?: NodeJS.ProcessEnv;
}

export interface Runtime {
	agent: Agent;
	/** The agent that runs delegated tasks: the same tools and knowledge, without delegation of its own. */
	worker: Agent;
	/** Runs a task with the worker on this computer; --serve-tasks offers it to other machines. */
	executor: Executor;
	registry: ModelRegistry;
	router: Router;
	orchestrator: Orchestrator;
}

export function buildRuntime(options: BuildOptions = {}): Runtime {
	const home = options.home ?? agentFolder(config.name);
	const env = options.env ?? process.env;
	const single = options.provider ?? (options.endpoints?.length ? undefined : makeProvider());
	const registry = createRegistry(options.endpoints?.length ? options.endpoints : [{ id: 'default', provider: single! }]);
	const router = createRouter(registry);
	// One provider: unchanged. Several endpoints: the router chooses per turn.
	const provider = options.endpoints?.length ? routedProvider({ router }) : single!;
	const plans = options.plans ?? new FileTaskStore(join(home, 'plans'));
	const sessions = options.sessions ?? new FileSessionStore(join(home, 'sessions'));
	const projects = options.projects ?? new FileProjectStore(join(home, 'projects'));
	const cwd = resolve(options.cwd ?? process.cwd());

	const base = (name: string, tools: Tool[], store: SessionStore) =>
		createAgent({
			name,
			version: config.version,
			description: config.description,
			provider,
			// No root: the tools work in each session's folder (its project's folder, or cwd).
			tools: [...workspaceTools(config.workspace), ...ownTools, ...tools],
			baseDir: packageRoot,
			prompts: config.prompts,
			rules: config.rules,
			skills: config.skills,
			cwd,
			maxSteps: config.maxSteps,
			sessions: store,
			projects,
			...(options.workspaces ? { workspaces: options.workspaces } : {}),
		});

	// Task sessions are kept apart from the user's sessions.
	const worker = base(config.name, planTools(plans), options.sessions ? options.sessions : new FileSessionStore(join(home, 'task-sessions')));
	const executor = agentExecutor({ agent: worker, name: 'agent', description: `${config.name} itself, on this computer, with its own tools.` });
	const executors: Executor[] = [
		executor,
		...(options.remotes ?? []).map((r) =>
			remoteExecutor({
				name: r.name,
				url: r.url,
				...(r.tokenEnv && env[r.tokenEnv] ? { token: env[r.tokenEnv] } : {}),
				...(r.description ? { description: r.description } : {}),
			}),
		),
	];
	const orchestrator = createOrchestrator({ router, executors, store: plans, planner: modelPlanner({ router }) });
	const agent = base(config.name, [...planTools(plans), ...orchestratorTools(orchestrator)], sessions);
	return { agent, worker, executor, registry, router, orchestrator };
}

export function buildAgent(options: BuildOptions = {}): Agent {
	return buildRuntime(options).agent;
}

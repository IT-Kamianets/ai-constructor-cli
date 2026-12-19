#!/usr/bin/env node
/**
 * The command. Everything the agent can do works here in the terminal; apps reach the same agent
 * through `--serve`.
 */
import { createInterface } from 'node:readline/promises';
import type { Agent, ApprovalRequest, SetupIO } from '@wawjs/ai-core';
import { join } from 'node:path';
import { report, serveTasks } from '@wawjs/ai-orchestrator';
import { buildRuntime, config, makeEndpointProvider, makeProvider } from './agent.js';
import { endpointDefinitions, loadEndpoints } from './endpoints.js';
import { HELP, parseOptions, UsageError } from './options.js';
import { loadToken } from './token.js';

async function ask(question: string): Promise<string> {
	if (!process.stdin.isTTY) return '';
	const rl = createInterface({ input: process.stdin, output: process.stdout });
	try {
		return (await rl.question(question)).trim().toLowerCase();
	} finally {
		rl.close();
	}
}

const setupIO: SetupIO = {
	confirm: async (question) => ['y', 'yes'].includes(await ask(`${question} [y/N] `)),
	info: (message) => console.log(message),
	progress: (label, percent) => process.stdout.write(`\r${label}: ${percent.toFixed(1)}%${percent >= 100 ? '\n' : ''}`),
};

/** A project by id or name; a name that does not exist yet becomes a new project. */
async function projectId(agent: Agent, ref: string | undefined): Promise<string | undefined> {
	if (!ref) return undefined;
	const projects = await agent.listProjects();
	const found = projects.find((p) => p.id === ref) ?? projects.find((p) => p.name.toLowerCase() === ref.toLowerCase());
	return (found ?? (await agent.createProject(ref))).id;
}

const when = (iso: string) => iso.slice(0, 16).replace('T', ' ');

async function main(args: string[]): Promise<void> {
	const options = parseOptions(args);
	if (options.mode === 'help') return void console.log(HELP);
	if (options.mode === 'version') return void console.log(config.version);
	if (options.mode === 'new-token') {
		await loadToken(options, true);
		return void console.log(`A new token is in ${options.tokenFile}. Apps need it to connect again.`);
	}

	const file = await loadEndpoints(options.endpointsFile);
	const runtime = buildRuntime({
		...(file?.endpoints.length ? { endpoints: endpointDefinitions(file, makeEndpointProvider) } : { provider: makeProvider(options.provider, options.model) }),
		...(file?.remotes.length ? { remotes: file.remotes } : {}),
		home: options.home,
		workspaces: options.workspaces,
	});
	const { agent } = runtime;
	if (file?.endpoints.length && (options.mode === 'chat' || options.mode === 'serve')) {
		const status = await runtime.registry.check();
		for (const e of status) console.log(`Endpoint ${e.id} (${e.provider}, ${e.device.kind}): ${e.available ? 'ready' : `not available${e.lastError ? `: ${e.lastError}` : ''}`}`);
	}

	if (options.mode === 'sessions') {
		const sessions = await agent.sessions.list();
		const names = new Map((await agent.listProjects()).map((p) => [p.id, p.name]));
		if (!sessions.length) return void console.log('No sessions yet.');
		for (const s of sessions) {
			const project = s.projectId ? `  [${names.get(s.projectId) ?? s.projectId}]` : '';
			console.log(`${s.id}  ${when(s.updatedAt)}  ${s.title ?? '(untitled)'}${project}  (${s.messageCount} messages)`);
		}
		return;
	}
	if (options.mode === 'projects') {
		const projects = await agent.listProjects();
		if (!projects.length) return void console.log('No projects yet.');
		for (const p of projects) console.log(`${p.id}  ${when(p.updatedAt)}  ${p.name}  (${p.sessionCount} sessions${p.folder ? `, ${p.folder}` : ''})`);
		return;
	}

	if (options.mode === 'plans') {
		const plans = await runtime.orchestrator.store.list();
		if (!plans.length) return void console.log('No plans yet.');
		for (const p of plans) console.log(report(p), '\n');
		return;
	}

	if (options.mode === 'setup' || (options.setup && options.mode === 'chat')) await agent.provider.setup?.(setupIO);
	if (options.setup && options.mode === 'serve') {
		// A service must keep running: the API still lists sessions and projects, and turns report the provider error.
		await Promise.resolve(agent.provider.setup?.(setupIO)).catch((error) =>
			console.warn(`Warning: the model provider is not ready: ${error instanceof Error ? error.message : String(error)}`),
		);
	}
	if (options.mode === 'setup') return void console.log('Ready.');

	const approve = async (request: ApprovalRequest) => {
		const answer = await ask(`${request.summary}\napprove? [y/N] `);
		return { approved: answer === 'y' || answer === 'yes' };
	};

	if (options.mode === 'serve-tasks') {
		const local = options.host === '127.0.0.1' || options.host === 'localhost' || options.host === '::1';
		const token = local ? undefined : await loadToken(options);
		const server = await serveTasks({
			executor: runtime.executor,
			folder: join(options.home, 'remote-tasks'),
			router: runtime.router,
			port: options.port,
			host: options.host,
			...(token ? { token } : {}),
			...(process.stdin.isTTY ? { approve } : {}),
		});
		console.log(`${config.name} task server: ${server.url}`);
		if (token) console.log(process.stdout.isTTY ? `Token: ${token}` : `Token: in ${options.tokenFile}`);
		const stop = () => void server.close().then(() => process.exit(0));
		process.on('SIGINT', stop);
		process.on('SIGTERM', stop);
		return;
	}

	if (options.mode === 'serve') {
		const token = await loadToken(options);
		const server = await agent.serve({ port: options.port, token, corsOrigins: options.corsOrigins });
		console.log(`${config.name} API: ${server.url}`);
		// The token is printed only to a person at a terminal, never into service logs.
		console.log(process.stdout.isTTY ? `Token: ${server.token}` : `Token: in ${options.tokenFile}`);
		console.log(`Allowed web apps: ${options.corsOrigins.join(', ') || 'none'}`);
		if (options.workspaces) console.log(`Project folders: ${options.workspaces}`);
		const stop = () => void server.close().then(() => process.exit(0));
		process.on('SIGINT', stop);
		process.on('SIGTERM', stop);
		return;
	}

	const project = await projectId(agent, options.project);

	if (options.mode === 'chat') {
		if (options.resume && !(await agent.sessions.get(options.resume))) throw new UsageError(`No session ${options.resume}. --sessions lists them.`);
		return agent.chat({ ...(options.resume ? { session: options.resume } : {}), ...(project ? { projectId: project } : {}) });
	}

	const session = await agent.createSession(project ? { projectId: project } : {});
	const result = await agent.run(options.task, { approve, session });
	if (result.text) console.log(result.text);
	if (result.stopReason === 'error') {
		const error = result.events.find((e) => e.type === 'error');
		console.error(error && 'message' in error ? error.message : 'The task failed.');
		process.exitCode = 1;
	}
}

main(process.argv.slice(2)).catch((error) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = error instanceof UsageError ? 2 : 1;
});

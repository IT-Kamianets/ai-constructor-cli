import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryProjectStore, MemorySessionStore } from '@wawjs/ai-core';
import { scriptedProvider, textStep, toolStep } from '@wawjs/ai-core/testing';
import { buildAgent, buildRuntime, config } from '../dist/agent.js';
import { loadEndpoints } from '../dist/endpoints.js';
import { MemoryTaskStore } from '@wawjs/ai-orchestrator';
import { writeFile } from 'node:fs/promises';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const memory = () => ({ sessions: new MemorySessionStore(), projects: new MemoryProjectStore() });

test('the agent loads its prompts, rules, skills and tools', async () => {
	const agent = buildAgent({ provider: scriptedProvider([]), ...memory() });
	const system = await agent.systemPrompt();
	assert.ok(system.startsWith(`You are ${config.name}`));
	assert.match(system, /You are my-agent, an assistant/);
	assert.match(system, /## scope/);
	assert.match(system, /- example: An example skill/);
	const names = (await agent.info()).tools.map((t) => t.name).sort();
	assert.deepEqual(names, ['files.delete', 'files.edit', 'files.list', 'files.read', 'files.search', 'files.write', 'plan.done', 'plan.set', 'skill.read', 'system.info', 'tasks.delegate', 'tasks.status']);
});

test('a task runs end to end with the workspace tools in the current folder', async () => {
	const provider = scriptedProvider([toolStep('files.list', { path: '.', depth: 1 }), textStep('The project has a package.json.')]);
	const agent = buildAgent({ provider, ...memory(), cwd: projectRoot });
	const result = await agent.run('What is in the project?');
	assert.equal(result.text, 'The project has a package.json.');
	const listing = result.events.find((e) => e.type === 'tool_result');
	assert.equal(listing.isError, false);
	assert.match(listing.output, /package\.json/);
});

test('the workspace tools stay inside the session folder', async () => {
	const provider = scriptedProvider([toolStep('files.read', { path: '../outside.txt' }), textStep('ok')]);
	const agent = buildAgent({ provider, ...memory(), cwd: projectRoot });
	const result = await agent.run('x');
	assert.equal(result.events.find((e) => e.type === 'tool_result').isError, true);
});

test('with workspaces, a project session works in its project folder', async () => {
	const root = await mkdtemp(join(tmpdir(), 'cli-workspaces-'));
	try {
		const provider = scriptedProvider([toolStep('files.write', { path: 'hello.txt', content: 'hi' }), textStep('Written.')]);
		const agent = buildAgent({ provider, ...memory(), workspaces: root });
		const project = await agent.createProject('Demo', { folder: 'demo' });
		const session = await agent.createSession({ projectId: project.id });
		const result = await agent.run('write hello', { session, approve: async () => ({ approved: true }) });
		assert.equal(result.events.find((e) => e.type === 'tool_result').isError, false);
		const { readFile } = await import('node:fs/promises');
		assert.equal(await readFile(join(root, 'demo', 'hello.txt'), 'utf8'), 'hi');
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

test('system.info answers without asking', async () => {
	const provider = scriptedProvider([toolStep('system.info', {}), textStep('ok')]);
	const agent = buildAgent({ provider, ...memory() });
	const result = await agent.run('what computer is this?');
	const call = result.events.find((e) => e.type === 'tool_call');
	assert.equal(call.needsApproval, false);
	assert.match(result.events.find((e) => e.type === 'tool_result').output, /"os"|"platform"/);
});

test('with endpoints every turn is routed, and a failing endpoint falls back', async () => {
	const down = scriptedProvider([new Error('connection refused')], 'qwen3:8b');
	const server = scriptedProvider([textStep('from the server')], 'qwen3:8b');
	const { agent, registry } = buildRuntime({
		endpoints: [
			{ id: 'pc', provider: down },
			{ id: 'server', provider: server, device: { id: 'server', kind: 'server' } },
		],
		...memory(),
		plans: new MemoryTaskStore(),
	});
	const result = await agent.run('hello');
	assert.equal(result.text, 'from the server');
	assert.equal(registry.status().find((e) => e.id === 'pc').lastError, 'connection refused');
});

test('a large request is delegated as a plan run by the worker agent', async () => {
	const plans = new MemoryTaskStore();
	const provider = scriptedProvider([
		toolStep('tasks.delegate', { request: 'rename the example skill' }),
		toolStep('files.list', { path: 'skills', depth: 1 }),
		textStep('```json\n{"ok": true, "summary": "Renamed it.", "changedFiles": ["skills/example/SKILL.md"]}\n```'),
		textStep('It is done.'),
	]);
	const { agent } = buildRuntime({ provider, ...memory(), plans, cwd: projectRoot });
	const result = await agent.run('rename the example skill');
	const delegated = result.events.find((e) => e.type === 'tool_result');
	assert.equal(delegated.isError, false);
	assert.match(delegated.output, /\[x\] t1\. rename the example skill \(scripted on default\): Renamed it\./);
	const [plan] = await plans.list();
	assert.equal(plan.state, 'succeeded');
	assert.deepEqual(plan.tasks[0].result.changedFiles, ['skills/example/SKILL.md']);
});

test('endpoints.json is read and checked', async () => {
	const home = await mkdtemp(join(tmpdir(), 'endpoints-'));
	try {
		const file = join(home, 'endpoints.json');
		assert.equal(await loadEndpoints(file), undefined);
		await writeFile(file, JSON.stringify({ endpoints: [{ id: 'pc', provider: 'ollama', model: 'qwen3:8b' }], remotes: [{ name: 'unity-pc', url: 'http://10.0.0.7:53090', tokenEnv: 'UNITY_PC_TOKEN' }] }));
		const loaded = await loadEndpoints(file);
		assert.equal(loaded.endpoints[0].id, 'pc');
		assert.equal(loaded.remotes[0].name, 'unity-pc');
		await writeFile(file, JSON.stringify({ endpoints: [{ id: 'x', provider: 'openai' }] }));
		await assert.rejects(loadEndpoints(file), /provider ollama or anthropic/);
	} finally {
		await rm(home, { recursive: true, force: true });
	}
});

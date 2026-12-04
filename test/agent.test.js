import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryProjectStore, MemorySessionStore } from '@wawjs/ai-core';
import { scriptedProvider, textStep, toolStep } from '@wawjs/ai-core/testing';
import { buildAgent, config } from '../dist/agent.js';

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
	assert.deepEqual(names, ['files.delete', 'files.edit', 'files.list', 'files.read', 'files.search', 'files.write', 'skill.read', 'system.info']);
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

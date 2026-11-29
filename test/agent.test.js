import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { MemorySessionStore } from '@wawjs/ai-core';
import { scriptedProvider, textStep, toolStep } from '@wawjs/ai-core/testing';
import { buildAgent, config } from '../dist/agent.js';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

test('the agent loads its prompts, rules and skills', async () => {
	const agent = buildAgent({ provider: scriptedProvider([]), sessions: new MemorySessionStore() });
	const system = await agent.systemPrompt();
	assert.ok(system.startsWith(`You are ${config.name}`));
	assert.match(system, /You are my-agent, an assistant/);
	assert.match(system, /## scope/);
	assert.match(system, /- example: An example skill/);
	const info = await agent.info();
	assert.deepEqual(info.tools.map((t) => t.name).sort(), ['files.list', 'skill.read']);
});

test('a task runs end to end with the example tool', async () => {
	const provider = scriptedProvider([toolStep('files.list', { path: '.' }), textStep('The project has a package.json.')]);
	const agent = buildAgent({ provider, sessions: new MemorySessionStore(), cwd: projectRoot });
	const result = await agent.run('What is in the project?');
	assert.equal(result.text, 'The project has a package.json.');
	const listing = result.events.find((e) => e.type === 'tool_result');
	assert.equal(listing.isError, false);
	assert.match(listing.output, /^package\.json$/m);
	assert.match(listing.output, /^src\/$/m);
});

test('files.list stays inside the project folder', async () => {
	const provider = scriptedProvider([toolStep('files.list', { path: '..' }), textStep('ok')]);
	const agent = buildAgent({ provider, sessions: new MemorySessionStore(), cwd: projectRoot });
	const result = await agent.run('x');
	assert.match(result.events.find((e) => e.type === 'tool_result').output, /outside the project folder/);
});

test('the command prints help and its version', async () => {
	const run = promisify(execFile);
	const help = await run(process.execPath, ['dist/cli.js', '--help'], { cwd: projectRoot });
	assert.match(help.stdout, /^my-agent: /);
	assert.match(help.stdout, /--serve \[port\]/);
	const version = await run(process.execPath, ['dist/cli.js', '--version'], { cwd: projectRoot });
	assert.equal(version.stdout.trim(), config.version);
});

/**
 * The agent's own tools. Replace the example with tools of your domain, or add framework packages
 * such as ai-unity, ai-assetra or ai-firebase.
 */
import { readdir } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { defineTool, type Tool } from '@wawjs/ai-core';

/** An example read-only tool: lists files in a folder of the project. */
export const listFiles = defineTool<{ path?: string }>({
	name: 'files.list',
	description: 'Lists the files and folders in a folder of the project. Paths are relative to the project folder.',
	input: {
		type: 'object',
		properties: { path: { type: 'string', description: 'A folder relative to the project folder. Default: the project folder.' } },
		additionalProperties: false,
	},
	access: ['read'],
	run: async ({ path = '.' }, { cwd }) => {
		const target = resolve(cwd, path);
		const inside = relative(cwd, target);
		if (inside.startsWith('..') || resolve(inside) === inside) return { output: 'The path is outside the project folder.', isError: true };
		const entries = await readdir(target, { withFileTypes: true });
		const lines = entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name)).sort();
		return lines.length ? lines.join('\n') : '(empty folder)';
	},
});

export const tools: Tool[] = [listFiles];

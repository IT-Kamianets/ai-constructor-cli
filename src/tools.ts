/**
 * The agent's own tools, next to the workspace tools from ai-workspace. Add tools of your domain here,
 * or framework packages such as ai-unity, ai-assetra or ai-firebase.
 */
import { defineTool, detectSystem, type Tool } from '@wawjs/ai-core';

/** An example read-only tool: what computer the agent runs on. Read tools run without asking. */
export const systemInfo = defineTool<Record<string, never>>({
	name: 'system.info',
	description: 'Tells the operating system, CPU, memory, GPUs and free disk of the computer the agent runs on.',
	input: { type: 'object', properties: {}, additionalProperties: false },
	access: ['read'],
	run: async () => JSON.stringify(await detectSystem(), null, 2),
});

export const tools: Tool[] = [systemInfo];

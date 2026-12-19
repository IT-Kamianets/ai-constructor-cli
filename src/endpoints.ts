/**
 * Inference endpoints and remote task servers, from `<home>/endpoints.json` (or the file in
 * <PREFIX>_ENDPOINTS). Without the file the agent uses its one provider, as before.
 *
 * {
 *   "endpoints": [
 *     { "id": "pc", "provider": "ollama", "model": "qwen3:8b" },
 *     { "id": "server", "provider": "ollama", "model": "qwen3:8b", "host": "http://10.0.0.5:11434", "device": { "id": "server", "kind": "server" } },
 *     { "id": "claude", "provider": "anthropic", "model": "claude-opus-5-5", "device": { "id": "anthropic", "kind": "cloud" } }
 *   ],
 *   "remotes": [{ "name": "unity-pc", "url": "http://10.0.0.7:53090", "tokenEnv": "UNITY_PC_TOKEN", "description": "Runs VRoom scene tasks." }]
 * }
 *
 * No secrets in the file: Claude reads ANTHROPIC_API_KEY as always, a remote's token comes from the
 * environment variable it names.
 */
import { readFile } from 'node:fs/promises';
import type { Provider } from '@wawjs/ai-core';
import type { DataClass, Device, EndpointDefinition, ModelSpec } from '@wawjs/ai-orchestrator';

export interface EndpointConfig {
	id: string;
	provider: 'ollama' | 'anthropic';
	model?: string;
	/** Ollama's address on another machine. */
	host?: string;
	device?: Device;
	models?: ModelSpec[];
	maxConcurrent?: number;
	maxDataClass?: DataClass;
}

export interface RemoteConfig {
	name: string;
	url: string;
	/** The environment variable that holds the remote's token. */
	tokenEnv?: string;
	description?: string;
}

export interface EndpointsFile {
	endpoints: EndpointConfig[];
	remotes: RemoteConfig[];
}

const KINDS = new Set(['pc', 'server', 'cloud', 'phone']);

/** Reads and checks the file. Returns undefined when there is none. */
export async function loadEndpoints(file: string): Promise<EndpointsFile | undefined> {
	let raw: string;
	try {
		raw = await readFile(file, 'utf8');
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
	let data: Partial<EndpointsFile>;
	try {
		data = JSON.parse(raw) as Partial<EndpointsFile>;
	} catch {
		throw new Error(`${file} is not valid JSON.`);
	}
	const endpoints = data.endpoints ?? [];
	const remotes = data.remotes ?? [];
	if (!Array.isArray(endpoints) || !Array.isArray(remotes)) throw new Error(`${file}: endpoints and remotes must be lists.`);
	for (const e of endpoints) {
		if (!e?.id || (e.provider !== 'ollama' && e.provider !== 'anthropic')) throw new Error(`${file}: every endpoint needs an id and provider ollama or anthropic.`);
		if (e.device && (!e.device.id || !KINDS.has(e.device.kind))) throw new Error(`${file}: endpoint ${e.id} has a device without an id or a kind pc, server, cloud or phone.`);
	}
	for (const r of remotes) if (!r?.name || !/^https?:\/\//.test(r.url ?? '')) throw new Error(`${file}: every remote needs a name and an http(s) url.`);
	return { endpoints, remotes };
}

/** Turns the file's endpoints into registry entries with real providers. */
export function endpointDefinitions(file: EndpointsFile, make: (e: EndpointConfig) => Provider): EndpointDefinition[] {
	return file.endpoints.map((e) => ({
		id: e.id,
		provider: make(e),
		...(e.device ? { device: e.device } : {}),
		...(e.models ? { models: e.models } : {}),
		...(e.maxConcurrent ? { maxConcurrent: e.maxConcurrent } : {}),
		...(e.maxDataClass ? { maxDataClass: e.maxDataClass } : {}),
	}));
}

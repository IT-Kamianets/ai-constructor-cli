/**
 * The command line, read from flags and environment variables. The flags are the same for every agent
 * built from the starter, so tools such as `ai-server` can start any of them the same way:
 *
 *   <agent> --serve --port 53011 --home /var/lib/ai/<agent> --workspaces /srv/ai/<agent>
 */
import os from 'node:os';
import { join, resolve } from 'node:path';
import { config } from './config.js';

export type Mode = 'chat' | 'task' | 'serve' | 'serve-tasks' | 'setup' | 'sessions' | 'projects' | 'plans' | 'new-token' | 'help' | 'version';

export interface CliOptions {
	mode: Mode;
	/** The task text in task mode. */
	task: string;
	/** The agent's data folder: sessions, projects and the API token. */
	home: string;
	/** The root of project folders; projects then get a folder each. */
	workspaces?: string;
	port: number;
	/** Where --serve-tasks listens. Default 127.0.0.1; any other address uses the API token. */
	host: string;
	/** Inference endpoints and remote task servers (`<home>/endpoints.json` or <PREFIX>_ENDPOINTS). */
	endpointsFile: string;
	/** Every origin the API answers in a browser: the config's plus --cors and the environment. */
	corsOrigins: string[];
	/** The API token file; <PREFIX>_TOKEN replaces the file's token. */
	tokenFile: string;
	token?: string;
	provider: 'ollama' | 'anthropic';
	model?: string;
	/** Continue this session (chat). */
	resume?: string;
	/** Work in this project, by id or name (chat, task). */
	project?: string;
	/** Skip the provider setup (services, where nobody can answer its questions). */
	setup: boolean;
}

export class UsageError extends Error {}

const VALUE_FLAGS = new Set(['--port', '--host', '--home', '--workspaces', '--cors', '--token-file', '--resume', '--project']);
const MODE_FLAGS: Record<string, Mode> = {
	'--serve': 'serve',
	'--serve-tasks': 'serve-tasks',
	'--plans': 'plans',
	'--setup': 'setup',
	'--sessions': 'sessions',
	'--projects': 'projects',
	'--new-token': 'new-token',
	'--help': 'help',
	'-h': 'help',
	'--version': 'version',
	'-v': 'version',
};

const list = (value: string | undefined) =>
	(value ?? '')
		.split(',')
		.map((origin) => origin.trim().replace(/\/+$/, ''))
		.filter(Boolean);

export function parseOptions(args: string[], env: NodeJS.ProcessEnv = process.env): CliOptions {
	const variable = (name: string) => env[`${config.envPrefix}_${name}`] || undefined;
	const values: Record<string, string> = {};
	const words: string[] = [];
	let mode: Mode | undefined;
	let setup = true;

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		const [flag, inline] = arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
		if (flag === '--no-setup') {
			setup = false;
		} else if (MODE_FLAGS[flag]) {
			if (mode && mode !== MODE_FLAGS[flag]) throw new UsageError(`${flag} cannot be combined with --${mode}.`);
			mode = MODE_FLAGS[flag];
			// The 0.x form `--serve 53011` still works.
			if (flag === '--serve' && /^\d+$/.test(args[i + 1] ?? '')) values['--port'] = args[++i];
		} else if (VALUE_FLAGS.has(flag)) {
			const value = inline ?? args[++i];
			if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} needs a value.`);
			values[flag] = value;
		} else if (arg.startsWith('-') && words.length === 0) {
			throw new UsageError(`Unknown option ${arg}. Try --help.`);
		} else {
			words.push(arg);
		}
	}

	if (words.length && mode) throw new UsageError(`--${mode} takes no task text.`);
	const home = resolve(values['--home'] ?? variable('HOME') ?? join(os.homedir(), `.${config.name}`));
	const workspaces = values['--workspaces'] ?? variable('WORKSPACES');
	const port = Number(values['--port'] ?? variable('PORT') ?? (mode === 'serve-tasks' ? config.port + 1 : config.port));
	if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError('--port must be a number from 0 to 65535.');
	const provider = (variable('PROVIDER') ?? config.provider).toLowerCase();
	if (provider !== 'ollama' && provider !== 'anthropic') throw new UsageError(`${config.envPrefix}_PROVIDER must be ollama or anthropic.`);

	return {
		mode: mode ?? (words.length ? 'task' : 'chat'),
		task: words.join(' '),
		home,
		...(workspaces ? { workspaces: resolve(workspaces) } : {}),
		port,
		host: values['--host'] ?? variable('HOST') ?? '127.0.0.1',
		endpointsFile: resolve(variable('ENDPOINTS') ?? join(home, 'endpoints.json')),
		corsOrigins: [...new Set([...config.corsOrigins, ...list(variable('CORS_ORIGINS')), ...list(values['--cors'])])],
		tokenFile: resolve(values['--token-file'] ?? join(home, 'token')),
		...(variable('TOKEN') ? { token: variable('TOKEN') } : {}),
		provider,
		...(variable('MODEL') ? { model: variable('MODEL') } : {}),
		...(values['--resume'] ? { resume: values['--resume'] } : {}),
		...(values['--project'] ? { project: values['--project'] } : {}),
		setup,
	};
}

export const HELP = `${config.name}: ${config.description}

Usage:
  ${config.name}                       chat in the terminal (/help lists the chat commands)
  ${config.name} <task...>             run one task and print the answer
  ${config.name} --serve [--port N]    start the HTTP API for apps (this computer only, port ${config.port})
  ${config.name} --sessions            list sessions
  ${config.name} --projects            list projects
  ${config.name} --plans               list delegated plans and their state
  ${config.name} --serve-tasks         run tasks other machines send (port ${config.port + 1}, or --port)
  ${config.name} --setup               set up the model provider again
  ${config.name} --new-token           replace the API token apps use
  ${config.name} --help | --version

Options:
  --resume <id>          continue a session in the chat
  --project <id|name>    work in a project (chat and tasks)
  --home <folder>        data folder for sessions, projects and the token (default ~/.${config.name})
  --workspaces <folder>  give every project a folder under this root and work there (servers)
  --host <address>       where --serve-tasks listens (default 127.0.0.1; others need the API token)
  --cors <origins>       more web app origins for --serve, comma separated
  --token-file <file>    where the API token is kept (default <home>/token)
  --no-setup             skip the provider setup (for services)

Environment: ${config.envPrefix}_PROVIDER (ollama or anthropic), ${config.envPrefix}_MODEL, ${config.envPrefix}_PORT,
${config.envPrefix}_HOME, ${config.envPrefix}_WORKSPACES, ${config.envPrefix}_CORS_ORIGINS, ${config.envPrefix}_TOKEN,
${config.envPrefix}_HOST, ${config.envPrefix}_ENDPOINTS (default <home>/endpoints.json: several models to route and balance).
Claude needs ANTHROPIC_API_KEY.`;

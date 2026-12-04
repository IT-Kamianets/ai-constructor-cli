// Renames the agent after cloning the starter: npm run rename -- <name> ["description"]
// Changes the command, package name, environment prefix and the starter's own words in its files.
import { readFile, writeFile } from 'node:fs/promises';

const [name, description] = process.argv.slice(2);
if (!name || !/^[a-z][a-z0-9-]{1,40}$/.test(name)) {
	console.error('Usage: npm run rename -- <name> ["description"]\nThe name is lowercase letters, digits and dashes, such as open-unity.');
	process.exit(2);
}
const prefix = name.toUpperCase().replace(/-/g, '_');
const files = ['package.json', 'src/config.ts', 'prompts/system.md', 'README.md', 'AGENTS.md', 'test/agent.test.js', 'test/cli.test.js'];

for (const file of files) {
	const url = new URL(`../${file}`, import.meta.url);
	let text;
	try {
		text = await readFile(url, 'utf8');
	} catch {
		continue;
	}
	let next = text.replaceAll('my-agent', name).replaceAll('MY_AGENT', prefix);
	if (description && file === 'src/config.ts') {
		next = next.replace(/description: '[^']*'/, `description: ${JSON.stringify(description).replace(/^"|"$/g, "'")}`);
	}
	if (next !== text) {
		await writeFile(url, next);
		console.log(`updated ${file}`);
	}
}
console.log(`\nThe agent is now "${name}": run it as ${name}, environment variables start with ${prefix}_.`);
console.log('Next: write prompts/system.md, your rules and skills, and the tools in src/tools.ts. Then npm test.');

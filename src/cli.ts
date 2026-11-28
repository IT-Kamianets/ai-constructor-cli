#!/usr/bin/env node
import { config } from './agent.js';

// Once ai-core is released: an argument runs one task with agent.run(prompt),
// no argument starts the interactive chat with agent.chat().
const prompt = process.argv.slice(2).join(' ').trim();

console.log(`${config.name}: ${config.description}`);
console.log(
	prompt
		? 'One-shot tasks start working once ai-core is released.'
		: 'The chat starts working once ai-core and ai-ollama are released.',
);
console.log('See https://ai.itkamianets.com/docs/build-an-agent');

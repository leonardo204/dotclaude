#!/usr/bin/env node
// Counts the characters a plugin steers Claude with: agents, principles, and skills Claude may start by itself.
// Commands only the user can start cost nothing until they are used, so they do not count.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function steering(plugin) {
  const texts = [];
  const add = (path) => { if (existsSync(path)) texts.push(readFileSync(path, 'utf8')); };
  add(join(plugin, 'hooks', 'principles.md'));
  for (const kind of ['agents', 'skills']) {
    const dir = join(plugin, kind);
    if (existsSync(dir)) for (const name of readdirSync(dir)) add(kind === 'agents' ? join(dir, name) : join(dir, name, 'SKILL.md'));
  }
  return texts.filter((t) => !/^disable-model-invocation: true$/m.test(t)).reduce((sum, t) => sum + t.length, 0);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(steering(process.argv[2]));

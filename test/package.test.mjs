import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { steering } from '../bench/steering.mjs';

const ROOT = join(import.meta.dirname, '..');
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
const files = readdirSync(join(ROOT, 'plugins'), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !e.parentPath.includes('results')).map((e) => join(e.parentPath, e.name));

test('every marketplace entry points at a plugin of the same name', () => {
  for (const { name, source } of JSON.parse(read('.claude-plugin/marketplace.json')).plugins) {
    assert.equal(JSON.parse(read(source, '.claude-plugin/plugin.json')).name, name);
  }
});

test('the shipped version has a changelog entry', () => {
  const { version } = JSON.parse(read('plugins/dotclaude/.claude-plugin/plugin.json'));
  assert.equal(read('plugins/dotclaude/CHANGELOG.md').match(/^## (\S+)/m)[1], version);
});

test('no versioned model IDs are shipped', () => {
  for (const file of files) assert.doesNotMatch(readFileSync(file, 'utf8'), /claude-(opus|sonnet|haiku|fable)-\d/, file);
});

test('agents have a name and description, and use an alias if they set a model', () => {
  for (const file of files.filter((f) => /[\\/]agents[\\/][^\\/]+\.md$/.test(f))) {
    const front = readFileSync(file, 'utf8').split('---')[1];
    assert.match(front, /^name: \S+/m, file);
    assert.match(front, /^description: \S+/m, file);
    const model = front.match(/^model: (.+)$/m)?.[1];
    assert.ok(!model || ['sonnet', 'opus', 'haiku', 'fable', 'inherit'].includes(model), file);
  }
});

test('hooks run a shipped file through the plugin root, without a shell', () => {
  const { hooks } = JSON.parse(read('plugins/dotclaude/hooks/hooks.json'));
  for (const hook of Object.values(hooks).flat().flatMap((group) => group.hooks)) {
    assert.equal(hook.command, 'node');
    assert.ok(hook.args[0].startsWith('${CLAUDE_PLUGIN_ROOT}/'));
    assert.ok(existsSync(hook.args[0].replace('${CLAUDE_PLUGIN_ROOT}', join(ROOT, 'plugins/dotclaude'))));
  }
});

test('the text that steers Claude stays small', () => {
  assert.ok(steering(join(ROOT, 'plugins/dotclaude')) < 2500);
});

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { gate } from '../bench/gate.mjs';
import { steering } from '../bench/steering.mjs';

const result = (score, cost = 1, cases = { a: { score } }) => ({ score, cost, cases });

test('the gate lets a leaner or better harness through', () => {
  assert.deepEqual(gate(result(0.9), result(0.9), 500, 0), []);
  assert.deepEqual(gate(result(0.9), result(0.96, 1.5), 0, 500), []);
});

test('the gate holds changes that cost something and gain nothing', () => {
  assert.match(gate(result(0.9), result(0.91), 0, 500)[0], /grew/);
  assert.match(gate(result(0.9), result(0.9, 1.3), 0, 0)[0], /cost/);
  assert.match(gate(result(0.9), result(0.8), 0, 0)[0], /score fell/);
  assert.match(gate(result(0.9, 1, { a: { score: 1 } }), result(0.9, 1, { a: { score: 0.5 } }), 0, 0)[0], /^a fell/);
});

test('only text that Claude sees by itself counts as steering', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dotclaude-'));
  assert.equal(steering(dir), 0);
  mkdirSync(join(dir, 'skills/manual'), { recursive: true });
  writeFileSync(join(dir, 'skills/manual/SKILL.md'), '---\ndisable-model-invocation: true\n---\nlong text');
  assert.equal(steering(dir), 0);
  mkdirSync(join(dir, 'agents'));
  writeFileSync(join(dir, 'agents/x.md'), '12345');
  assert.equal(steering(dir), 5);
});

for (const folder of ['cases', 'holdout']) {
  const dir = join(import.meta.dirname, '../bench', folder);
  for (const file of existsSync(dir) ? readdirSync(dir) : []) {
    test(`${folder}/${file} does not pass when nothing was done`, async () => {
      const { prompt, files, grade } = await import(pathToFileURL(join(dir, file)));
      assert.ok(prompt);
      const checks = await grade({ reply: '', changed: [], committed: false, turns: 0, uses: [], read: (path) => files[path] ?? '', prints: () => false });
      assert.ok(Object.values(checks).filter(Boolean).length < Object.keys(checks).length);
    });
  }
}

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';

const SCRIPT = join(import.meta.dirname, '../plugins/dotclaude/scripts/learn.mjs');

// A stand-in for claude that records what it was asked and returns a fixed answer.
function setup(rules) {
  const config = mkdtempSync(join(tmpdir(), 'dotclaude-'));
  const data = join(config, 'data');
  const bin = join(config, 'bin');
  mkdirSync(bin);
  writeFileSync(join(config, 'answer.json'), JSON.stringify({ structured_output: { rules } }));
  writeFileSync(join(bin, 'claude'), `#!/bin/sh\ncat > "${config}/asked"\necho "$@" > "${config}/args"\necho x >> "${config}/calls"\ncat "${config}/answer.json"\n`);
  chmodSync(join(bin, 'claude'), 0o755);
  const note = (project, name, type, text) => {
    mkdirSync(join(config, 'projects', project, 'memory'), { recursive: true });
    writeFileSync(join(config, 'projects', project, 'memory', name), `---\nname: x\nmetadata:\n  type: ${type}\n---\n\n${text}\n`);
  };
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args, '--data', data], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: config, PATH: `${bin}${delimiter}${process.env.PATH}` } });
  const read = (path) => { try { return readFileSync(join(config, path), 'utf8'); } catch { return ''; } };
  return { note, run, read, state: () => JSON.parse(read('data/learned.json')) };
}

test('learns from corrections only, and asks again only when they change', { skip: process.platform === 'win32' }, () => {
  const t = setup([{ rule: 'Push over SSH.', from: [1, 2] }, { rule: 'Made up.', from: [9] }, { rule: 'x'.repeat(300), from: [1] }]);
  t.run('run');
  assert.equal(t.read('calls'), '');
  t.note('p1', 'ssh.md', 'feedback', 'NOTE-ONE');
  t.note('p2', 'ssh.md', 'feedback', 'NOTE-TWO');
  t.note('p2', 'plan.md', 'project', 'NOT-A-CORRECTION');
  t.run('run');
  assert.match(t.read('asked'), /NOTE-ONE[\s\S]*NOTE-TWO/);
  assert.doesNotMatch(t.read('asked'), /NOT-A-CORRECTION/);
  assert.match(t.read('args'), /--safe-mode.*--tools/);
  assert.deepEqual(t.state().rules, [{ rule: 'Push over SSH.', from: ['p1/ssh.md', 'p2/ssh.md'] }]);
  assert.deepEqual(t.state().fresh, ['Push over SSH.']);
  t.run('run');
  assert.equal(t.read('calls'), 'x\n');
});

test('a dropped rule stays away', { skip: process.platform === 'win32' }, () => {
  const t = setup([{ rule: 'Push over SSH.', from: [1] }]);
  t.note('p1', 'ssh.md', 'feedback', 'one');
  t.run('run');
  assert.equal(t.run('drop', '7').status, 1);
  assert.equal(t.run('drop', '1').status, 0);
  t.run('run', '--force');
  assert.deepEqual(t.state().rules, []);
  assert.match(t.read('asked'), /Rejected rules\s+- Push over SSH/);
});

test('a failed run keeps the rules already learned', { skip: process.platform === 'win32' }, () => {
  const t = setup('not a list');
  t.note('p1', 'ssh.md', 'feedback', 'one');
  assert.notEqual(t.run('run').status, 0);
  assert.deepEqual(t.state().rules, []);
});

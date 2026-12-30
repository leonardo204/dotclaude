import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const HOOK = join(import.meta.dirname, '../plugins/dotclaude/hooks/session.mjs');
const VERSION = JSON.parse(readFileSync(join(import.meta.dirname, '../plugins/dotclaude/.claude-plugin/plugin.json'), 'utf8')).version;

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'dotclaude-'));
  const dirs = { project: join(base, 'project'), config: join(base, 'config'), data: join(base, 'data') };
  for (const dir of Object.values(dirs)) mkdirSync(dir);
  const run = (event, input, { env = {}, cwd = dirs.project } = {}) => {
    const r = spawnSync(process.execPath, [HOOK, event], {
      cwd, encoding: 'utf8', input: typeof input === 'string' ? input : JSON.stringify(input),
      env: { ...process.env, CLAUDE_PROJECT_DIR: dirs.project, CLAUDE_CONFIG_DIR: dirs.config, CLAUDE_PLUGIN_DATA: dirs.data, CLAUDE_CODE_ENTRYPOINT: 'cli', ...env },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stderr, '');
    return r.stdout;
  };
  const start = (input = {}, options) => {
    const out = run('start', { session_id: 'new', source: 'startup', ...input }, options);
    const json = out ? JSON.parse(out) : {};
    return { context: json.hookSpecificOutput?.additionalContext ?? '', message: json.systemMessage ?? '' };
  };
  return { ...dirs, run, start };
}

const learned = (data, extra = {}) => writeFileSync(join(data, 'learned.json'), JSON.stringify({ rules: [{ rule: 'Use tabs.', from: ['a/b.md'] }], ...extra }));

test('Claude is told nothing until there is something to tell', () => {
  assert.equal(setup().start().context, '');
});

test('learned rules arrive on startup, clear and compact, but not again on resume', () => {
  const { data, run, start } = setup();
  learned(data);
  for (const source of ['startup', 'clear', 'compact']) assert.match(start({ source }).context, /- Use tabs\./);
  for (const source of ['resume', 'fork']) assert.equal(run('start', { source }), '');
});

test('newly learned rules are announced once', () => {
  const t = setup();
  learned(t.data, { fresh: ['Use tabs.'] });
  assert.match(t.start().message, /learned[\s\S]*Use tabs/);
  assert.equal(t.start().message, '');
  assert.match(t.start().context, /Use tabs/);
});

test('the next session sees where the last one stopped, from any subfolder', () => {
  const t = setup();
  const sub = join(t.project, 'shell');
  mkdirSync(sub);
  spawnSync('git', ['init', '-q', '-b', 'feature'], { cwd: t.project });
  writeFileSync(join(t.project, 'half-done.ts'), '');
  t.run('stop', { session_id: 'old', last_assistant_message: 'Parser is done. Tests remain.' }, { cwd: sub });
  const { context } = t.start();
  assert.match(context, /Parser is done/);
  assert.match(context, /Branch: feature/);
  assert.match(context, /half-done\.ts/);
});

test('no handoff after /clear, to the same session, from scripted runs, or when old', () => {
  const t = setup();
  t.run('stop', { session_id: 'old', last_assistant_message: 'SCRIPTED' }, { env: { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' } });
  assert.doesNotMatch(t.start().context, /SCRIPTED/);
  t.run('stop', { session_id: 'old', last_assistant_message: 'EARLIER' });
  assert.doesNotMatch(t.start({ source: 'clear' }).context, /EARLIER/);
  assert.doesNotMatch(t.start({ session_id: 'old' }).context, /EARLIER/);
  assert.match(t.start().context, /EARLIER/);
  const file = join(t.data, 'handoff', readdirSync(join(t.data, 'handoff'))[0]);
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), at: '2020-01-01T00:00:00Z' }));
  assert.doesNotMatch(t.start().context, /EARLIER/);
});

test('an update is announced once, with what changed', () => {
  const t = setup();
  assert.equal(t.start().message, '');
  writeFileSync(join(t.data, 'state.json'), JSON.stringify({ version: '1.9.0' }));
  const { message } = t.start();
  assert.ok(message.includes(`1.9.0 → ${VERSION}`));
  assert.match(message, /\n- /);
  assert.equal(t.start().message, '');
});

test('says so when auto-update is off, at most once a week', () => {
  const t = setup();
  mkdirSync(join(t.config, 'plugins'));
  writeFileSync(join(t.config, 'plugins', 'known_marketplaces.json'), JSON.stringify({ dotclaude: {} }));
  assert.match(t.start().message, /auto-update is off/);
  assert.equal(t.start().message, '');
  const on = setup();
  mkdirSync(join(on.config, 'plugins'));
  writeFileSync(join(on.config, 'plugins', 'known_marketplaces.json'), JSON.stringify({ dotclaude: {} }));
  writeFileSync(join(on.config, 'settings.json'), JSON.stringify({ extraKnownMarketplaces: { dotclaude: { autoUpdate: true } } }));
  assert.equal(on.start().message, '');
});

test('bad input, broken state and an unusable data folder never break a session', () => {
  const t = setup();
  for (const event of ['start', 'compact', 'stop', 'unknown']) for (const input of ['', 'not json', 'null', '[]']) t.run(event, input);
  writeFileSync(join(t.data, 'state.json'), '{broken');
  t.start();
  const file = join(t.data, 'a-file');
  writeFileSync(file, '');
  t.run('stop', { last_assistant_message: 'x' }, { env: { CLAUDE_PLUGIN_DATA: file } });
  t.start({}, { env: { CLAUDE_PLUGIN_DATA: file } });
});

test('an update refreshes the HUD copy, but only if the HUD is on', () => {
  const t = setup();
  t.start();
  assert.ok(!readdirSync(t.data).includes('hud.mjs'));
  writeFileSync(join(t.data, 'hud.mjs'), 'old');
  t.start({ source: 'resume' });
  assert.equal(readFileSync(join(t.data, 'hud.mjs'), 'utf8'), readFileSync(join(import.meta.dirname, '../plugins/dotclaude/hooks/hud.mjs'), 'utf8'));
});

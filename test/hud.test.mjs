import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const PLUGIN = join(import.meta.dirname, '../plugins/dotclaude');
const plain = (text) => text.replace(/\x1b\[\d+m/g, '').trim();
const inHours = (h) => Math.floor(Date.now() / 1000) + h * 3600 + 30;

function hud() {
  const data = mkdtempSync(join(tmpdir(), 'dotclaude-'));
  copyFileSync(join(PLUGIN, 'hooks/hud.mjs'), join(data, 'hud.mjs'));
  writeFileSync(join(data, 'state.json'), '{"version":"2.3.4"}');
  const show = (input, env = {}) => {
    const r = spawnSync(process.execPath, [join(data, 'hud.mjs')], {
      cwd: data, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: data, USERPROFILE: data, ...env }, input: typeof input === 'string' ? input : JSON.stringify({ cwd: data, ...input }),
    });
    assert.equal(r.status, 0);
    assert.equal(r.stderr, '');
    return plain(r.stdout);
  };
  return { data, show };
}

test('shows versions, limits, model and context', () => {
  const line = hud().show({
    version: '9.9.9', model: { display_name: 'Opus' }, effort: { level: 'high' }, context_window: { used_percentage: 41.6 },
    rate_limits: { five_hour: { used_percentage: 38, resets_at: inHours(3) }, seven_day: { used_percentage: 12, resets_at: inHours(53) } },
  });
  assert.match(line, /^\[CC#9\.9\.9 · dotclaude 2\.3\.4\]/);
  assert.match(line, /5h:38%\(3h\) wk:12%\(2d5h\) \| Opus high \| ctx:42%$/);
});

test('shows the login: subscription account, or the key or cloud in use instead', () => {
  const { data, show } = hud();
  writeFileSync(join(data, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'me@example.com', planDisplayName: 'Max', accountUuid: 'SECRET-ID' } }));
  assert.match(show({}), /\| me@example\.com Max \|/);
  assert.doesNotMatch(show({}), /SECRET-ID/);
  assert.match(show({}, { ANTHROPIC_API_KEY: 'sk-x' }), /\| API key \|/);
  assert.match(show({ rate_limits: {} }, { ANTHROPIC_API_KEY: 'sk-x' }), /me@example\.com/);
  assert.match(show({}, { CLAUDE_CODE_USE_BEDROCK: '1' }), /\| Bedrock \|/);
  const other = join(data, 'other');
  mkdirSync(other);
  writeFileSync(join(other, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'work@example.com' } }));
  assert.match(show({}, { CLAUDE_CONFIG_DIR: other }), /\| work@example\.com \|/);
});

test('adds up cost across sessions and survives a counter restart', () => {
  const { show } = hud();
  const at = (session_id, total_cost_usd) => show({ session_id, cost: { total_cost_usd } });
  assert.match(at('a', 1), /\$1\.00 \(today \$1\.00\)/);
  assert.match(at('a', 1.5), /\$1\.50/);
  assert.match(at('a', 1.5), /\$1\.50/);
  assert.match(at('b', 2), /\$3\.50/);
  assert.match(at('a', 0.25), /\$3\.75/);
});

test('counts running agents only', () => {
  const { data, show } = hud();
  const dir = join(data, 'session', 'subagents');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'agent-1.jsonl'), '{"message":{"stop_reason":"tool_use"}}\n');
  writeFileSync(join(dir, 'agent-2.jsonl'), '{"message":{"stop_reason":"end_turn"}}\n');
  assert.match(show({ transcript_path: join(data, 'session.jsonl') }), /agents:1$/);
});

test('expired limits are hidden, and odd input prints no error', () => {
  const { show } = hud();
  assert.match(show({ rate_limits: { five_hour: { used_percentage: 99, resets_at: 1 } } }), /5h:--% wk:--%/);
  for (const input of ['', 'x', 'null', '{}']) show(input);
});

test('setup turns the HUD on and off without touching other settings', () => {
  const config = mkdtempSync(join(tmpdir(), 'dotclaude-'));
  const file = join(config, 'settings.json');
  const run = (...args) => spawnSync(process.execPath, [join(PLUGIN, 'scripts/setup.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: config } });
  const read = () => JSON.parse(readFileSync(file, 'utf8'));

  writeFileSync(file, JSON.stringify({ model: 'opus', statusLine: { type: 'command', command: 'node ~/.claude/dist/hud/statusline.js' } }));
  run('hud', 'on');
  assert.match(read().statusLine.command, /plugins\/data\/dotclaude-dotclaude\/hud\.mjs"$/);
  assert.ok(existsSync(join(config, 'plugins/data/dotclaude-dotclaude/hud.mjs')));
  run('hud', 'off');
  assert.deepEqual(read(), { model: 'opus' });

  const other = { statusLine: { type: 'command', command: 'mine.sh' } };
  writeFileSync(file, JSON.stringify(other));
  run('hud', 'on');
  run('hud', 'off');
  assert.deepEqual(read(), other);
  run('hud', 'on', '--force');
  assert.match(read().statusLine.command, /hud\.mjs/);

  writeFileSync(file, '{broken');
  assert.notEqual(run('hud', 'on').status, 0);
  assert.equal(readFileSync(file, 'utf8'), '{broken');
});

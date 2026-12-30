import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const temp = () => mkdtempSync(join(tmpdir(), 'dotclaude-'));
const node = (script, ...args) => spawnSync(process.execPath, [join(ROOT, script), ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '' } });
const put = (file, text = '') => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };

function watch(changelog, from) {
  const dir = temp();
  put(join(dir, 'c.md'), changelog);
  const r = node('scripts/watch.mjs', '--changelog', join(dir, 'c.md'), '--from', from, '--out', join(dir, 'r.json'));
  return { ...r, report: r.status === 0 ? JSON.parse(readFileSync(join(dir, 'r.json'), 'utf8')) : null };
}

test('watch reports new models and harness changes, newer versions only', () => {
  const { report } = watch(`# Changelog

## 3.0.10

- Added Claude Opus 9 (\`claude-opus-9-1\`)
- Removed the \`Stop\` hook field \`last_assistant_message\`
- Fixed a hook typo
- [VSCode] Fixed skills that no longer loaded
- Added a new color theme

## 3.0.9

- Changed plugin loading order
`, '3.0.9');
  assert.equal(report.to, '3.0.10');
  assert.deepEqual(report.newModels, ['claude-opus-9-1']);
  assert.deepEqual(report.changes.map((c) => [c.version, c.breaking]), [['3.0.10', true]]);
});

test('watch is quiet when nothing is new and loud when the format changes', () => {
  assert.equal(watch('## 1.0.0\n\n- Added a hook\n', '1.0.0').report.relevant, false);
  assert.notEqual(watch('<html>', '1.0.0').status, 0);
});

const LEGACY = 'plugins/dotclaude/scripts/legacy.mjs';
function v1Project() {
  const root = temp();
  const project = join(root, 'a', 'b');
  const base = join(project, '.claude');
  put(join(base, 'dist/hooks/bridge.js'));
  put(join(base, 'agents/ralph.md'));
  put(join(base, 'agents/mine.md'), 'mine');
  put(join(base, 'commands/dotclaude-help.md'));
  put(join(base, 'settings.json'), JSON.stringify({
    permissions: { allow: ['Bash(ls)'] },
    statusLine: { command: 'node ~/.claude/dist/hud/statusline.js' },
    hooks: {
      Stop: [{ hooks: [{ type: 'command', command: 'HOOK_EVENT=stop node ".claude/dist/hooks/bridge.js"' }, { type: 'command', command: 'say done' }] }],
      SessionStart: [{ hooks: [{ type: 'command', command: 'node ~/.claude/dist/hud/fetcher.js' }] }],
    },
  }));
  return { root, project, base };
}

test('legacy scan finds v1 projects, and clean without --apply changes nothing', () => {
  const { root, project, base } = v1Project();
  assert.equal(node(LEGACY, 'scan', root).stdout.trim(), project);
  const before = readFileSync(join(base, 'settings.json'), 'utf8');
  assert.match(node(LEGACY, 'clean', project).stdout, /plan only/);
  assert.equal(readFileSync(join(base, 'settings.json'), 'utf8'), before);
  assert.ok(existsSync(join(base, 'agents/ralph.md')));
});

test('legacy clean moves only v1 files and keeps the rest', () => {
  const { root, project, base } = v1Project();
  assert.equal(node(LEGACY, 'clean', project, '--apply').status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(base, 'settings.json'), 'utf8')), {
    permissions: { allow: ['Bash(ls)'] },
    hooks: { Stop: [{ hooks: [{ type: 'command', command: 'say done' }] }] },
  });
  assert.ok(existsSync(join(base, 'agents/mine.md')));
  assert.ok(!existsSync(join(base, 'agents/ralph.md')));
  assert.ok(existsSync(join(base, '.dotclaude-v1-backup/agents/ralph.md')));
  assert.equal(readFileSync(join(base, '.dotclaude-v1-backup/.gitignore'), 'utf8'), '*\n');
  assert.match(readFileSync(join(base, '.dotclaude-v1-backup/settings.json'), 'utf8'), /bridge\.js/);
  assert.ok(!existsSync(join(base, 'dist')) && !existsSync(join(base, 'commands')));
  assert.equal(node(LEGACY, 'scan', root).stdout, '');
});

test('legacy clean touches nothing when a settings file is broken', () => {
  const { project, base } = v1Project();
  put(join(base, 'settings.local.json'), '{broken');
  assert.equal(node(LEGACY, 'clean', project, '--apply').status, 1);
  assert.ok(existsSync(join(base, 'agents/ralph.md')));
  assert.ok(!existsSync(join(base, '.dotclaude-v1-backup')));
});

test('legacy cleans the home folder without touching the user\'s own agents, and reports v1 text in CLAUDE.md', () => {
  const home = temp();
  const base = join(home, '.claude');
  put(join(base, '.dotclaude-installed'));
  put(join(base, 'dist/hooks/bridge.js'));
  put(join(base, 'messenger.json'), '{}');
  put(join(base, 'agents/reviewer.md'), 'mine');
  put(join(base, 'commands/dotclaude-init.md'));
  put(join(base, 'commands/mine.md'));
  put(join(base, 'commands/dotclaude-release.md'), 'mine too');
  put(join(base, 'CLAUDE.md'), 'Reply in Korean.\n- Start: `live-set current_task`\n- [Hooks](Ref-docs/claude/hooks.md)\n');
  put(join(base, 'settings.json'), JSON.stringify({ model: 'opus', hooks: { Stop: [{ hooks: [{ command: 'node "$HOME/.claude/dist/hooks/bridge.js"' }] }] } }));
  const run = (...args) => spawnSync(process.execPath, [join(ROOT, LEGACY), ...args], { encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
  assert.match(run('clean', home).stdout, /review .*CLAUDE\.md: v1 instructions on lines 2, 3 /);
  assert.equal(run('clean', home, '--apply').status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(base, 'settings.json'), 'utf8')), { model: 'opus' });
  for (const kept of ['agents/reviewer.md', 'commands/mine.md', 'commands/dotclaude-release.md', 'CLAUDE.md']) assert.ok(existsSync(join(base, kept)), kept);
  for (const moved of ['dist/hooks', 'messenger.json', 'commands/dotclaude-init.md', '.dotclaude-installed']) {
    assert.ok(!existsSync(join(base, moved)) && existsSync(join(base, '.dotclaude-v1-backup', moved)), moved);
  }
  assert.match(run('clean', home).stdout, /no dotclaude v1 files/);
});

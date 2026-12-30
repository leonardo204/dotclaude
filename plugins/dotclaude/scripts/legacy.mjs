#!/usr/bin/env node
// Finds and removes dotclaude v1 files from projects.
//   legacy.mjs scan <dir>...            list projects that still have v1
//   legacy.mjs clean <project> [--apply]  show the plan, or move the files to a backup
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const V1_FILES = [
  'dist/hooks', 'dist/hud', 'dist/messenger', 'dist/shared',
  'db/context.db', 'db/context.db-wal', 'db/context.db-shm', 'db/helper.sh', 'db/init.sql',
  'scripts/messenger.sh', 'workflows/dotclaude-implement.js', 'skills/spec-guard',
  ...['architect', 'debugger', 'planner', 'ralph', 'reviewer', 'test-engineer', 'verifier'].map((n) => `agents/${n}.md`),
  '.ctx_state', '.ralph_state', '.hud_cache', '.hook_feedback', '.project_root', '.cost_state', '.dotclaude-version',
];
const V1_COMMAND = /dist\/(hooks\/bridge|hud\/(fetcher|statusline)|messenger\/cli)\.js|scripts\/messenger\.sh|scripts\/context-monitor\.mjs/;
const SKIP = new Set(['node_modules', '.git', 'Library', '.venv', 'venv', 'dist', 'build', 'target']);

const isV1 = (project) => existsSync(join(project, '.claude', 'dist', 'hooks', 'bridge.js'));

function* scan(dir, depth = 6) {
  if (isV1(dir)) yield dir;
  if (depth === 0) return;
  let entries = [];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.isDirectory() && !SKIP.has(e.name) && !e.name.startsWith('.')) yield* scan(join(dir, e.name), depth - 1);
  }
}

function withoutV1Hooks(settings) {
  const next = structuredClone(settings);
  let removed = 0;
  for (const [event, groups] of Object.entries(next.hooks ?? {})) {
    if (!Array.isArray(groups)) continue;
    const kept = groups.flatMap((group) => {
      if (!Array.isArray(group.hooks)) return [group];
      const hooks = group.hooks.filter((h) => !V1_COMMAND.test([h.command, ...(h.args ?? [])].join(' ')));
      removed += group.hooks.length - hooks.length;
      return hooks.length ? [{ ...group, hooks }] : [];
    });
    if (kept.length) next.hooks[event] = kept; else delete next.hooks[event];
  }
  if (next.hooks && !Object.keys(next.hooks).length) delete next.hooks;
  if (V1_COMMAND.test(next.statusLine?.command ?? '')) { delete next.statusLine; removed += 1; }
  return { next, removed };
}

function clean(project, apply) {
  const base = join(project, '.claude');
  if (!isV1(project)) { console.log(`${project}: no dotclaude v1 files`); return; }

  const commands = existsSync(join(base, 'commands'))
    ? readdirSync(join(base, 'commands')).filter((n) => /^dotclaude-.*\.md$/.test(n)).map((n) => `commands/${n}`) : [];
  const files = [...V1_FILES, ...commands].filter((f) => existsSync(join(base, f)));
  // Parse every settings file before touching anything, so that a broken one stops the run early.
  const settings = ['settings.json', 'settings.local.json'].filter((n) => existsSync(join(base, n))).map((name) => {
    try { return { name, ...withoutV1Hooks(JSON.parse(readFileSync(join(base, name), 'utf8'))) }; }
    catch (error) { throw new Error(`${join(base, name)}: ${error.message}`); }
  }).filter((s) => s.removed);

  const backup = join(base, '.dotclaude-v1-backup');
  if (apply && existsSync(backup)) throw new Error(`${backup} already exists. Move it away first.`);
  console.log(`${project}${apply ? '' : ' (plan only, nothing changed)'}`);

  // Hooks go first: files without hooks are harmless, hooks without files fail every turn.
  for (const s of settings) {
    console.log(`  ${s.name}: remove ${s.removed} v1 hook/status line entries`);
    if (!apply) continue;
    mkdirSync(backup, { recursive: true });
    cpSync(join(base, s.name), join(backup, s.name));
    writeFileSync(join(base, s.name), `${JSON.stringify(s.next, null, 2)}\n`);
  }
  for (const f of files) {
    console.log(`  move ${f}${lstatSync(join(base, f)).isDirectory() ? '/' : ''}`);
    if (!apply) continue;
    mkdirSync(dirname(join(backup, f)), { recursive: true });
    renameSync(join(base, f), join(backup, f));
  }
  if (apply) console.log(`  backup: ${backup}`);
}

const [mode, ...rest] = process.argv.slice(2);
const targets = rest.filter((a) => !a.startsWith('--')).map((a) => resolve(a));
try {
  if (mode === 'scan' && targets.length) for (const t of targets) for (const p of scan(t)) console.log(p);
  else if (mode === 'clean' && targets.length === 1) clean(targets[0], rest.includes('--apply'));
  else { console.error('usage: legacy.mjs scan <dir>... | clean <project> [--apply]'); process.exitCode = 2; }
} catch (error) { console.error(String(error.message)); process.exitCode = 1; }

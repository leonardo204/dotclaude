#!/usr/bin/env node
// Finds and removes dotclaude v1 files from projects, and from ~/.claude when given the home folder.
//   legacy.mjs scan <dir>...            list projects that still have v1
//   legacy.mjs clean <project> [--apply]  show the plan, or move the files to a backup
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const V1_FILES = [
  'dist/hooks', 'dist/hud', 'dist/messenger', 'dist/shared',
  'db/context.db', 'db/context.db-wal', 'db/context.db-shm', 'db/helper.sh', 'db/init.sql',
  'scripts/messenger.sh', 'scripts/context-monitor.mjs', 'workflows/dotclaude-implement.js', 'skills/spec-guard',
  ...['architect', 'debugger', 'planner', 'ralph', 'reviewer', 'test-engineer', 'verifier'].map((n) => `agents/${n}.md`),
  '.ctx_state', '.ralph_state', '.hud_cache', '.hook_feedback', '.project_root', '.cost_state', '.dotclaude-version', '.dotclaude-manifest.json',
];
// By name: people also gave commands of their own the dotclaude- prefix.
const V1_COMMANDS = ['commit', 'discover', 'help', 'implement', 'init', 'messenger', 'migration', 'reportdb', 'statusline', 'tellme', 'update'].map((n) => `commands/dotclaude-${n}.md`);
// v1 put no agents, skills, or workflows in ~/.claude, so any found there belong to the user.
const V1_GLOBAL_FILES = [
  'dist/hooks', 'dist/hud', 'dist/messenger', 'dist/shared', 'bin/apply-manifest.mjs', 'scripts/messenger.sh', 'scripts/context-monitor.mjs',
  'MEMORY-example.md', 'messenger.json', 'messenger.log', '.messenger_last_notify', '.hud_disabled', '.hud_cache', '.agent_cache',
  '.hud_cost_cache.json', '.hud_cost_parse', '.hud_cost.lock', '.ctx_state', '.dotclaude-version', '.dotclaude-installed', '.dotclaude-manifest.json',
];
// Instructions v1 wrote into CLAUDE.md. They are mixed with the user's own, so they are reported, never removed here.
const V1_TEXT = /dotclaude-(commit|discover|help|implement|init|messenger|migration|reportdb|statusline|tellme|update)|live-set|decision-add|<remember|context\.db|helper\.sh|(ref-docs|claude)\/(agent-delegation|context-db|context-monitor|conventions|hooks|sdd|setup)\.md|\/spec-guard|planner → architect/i;
const V1_COMMAND = /dist\/(hooks\/bridge|hud\/(fetcher|statusline)|messenger\/cli)\.js|scripts\/messenger\.sh|scripts\/context-monitor\.mjs/;
const SKIP = new Set(['node_modules', '.git', 'Library', '.venv', 'venv', 'dist', 'build', 'target']);

const isHome = (dir) => dir === resolve(homedir());
const isV1 = (project) => existsSync(join(project, '.claude', 'dist', 'hooks', 'bridge.js')) || (isHome(project) && existsSync(join(project, '.claude', '.dotclaude-installed')));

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

  const files = [...(isHome(project) ? V1_GLOBAL_FILES : V1_FILES), ...V1_COMMANDS].filter((f) => existsSync(join(base, f)));
  // Parse every settings file before touching anything, so that a broken one stops the run early.
  const settings = ['settings.json', 'settings.local.json'].filter((n) => existsSync(join(base, n))).map((name) => {
    try { return { name, ...withoutV1Hooks(JSON.parse(readFileSync(join(base, name), 'utf8'))) }; }
    catch (error) { throw new Error(`${join(base, name)}: ${error.message}`); }
  }).filter((s) => s.removed);

  const backup = join(base, '.dotclaude-v1-backup');
  if (apply && existsSync(backup)) throw new Error(`${backup} already exists. Move it away first.`);
  console.log(`${project}${apply ? '' : ' (plan only, nothing changed)'}`);

  if (apply) {
    // The backup holds the v1 database, which has session history and was usually git-ignored at its old path.
    mkdirSync(backup, { recursive: true });
    writeFileSync(join(backup, '.gitignore'), '*\n');
  }
  // Hooks go first: files without hooks are harmless, hooks without files fail every turn.
  for (const s of settings) {
    console.log(`  ${s.name}: remove ${s.removed} v1 hook/status line entries`);
    if (!apply) continue;
    cpSync(join(base, s.name), join(backup, s.name));
    writeFileSync(join(base, s.name), `${JSON.stringify(s.next, null, 2)}\n`);
  }
  for (const f of files) {
    console.log(`  move ${f}${lstatSync(join(base, f)).isDirectory() ? '/' : ''}`);
    if (!apply) continue;
    mkdirSync(dirname(join(backup, f)), { recursive: true });
    renameSync(join(base, f), join(backup, f));
  }
  // Folders that are empty now. rmdir refuses any that still hold the user's files.
  if (apply) for (const dir of new Set(files.map((f) => dirname(f)).concat('dist'))) {
    if (dir !== '.') try { rmdirSync(join(base, dir)); } catch { /* in use or absent */ }
  }
  for (const path of isHome(project) ? [join(base, 'CLAUDE.md')] : [join(project, 'CLAUDE.md'), join(base, 'CLAUDE.md')]) {
    const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n').flatMap((line, i) => (V1_TEXT.test(line) ? [i + 1] : [])) : [];
    if (lines.length) console.log(`  review ${path}: v1 instructions on lines ${lines.join(', ')} (not changed)`);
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

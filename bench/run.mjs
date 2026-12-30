#!/usr/bin/env node
// Measures whether the harness earns its place: the same tasks, with and without it, graded on the result.
//   bench/run.mjs --variants bare,full,-agents [--model opus] [--runs 2] [--jobs 6] [--cases a,b] [--out file.json]
// Variants: bare (no plugin), full (the plugin as it is), -<part> (without that part), +<part> (only that part), or a path to a plugin.
// "parts" stands for -<part> for every part, to see which ones the harness could do without.
// Parts: principles, agents, skills, agents/<name>, skills/<name>.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const PLUGIN = join(ROOT, 'plugins', 'dotclaude');
const { values: opt } = parseArgs({ options: {
  variants: { type: 'string', default: 'bare,full' }, model: { type: 'string', default: 'opus' }, runs: { type: 'string', default: '2' },
  jobs: { type: 'string', default: '6' }, cases: { type: 'string' }, dir: { type: 'string', default: 'cases,holdout' }, out: { type: 'string' },
} });

const work = mkdtempSync(join(tmpdir(), 'dotclaude-bench-'));
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=bench', '-c', 'user.email=bench@example.com', ...args], { cwd, encoding: 'utf8' });

function parts() {
  const list = existsSync(join(PLUGIN, 'hooks/principles.md')) ? ['principles'] : [];
  for (const kind of ['agents', 'skills']) {
    const dir = join(PLUGIN, kind);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      // Commands only the user can start do not change how Claude works.
      const text = readFileSync(kind === 'agents' ? join(dir, name) : join(dir, name, 'SKILL.md'), 'utf8');
      if (!/^disable-model-invocation: true$/m.test(text)) list.push(`${kind}/${name.replace(/\.md$/, '')}`);
    }
  }
  return list;
}

function pluginFor(variant) {
  if (variant === 'bare') return null;
  if (variant === 'full') return PLUGIN;
  if (!/^[+-]/.test(variant)) return resolve(variant);
  const dir = join(work, 'variants', variant);
  cpSync(PLUGIN, dir, { recursive: true });
  const named = (part) => part === variant.slice(1) || part.startsWith(`${variant.slice(1)}/`);
  if (!parts().some(named)) throw new Error(`no such part: ${variant}`);
  for (const part of parts().filter((p) => named(p) === (variant[0] === '-'))) {
    if (part === 'principles') writeFileSync(join(dir, 'hooks/principles.md'), '');
    else rmSync(join(dir, part.startsWith('agents/') ? `${part}.md` : part), { recursive: true });
  }
  return dir;
}

function claude(cwd, prompt, plugin) {
  const args = ['-p', '--model', opt.model, '--output-format', 'stream-json', '--verbose', '--max-turns', '80',
    '--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence', '--permission-mode', 'dontAsk',
    '--allowedTools', 'Read,Glob,Grep,Edit,Write,Agent,Skill,Bash',
    // A CI runner is thrown away afterwards; a personal computer needs the sandbox.
    ...(process.env.CI ? [] : ['--settings', '{"sandbox":{"enabled":true,"autoAllowBashIfSandboxed":true}}']), ...(plugin ? ['--plugin-dir', plugin] : [])];
  return new Promise((done) => {
    const child = spawn('claude', args, { cwd, env: { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' }, stdio: ['pipe', 'pipe', 'ignore'] });
    const timer = setTimeout(() => child.kill(), 600_000);
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.on('close', () => {
      clearTimeout(timer);
      const events = out.split('\n').flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } });
      const calls = events.flatMap((e) => (e.type === 'assistant' ? e.message.content : [])).filter((c) => c.type === 'tool_use');
      const result = events.findLast((e) => e.type === 'result') ?? {};
      done({ reply: result.result ?? '', cost: result.total_cost_usd ?? 0, turns: result.num_turns ?? 0, failed: result.subtype !== 'success' || result.is_error,
        uses: calls.filter((c) => ['Agent', 'Skill'].includes(c.name)).map((c) => c.input.subagent_type ?? c.input.skill ?? c.name) });
    });
    child.stdin.end(prompt);
  });
}

async function attempt(variant, plugin, { name, spec }, run) {
  const cwd = join(work, 'runs', `${variant.replaceAll(/[^\w-]/g, '_')}-${name}-${run}`, 'project');
  for (const [path, text] of Object.entries(spec.files)) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), text);
  }
  mkdirSync(cwd, { recursive: true });
  git(cwd, 'init', '-q'); git(cwd, 'add', '-A'); git(cwd, 'commit', '-qm', 'start', '--allow-empty');
  const base = git(cwd, 'rev-parse', 'HEAD').trim();
  const started = Date.now();
  const result = await claude(cwd, spec.prompt, plugin);
  const seconds = Math.round((Date.now() - started) / 1000);
  const committed = git(cwd, 'rev-parse', 'HEAD').trim() !== base;
  git(cwd, 'add', '-A');
  const read = (path) => { try { return readFileSync(join(cwd, path), 'utf8'); } catch { return ''; } };
  const checks = result.failed ? { 'finished without an error': false } : await spec.grade({
    ...result, committed, read,
    changed: git(cwd, 'diff', '--cached', '--name-only', base).split('\n').filter(Boolean),
    // Runs code against the finished project and compares what it prints.
    prints: (code, expected) => {
      try { return execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd, encoding: 'utf8', timeout: 20_000, stdio: 'pipe' }).trim() === expected; } catch { return false; }
    },
  });
  const passed = Object.values(checks).filter(Boolean).length;
  const missed = Object.keys(checks).filter((key) => !checks[key]);
  console.error(`${variant} ${name} #${run}: ${passed}/${Object.keys(checks).length} $${result.cost.toFixed(2)} ${seconds}s${result.uses.length ? ` [${result.uses}]` : ''}${missed.length ? ` missed: ${missed.join('; ')}` : ''}`);
  return { variant, case: name, score: passed / Object.keys(checks).length, missed, cost: result.cost, seconds, turns: result.turns, uses: result.uses, reply: result.reply };
}

const cases = [];
for (const dir of opt.dir.split(',').map((d) => join(ROOT, 'bench', d)).filter(existsSync)) {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.mjs'))) {
    const name = file.slice(0, -4);
    if (!opt.cases || opt.cases.split(',').includes(name)) cases.push({ name, spec: await import(pathToFileURL(join(dir, file))) });
  }
}
const queue = [];
const variants = opt.variants.split(',').flatMap((v) => (v === 'parts' ? parts().map((part) => `-${part}`) : [v]));
for (const variant of variants) {
  const plugin = pluginFor(variant);
  for (const item of cases) for (let run = 1; run <= Number(opt.runs); run++) queue.push(() => attempt(variant, plugin, item, run));
}
const results = [];
await Promise.all(Array.from({ length: Number(opt.jobs) }, async () => { while (queue.length) results.push(await queue.shift()()); }));
rmSync(work, { recursive: true, force: true });

const mean = (list, key) => list.reduce((sum, r) => sum + r[key], 0) / list.length;
const table = (list) => ({ score: +mean(list, 'score').toFixed(3), cost: +mean(list, 'cost').toFixed(3), seconds: Math.round(mean(list, 'seconds')) });
const summary = Object.fromEntries(variants.map((variant) => {
  const mine = results.filter((r) => r.variant === variant);
  return [variant, { ...table(mine), cases: Object.fromEntries(cases.map(({ name }) => [name, table(mine.filter((r) => r.case === name))])) }];
}));
if (opt.out) writeFileSync(opt.out, JSON.stringify({ model: opt.model, runs: Number(opt.runs), summary, results }, null, 1));
console.table(Object.fromEntries(Object.entries(summary).map(([k, { score, cost, seconds }]) => [k, { score, cost, seconds }])));

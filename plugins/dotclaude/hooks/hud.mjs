#!/usr/bin/env node
// Status line. Reads only what Claude Code passes on stdin and local files: no network, no credentials, no price table.
// session.mjs copies this file to the plugin's data folder, so the path in settings.json survives updates.
import { createHash } from 'node:crypto';
import { closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DATA = dirname(fileURLToPath(import.meta.url));
const paint = (code) => (text) => `\x1b[${code}m${text}\x1b[0m`;
const [red, green, yellow, cyan, bold, dim] = [31, 32, 33, 36, 1, 2].map(paint);
const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')) ?? {}; } catch { return {}; } };
const level = (value, warn, alert) => (value >= alert ? red : value >= warn ? yellow : green);
const usd = (n) => `$${n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2)}`;

function remaining(epochSeconds) {
  const min = Math.floor((epochSeconds * 1000 - Date.now()) / 60_000);
  if (min < 60) return `${Math.max(min, 0)}m`;
  if (min < 1440) return `${Math.floor(min / 60)}h${min % 60 ? `${min % 60}m` : ''}`;
  return `${Math.floor(min / 1440)}d${Math.floor((min % 1440) / 60)}h`;
}

function limit(label, window) {
  const used = window?.used_percentage;
  if (used == null || (window.resets_at && window.resets_at * 1000 <= Date.now())) return `${label}:${dim('--%')}`;
  return `${label}:${level(used, 70, 90)(`${Math.round(used)}%`)}${window.resets_at ? dim(`(${remaining(window.resets_at)})`) : ''}`;
}

// Who is logged in. Only the display fields Claude Code keeps in .claude.json; tokens are stored elsewhere and never read.
function account(input) {
  const env = process.env;
  if (env.CLAUDE_CODE_USE_BEDROCK) return 'Bedrock';
  if (env.CLAUDE_CODE_USE_VERTEX) return 'Vertex';
  if (env.CLAUDE_CODE_USE_FOUNDRY) return 'Foundry';
  // Rate limits are only reported for subscriptions, so without them a key in the environment is what is being used.
  if (!input.rate_limits && (env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN)) return 'API key';
  const { emailAddress, planDisplayName } = readJson(join(env.CLAUDE_CONFIG_DIR || homedir(), '.claude.json')).oauthAccount ?? {};
  return emailAddress ? `${emailAddress}${planDisplayName ? dim(` ${planDisplayName}`) : ''}` : '';
}

function place(cwd) {
  const home = homedir();
  let path = cwd === home || cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd;
  const parts = path.split(/[\\/]/);
  if (parts.length > 4) path = `…/${parts.slice(-2).join('/')}`;
  let branch = '';
  try {
    branch = execFileSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8', timeout: 1000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { /* not a repository */ }
  return cyan(path) + (branch && ` ${dim('(')}${green(branch)}${dim(')')}`);
}

// Claude Code reports the cost of the current session. Adding those up per project gives the running total.
// One file per session, so parallel sessions do not overwrite each other.
function cost(input, project) {
  const now = input.cost?.total_cost_usd;
  const day = new Date().toLocaleDateString('sv');
  const dir = join(DATA, 'cost', createHash('sha1').update(project).digest('hex').slice(0, 16));
  if (now > 0 && /^[\w-]+$/.test(input.session_id ?? '')) {
    const file = join(dir, `${input.session_id}.json`);
    const { last = 0, days = {} } = readJson(file);
    if (now !== last) {
      days[day] = (days[day] ?? 0) + (now > last ? now - last : now); // Lower than before: the counter restarted.
      mkdirSync(dir, { recursive: true });
      writeFileSync(file, JSON.stringify({ last: now, days }));
    }
  }
  let total = 0;
  let today = 0;
  let files = [];
  try { files = readdirSync(dir); } catch { /* nothing recorded yet */ }
  for (const file of files) {
    for (const [date, amount] of Object.entries(readJson(join(dir, file)).days ?? {})) {
      total += amount;
      if (date === day) today += amount;
    }
  }
  return total ? `${level(total, 50, 200)(usd(total))}${today ? ` ${dim(`(today ${usd(today)})`)}` : ''}` : '';
}

function lastLine(path) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    const buffer = Buffer.alloc(Math.min(size, 262_144));
    readSync(fd, buffer, 0, buffer.length, size - buffer.length);
    return buffer.toString('utf8').trimEnd().split('\n').at(-1);
  } finally { closeSync(fd); }
}

function runningAgents(transcript) {
  if (!transcript) return 0;
  const dir = join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  let files = [];
  try { files = readdirSync(dir).filter((name) => name.endsWith('.jsonl')); } catch { return 0; }
  return files.filter((name) => {
    try {
      const path = join(dir, name);
      if (Date.now() - statSync(path).mtimeMs > 120_000) return false;
      const reason = JSON.parse(lastLine(path)).message?.stop_reason;
      return !reason || reason === 'tool_use';
    } catch { return false; }
  }).length;
}

const attempt = (make) => { try { return make(); } catch { return ''; } };

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const cwd = input.workspace?.current_dir ?? input.cwd ?? process.cwd();
  const version = readJson(join(DATA, 'state.json')).version;
  const context = Math.round(input.context_window?.used_percentage ?? 0);
  const agents = attempt(() => runningAgents(input.transcript_path));
  console.log([
    dim(`[CC#${input.version ?? '?'}${version ? ` · dotclaude ${version}` : ''}]`),
    attempt(() => account(input)),
    attempt(() => place(cwd)),
    attempt(() => cost(input, input.workspace?.project_dir ?? cwd)),
    attempt(() => `${limit('5h', input.rate_limits?.five_hour)} ${limit('wk', input.rate_limits?.seven_day)}`),
    input.model?.display_name && bold(input.model.display_name) + (input.effort?.level ? dim(` ${input.effort.level}`) : ''),
    `ctx:${level(context, 70, 85)(`${context}%`)}`,
    agents && yellow(`agents:${agents}`),
  ].filter(Boolean).join(dim(' | ')));
} catch { /* an empty line is better than an error */ }

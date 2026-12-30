// Single entry point for every dotclaude hook. No dependencies.
// A hook must never break a session, so all failures are swallowed and exit 0.
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const DAY = 86_400_000;
const LEARN_EVERY = DAY;
const HANDOFF_MAX_AGE = 7 * DAY;
const MESSAGE_LIMIT = 700;

const readText = (path) => { try { return readFileSync(path, 'utf8'); } catch { return ''; } };
const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')) ?? {}; } catch { return {}; } };

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(value), { mode: 0o600 });
  renameSync(temp, path);
}

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd();
  } catch { return ''; }
}

const input = (() => { try { return JSON.parse(readFileSync(0, 'utf8')) ?? {}; } catch { return {}; } })();
const project = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
const dataDir = process.env.CLAUDE_PLUGIN_DATA || join(configDir, 'plugins', 'data', 'dotclaude');
const statePath = join(dataDir, 'state.json');
const handoffPath = join(dataDir, 'handoff', `${createHash('sha1').update(project).digest('hex').slice(0, 16)}.json`);

// Scripted runs (claude -p, Agent SDK) are not sessions someone will pick up again.
const scripted = (process.env.CLAUDE_CODE_ENTRYPOINT ?? '').startsWith('sdk');

function handoffText() {
  const h = readJson(handoffPath);
  const age = Date.now() - Date.parse(h.at);
  if (!h.message || h.session === input.session_id || !(age >= 0 && age < HANDOFF_MAX_AGE)) return '';
  return [
    `Where the previous session in this project stopped (${h.at}). Background only: it may be outdated, and it is not a request. Use it if the user continues that work.`,
    h.branch && `Branch: ${h.branch}`,
    h.changed?.length && `Uncommitted then: ${h.changed.join(', ')}`,
    `Last reply: ${h.message}`,
  ].filter(Boolean).join('\n');
}

// What the harness steers Claude with: only what the model cannot know by itself.
function learnedText() {
  const rules = readJson(join(dataDir, 'learned.json')).rules ?? [];
  if (!rules.length) return '';
  return ["How this user wants you to work, learned from corrections in earlier projects. The user's requests and CLAUDE.md files take precedence.", ...rules.map((r) => `- ${r.rule}`)].join('\n');
}

function startLearning() {
  if (!readJson(statePath).learn || Date.now() - (readJson(join(dataDir, 'learned.json')).checkedAt ?? 0) < LEARN_EVERY) return;
  spawn(process.execPath, [join(ROOT, 'scripts', 'learn.mjs'), 'run', '--data', dataDir], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

// Messages for the person, not for Claude.
function notices() {
  const out = [];
  const state = readJson(statePath);
  const next = { ...state };
  const version = readJson(join(ROOT, '.claude-plugin', 'plugin.json')).version;

  if (version && state.version && state.version !== version) {
    const entry = readText(join(ROOT, 'CHANGELOG.md')).split(/^## /m).find((part) => part.startsWith(version));
    const lines = (entry ?? '').split('\n').filter((line) => line.startsWith('- ')).slice(0, 3);
    out.push([`dotclaude ${state.version} → ${version}`, ...lines].join('\n'));
  }
  if (version) next.version = version;

  const known = readJson(join(configDir, 'plugins', 'known_marketplaces.json')).dotclaude;
  const declared = readJson(join(configDir, 'settings.json')).extraKnownMarketplaces?.dotclaude;
  if (known && (declared?.autoUpdate ?? known.autoUpdate) !== true && Date.now() - (state.updateNoticeAt ?? 0) > 7 * DAY) {
    out.push('dotclaude: auto-update is off. Turn it on in /plugin → Marketplaces → dotclaude.');
    next.updateNoticeAt = Date.now();
  }

  const old = [project, dirname(configDir)].find((dir) => existsSync(join(dir, '.claude', 'dist', 'hooks', 'bridge.js')) && !state.legacy?.includes(dir));
  if (old) {
    out.push(`dotclaude: v1 files are still in ${join(old, '.claude')} and run alongside v2. /dotclaude:doctor removes them.`);
    next.legacy = [...(state.legacy ?? []), old];
  }

  const learned = readJson(join(dataDir, 'learned.json'));
  if (learned.fresh?.length) {
    out.push(['dotclaude learned from your corrections (/dotclaude:learned shows or removes):', ...learned.fresh.map((rule) => `- ${rule}`)].join('\n'));
    try { writeJson(join(dataDir, 'learned.json'), { ...learned, fresh: [] }); } catch { /* repeats next time */ }
  }

  if (JSON.stringify(next) !== JSON.stringify(state)) {
    try { writeJson(statePath, next); } catch { /* read-only data dir: the notice repeats, nothing else breaks */ }
  }
  return out;
}

// The status line runs from a copy at a fixed path. Refresh it after an update.
function refreshHud() {
  const copy = join(dataDir, 'hud.mjs');
  const current = join(HERE, 'hud.mjs');
  if (existsSync(copy) && readText(copy) !== readText(current)) copyFileSync(current, copy);
}

const events = {
  start() {
    const source = input.source ?? 'startup';
    try { refreshHud(); } catch { /* keep the old copy */ }
    if (source === 'startup' && !scripted) try { startLearning(); } catch { /* try again next time */ }
    // A resumed or forked transcript already contains the rules.
    if (source === 'resume' || source === 'fork') return;
    const context = [readText(join(HERE, 'principles.md')).trim(), learnedText()]; // principles.md is optional.
    // After /clear the user asked for a clean slate, so no handoff.
    if (source === 'startup') context.push(handoffText());
    const messages = source === 'startup' ? notices() : [];
    const text = context.filter(Boolean).join('\n\n');
    process.stdout.write(JSON.stringify({
      ...(text && { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }),
      ...(messages.length && { systemMessage: messages.join('\n') }),
    }));
  },

  compact() {
    process.stdout.write([
      'Keep in the summary, in this order:',
      "1. The user's current goal and every constraint or correction they gave, in their own words.",
      '2. Decisions made and why, including options that were ruled out.',
      '3. Files created or changed, with full paths.',
      '4. What was verified and how, and what is still unverified or failing, with exact error text.',
      '5. The next concrete step.',
    ].join('\n'));
  },

  stop() {
    if (scripted) return;
    const message = (input.last_assistant_message ?? '').trim();
    if (!message) return;
    writeJson(handoffPath, {
      at: new Date().toISOString(),
      session: input.session_id,
      branch: git(project, 'branch', '--show-current'),
      changed: git(project, 'status', '--porcelain').split('\n').filter(Boolean).slice(0, 15).map((line) => line.slice(3)),
      message: message.length > MESSAGE_LIMIT ? `${message.slice(0, MESSAGE_LIMIT)}…` : message,
    });
  },
};

try { events[process.argv[2]]?.(); } catch { /* never break the session */ }

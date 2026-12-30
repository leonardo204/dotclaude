#!/usr/bin/env node
// Compares compat.json with the Claude Code changelog and reports what may affect this harness.
//   watch.mjs [--changelog <file>] [--from <version>] [--out <file>] [--seed]
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = 'https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md';
const COMPAT = join(dirname(dirname(fileURLToPath(import.meta.url))), 'compat.json');
const MODEL = /\bclaude-(?:opus|sonnet|haiku|fable)-\d+(?:-\d{1,2})?\b/g;
// Parts of Claude Code this harness is built on.
const TOPICS = /\bhooks?\b|SessionStart|PreCompact|\bplugins?\b|marketplace|subagent|\bagents?\b.*(frontmatter|field)|\bskills?\b|\beffort\b|CLAUDE\.md|auto memory|additionalContext|systemMessage|plugin eval/i;
const CHANGE = /^- (Added|Changed|Removed|Deprecated|Renamed)\b/;
const FIX = /^- (\[[^\]]+\] )?Fixed\b/;
const BREAKING = /\b(deprecated|removed|no longer|will be removed|breaking|renamed)\b/i;

const flag = (name) => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const compare = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

async function load() {
  if (flag('--changelog')) return readFileSync(flag('--changelog'), 'utf8');
  const res = await fetch(URL_, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`changelog: HTTP ${res.status}`);
  return res.text();
}

const text = await load();
const compat = JSON.parse(readFileSync(COMPAT, 'utf8'));
const releases = text.split(/^## (?=\d+\.\d+\.\d+)/m).slice(1).map((part) => ({
  version: part.match(/^\d+\.\d+\.\d+/)[0],
  lines: part.split('\n').filter((line) => line.startsWith('- ')),
}));
if (!releases.length) throw new Error('changelog: no releases found, the format may have changed');

if (process.argv.includes('--seed')) {
  compat.models = [...new Set(text.match(MODEL) ?? [])].sort();
  compat.claudeCode = releases.map((r) => r.version).sort(compare).at(-1);
  writeFileSync(COMPAT, `${JSON.stringify(compat, null, 2)}\n`);
  console.log(`compat.json: ${compat.claudeCode}, ${compat.models.length} models`);
  process.exit(0);
}

const from = flag('--from') ?? compat.claudeCode;
const fresh = releases.filter((r) => compare(r.version, from) > 0);
const to = fresh.map((r) => r.version).sort(compare).at(-1) ?? from;
const newModels = [...new Set(fresh.flatMap((r) => r.lines.join('\n').match(MODEL) ?? []))].filter((m) => !compat.models.includes(m)).sort();
const changes = fresh.flatMap((r) => r.lines
  .filter((line) => (CHANGE.test(line) && TOPICS.test(line)) || (BREAKING.test(line) && TOPICS.test(line) && !FIX.test(line)))
  .map((line) => ({ version: r.version, breaking: BREAKING.test(line), text: line.slice(2) })));

const report = { from, to, releases: fresh.length, newModels, changes, relevant: newModels.length > 0 || changes.length > 0 };
if (flag('--out')) writeFileSync(flag('--out'), `${JSON.stringify(report, null, 2)}\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `relevant=${report.relevant}\nto=${to}\n`);
console.log(`Claude Code ${from} → ${to}: ${fresh.length} releases, ${changes.length} relevant changes (${changes.filter((c) => c.breaking).length} possibly breaking), new models: ${newModels.join(', ') || 'none'}`);

#!/usr/bin/env node
// Decides from benchmark results whether a changed harness may ship.
//   gate.mjs <results.json> --base <variant> --new <variant> --base-text <n> --new-text <n>
// The text sizes are the characters that steer Claude (see steering.mjs).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const NOISE = 0.02; // Scores closer than this are a tie.
const DROP = 0.2; // More than one run's worth of checks on a single case.

export function gate(base, next, baseText, newText) {
  const reasons = [];
  if (next.score < base.score - NOISE) reasons.push(`score fell from ${base.score} to ${next.score}`);
  for (const [name, result] of Object.entries(next.cases)) {
    if (result.score < base.cases[name].score - DROP) reasons.push(`${name} fell from ${base.cases[name].score} to ${result.score}`);
  }
  const better = next.score > base.score + NOISE;
  if (!better && newText > baseText) reasons.push(`instructions grew from ${baseText} to ${newText} characters without a better score`);
  if (!better && next.cost > base.cost * 1.15) reasons.push(`cost rose from $${base.cost} to $${next.cost} without a better score`);
  return reasons;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: opt, positionals: [path] } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['base', 'new', 'base-text', 'new-text'].map((k) => [k, { type: 'string' }])) });
  const { summary } = JSON.parse(readFileSync(path, 'utf8'));
  const reasons = gate(summary[opt.base], summary[opt.new], Number(opt['base-text']), Number(opt['new-text']));
  console.log(reasons.length ? `HOLD\n${reasons.map((r) => `- ${r}`).join('\n')}` : 'PASS');
  process.exit(reasons.length ? 1 : 0);
}

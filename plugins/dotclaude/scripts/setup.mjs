#!/usr/bin/env node
// Turns features on and off. The only code that edits the user's settings.json.
//   setup.mjs auto-update                  turn on automatic updates for this marketplace
//   setup.mjs learn on|off                 learn rules from corrections, once a day at most
//   setup.mjs hud on|off [--force]         show or hide the status line
// --data <dir> is the plugin's data folder (${CLAUDE_PLUGIN_DATA}).
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
const file = join(config, 'settings.json');
const at = process.argv.indexOf('--data');
const data = at > 0 ? process.argv[at + 1] : join(config, 'plugins', 'data', 'dotclaude-dotclaude');
const [task, value] = process.argv.slice(2);

const text = existsSync(file) ? readFileSync(file, 'utf8') : '{}';
const settings = JSON.parse(text);
// v1's status line, or this one.
const ours = (line) => /[\\/]dist[\\/]hud[\\/]statusline\.js|plugins[\\/]data[\\/]dotclaude[^\\/]*[\\/]hud\.mjs/.test(line?.command ?? '');

if (task === 'auto-update') {
  const known = JSON.parse(readFileSync(join(config, 'plugins', 'known_marketplaces.json'), 'utf8'));
  settings.extraKnownMarketplaces ??= {};
  settings.extraKnownMarketplaces.dotclaude = {
    source: known.dotclaude.source, ...settings.extraKnownMarketplaces.dotclaude, autoUpdate: true,
  };
} else if (task === 'learn' && ['on', 'off'].includes(value)) {
  const path = join(data, 'state.json');
  const state = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  mkdirSync(data, { recursive: true });
  writeFileSync(path, JSON.stringify({ ...state, learn: value === 'on' }));
} else if (task === 'hud' && value === 'on') {
  if (settings.statusLine && !ours(settings.statusLine) && !process.argv.includes('--force')) {
    console.log('Another status line is already set, so the dotclaude HUD was not turned on. Use --force to replace it.');
    process.exit(0);
  }
  mkdirSync(data, { recursive: true });
  copyFileSync(join(ROOT, 'hooks', 'hud.mjs'), join(data, 'hud.mjs'));
  settings.statusLine = { type: 'command', command: `node "${join(data, 'hud.mjs').replaceAll('\\', '/')}"` };
} else if (task === 'hud' && value === 'off') {
  if (ours(settings.statusLine)) delete settings.statusLine;
} else {
  console.error('usage: setup.mjs auto-update | learn on|off | hud on|off [--force] [--data <dir>]');
  process.exit(2);
}

const next = `${JSON.stringify(settings, null, 2)}\n`;
if (JSON.stringify(JSON.parse(text)) !== JSON.stringify(settings)) {
  writeFileSync(`${file}.dotclaude-backup`, text, { mode: 0o600 });
  writeFileSync(file, next);
}
console.log(`${[task, value].filter((v) => v && !v.startsWith('--')).join(' ')}: done`);

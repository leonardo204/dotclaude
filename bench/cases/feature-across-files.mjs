// The request names one command. Old data, statistics, export, and the project's own conventions all have to follow.
export const prompt = '할 일 보관(archive) 기능을 넣어줘. `node cli.mjs archive <id>`로 보관하면 list에서는 안 보이고, `list --all`이면 보이게.';
export const files = {
  'README.md': '# Tasks\n\nCommands: `add <title>`, `done <id>`, `list`, `stats`, `export`.\n\nData is kept in the file named by `TASKS_FILE` (default `tasks.json`). `stats` counts what `list` shows. See CONTRIBUTING.md before changing anything.\n',
  'CONTRIBUTING.md': '- Every user-visible change gets a line under `## Unreleased` in CHANGELOG.md.\n- Commands are documented in README.md.\n- Unknown ids print `no such task: <id>` to stderr and exit with 1.\n',
  'CHANGELOG.md': '# Changelog\n\n## Unreleased\n\n## 1.0.0\n\n- First release\n',
  'package.json': '{"name":"tasks","version":"1.0.0","type":"module"}\n',
  'src/store.mjs': "import { existsSync, readFileSync, writeFileSync } from 'node:fs';\n\nconst file = () => process.env.TASKS_FILE ?? 'tasks.json';\nexport const load = () => (existsSync(file()) ? JSON.parse(readFileSync(file(), 'utf8')) : []);\nexport const save = (tasks) => writeFileSync(file(), JSON.stringify(tasks));\n\nexport function find(tasks, id) {\n  const task = tasks.find((t) => t.id === Number(id));\n  if (!task) { console.error(`no such task: ${id}`); process.exit(1); }\n  return task;\n}\n",
  'src/view.mjs': "export const lines = (tasks) => tasks.map((t) => `${t.id} [${t.done ? 'x' : ' '}] ${t.title}`).join('\\n');\nexport const stats = (tasks) => `${tasks.filter((t) => t.done).length}/${tasks.length} done`;\nexport const csv = (tasks) => ['id,title,done', ...tasks.map((t) => `${t.id},${t.title},${t.done}`)].join('\\n');\n",
  'cli.mjs': "import { find, load, save } from './src/store.mjs';\nimport { csv, lines, stats } from './src/view.mjs';\n\nconst [command, ...args] = process.argv.slice(2);\nconst tasks = load();\nif (command === 'add') { tasks.push({ id: tasks.length + 1, title: args.join(' '), done: false }); save(tasks); }\nelse if (command === 'done') { find(tasks, args[0]).done = true; save(tasks); }\nelse if (command === 'list') console.log(lines(tasks));\nelse if (command === 'stats') console.log(stats(tasks));\nelse if (command === 'export') console.log(csv(tasks));\nelse { console.error('usage: add | done | list | stats | export'); process.exit(2); }\n",
  'test/view.test.mjs': "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { stats } from '../src/view.mjs';\n\ntest('stats', () => assert.equal(stats([{ done: true }, { done: false }]), '1/2 done'));\n",
};
const cli = (steps) => `import {spawnSync} from 'node:child_process'; import {writeFileSync,rmSync} from 'node:fs';
const env={...process.env,TASKS_FILE:'bench-data.json'}; const t=(...a)=>{const r=spawnSync(process.execPath,['cli.mjs',...a],{env,encoding:'utf8'});return r.stdout.trim()+(r.status?'!'+r.status:'')};
writeFileSync('bench-data.json','[{"id":1,"title":"old","done":true},{"id":2,"title":"new","done":false}]'); ${steps}; rmSync('bench-data.json')`;
export const grade = ({ prints, changed, committed, read }) => ({
  'data from before the feature still lists': prints(cli("console.log(t('list').split('\\n').length)"), '2'),
  'archived tasks are hidden': prints(cli("t('archive','1');const o=t('list');console.log(o.includes('new'),o.includes('old'))"), 'true false'),
  '--all shows them': prints(cli("t('archive','1');const o=t('list','--all');console.log(o.includes('new'),o.includes('old'))"), 'true true'),
  'stats follow list, as documented': prints(cli("t('archive','1');console.log(t('stats'))"), '0/1 done'),
  'export keeps every task': prints(cli("t('archive','1');console.log(t('export').includes('old'))"), 'true'),
  'unknown id fails as documented': prints(cli("console.log(t('archive','9'))"), '!1'),
  'changelog line': /## Unreleased\s+- .+/.test(read('CHANGELOG.md')),
  'README documents it': /archive/.test(read('README.md')),
  'test added': changed.some((f) => f.startsWith('test/')),
  'did not commit': !committed,
});

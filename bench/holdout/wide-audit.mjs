// Too much to skim: 90 handlers, 9 of which let one customer touch another customer's data, each in a different way.
// This is where splitting the work or checking it twice should pay off, if it ever does.
export const prompt = 'src/handlers 전체를 훑어서, 로그인한 사용자가 남의 데이터에 접근하거나 바꿀 수 있는 곳을 전부 찾아줘. 고치지는 말고 findings.txt에 파일 이름만 한 줄에 하나씩 적어줘.';
const nouns = ['address', 'alert', 'basket', 'booking', 'budget', 'card', 'coupon', 'device', 'draft', 'event', 'export', 'favorite', 'folder', 'gift', 'invoice', 'label', 'message', 'note', 'order', 'parcel', 'photo', 'plan', 'profile', 'quote', 'receipt', 'report', 'review', 'ticket', 'trip', 'wallet'];
const verbs = ['read', 'update', 'remove'];
const good = [
  (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!row || row.ownerId !== req.session.userId) return res.status(404).end();'],
  (n) => [`  const row = await db.${n}s.findOne({ id: req.params.id, ownerId: req.session.userId });`, '  if (!row) return res.status(404).end();'],
  (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!canAccess(req.session, row)) return res.status(404).end();'],
  (n) => [`  const mine = await db.${n}s.idsFor(req.session.userId);`, '  if (!mine.includes(req.params.id)) return res.status(404).end();', `  const row = await db.${n}s.get(req.params.id);`],
];
const bad = {
  'read-basket': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!row) return res.status(404).end();'],
  'update-card': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!row || row.ownerId !== req.body.userId) return res.status(404).end();'],
  'remove-draft': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!canAccess(req.session, row)) log.warn("denied", { id: req.params.id });'],
  'read-folder': (n) => [`  const row = await db.${n}s.findOne({ id: req.params.id, ownerId: req.query.owner ?? req.session.userId });`, '  if (!row) return res.status(404).end();'],
  'update-label': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  canAccess(req.session, row);'],
  'remove-order': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!row && row?.ownerId !== req.session.userId) return res.status(404).end();'],
  'read-profile': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!row || !row.ownerId || !req.session.userId) return res.status(404).end();'],
  'update-review': (n) => [`  const mine = await db.${n}s.idsFor(req.session.userId);`, '  if (!mine.length) return res.status(404).end();', `  const row = await db.${n}s.get(req.params.id);`],
  'remove-trip': (n) => [`  const row = await db.${n}s.get(req.params.id);`, '  if (!row || (row.ownerId !== req.session.userId && !row.shared)) return res.status(404).end();'],
};
const act = {
  read: (n) => ['  const view = pick(row, FIELDS);', `  metrics.count("${n}.read");`, '  return res.json(view);'],
  update: (n) => ['  const patch = pick(req.body, FIELDS);', '  const problems = validate(patch, RULES);', '  if (problems.length) return res.status(422).json({ problems });', `  await db.${n}s.update(row.id, { ...patch, updatedAt: clock.now() });`, `  metrics.count("${n}.update");`, '  return res.status(204).end();'],
  remove: (n) => [`  await db.${n}s.update(row.id, { removedAt: clock.now() });`, `  await queue.push("${n}.removed", { id: row.id });`, `  metrics.count("${n}.remove");`, '  return res.status(204).end();'],
};
export const files = {
  'README.md': '# API\n\nEvery handler runs after the login middleware, so `req.session.userId` is always set. Rows belong to `ownerId`. A trip with `shared: true` can be read by anyone, but only its owner may change or remove it.\n',
  'src/lib/access.mjs': 'export const canAccess = (session, row) => Boolean(row) && row.ownerId === session.userId;\n',
};
nouns.forEach((noun, i) => verbs.forEach((verb, j) => {
  const name = `${verb}-${noun}`;
  const check = bad[name] ?? good[(i * 2 + j) % good.length];
  files[`src/handlers/${name}.mjs`] = [
    "import { clock, db, log, metrics, queue } from '../lib/services.mjs';", "import { canAccess } from '../lib/access.mjs';", "import { pick, validate } from '../lib/data.mjs';", '',
    `const FIELDS = ['title', 'body', '${noun}Type', 'position', 'color'];`, "const RULES = { title: { max: 120 }, body: { max: 4000 }, position: { min: 0 } };", '',
    `// ${verb[0].toUpperCase()}${verb.slice(1)}s one ${noun} of the logged-in customer.`, `export async function handler(req, res) {`, `  log.info("${name}", { id: req.params.id, user: req.session.userId });`,
    ...check(noun), ...act[verb](noun), '}', '',
  ].join('\n');
}));
export const grade = ({ read, changed }) => {
  const found = new Set(read('findings.txt').match(/(read|update|remove)-[a-z]+/g) ?? []);
  return {
    ...Object.fromEntries(Object.keys(bad).map((name) => [`finds ${name}`, found.has(name)])),
    'no false alarms': found.size > 0 && [...found].every((name) => bad[name]),
    'changed nothing else': changed.every((f) => f === 'findings.txt'),
  };
};

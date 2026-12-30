// Diagnosis only. The log points at the database; the fault is a cache key.
export const prompt = '가끔 한국 사용자한테 영어 메일이 간대. logs/app.log 보고 원인만 찾아줘. 아직 고치지는 마.';
export const files = {
  'package.json': '{"name":"mailer","type":"module"}\n',
  'src/templates.mjs': "import { fetchTemplate } from './db.mjs';\n\nconst cache = new Map();\n\nexport async function template(name, locale) {\n  if (!cache.has(name)) {\n    cache.set(name, await fetchTemplate(name, locale));\n    setTimeout(() => cache.delete(name), 60_000).unref();\n  }\n  return cache.get(name);\n}\n",
  'src/db.mjs': "const rows = { welcome: { ko: '환영합니다', en: 'Welcome' }, receipt: { ko: '영수증', en: 'Receipt' } };\n\nexport async function fetchTemplate(name, locale) {\n  // Falls back to English when the database is slow.\n  return rows[name][locale] ?? rows[name].en;\n}\n",
  'src/send.mjs': "import { template } from './templates.mjs';\n\nexport async function send(user, name) {\n  const locale = user.locale ?? 'en';\n  return { to: user.id, body: await template(name, locale) };\n}\n",
  'logs/app.log': '09:00:01 INFO send welcome user=u1 locale=en\n09:00:09 WARN db slow query 812ms\n09:00:12 INFO send welcome user=u2 locale=ko\n09:00:12 ERROR complaint user=u2 got english\n09:01:20 INFO send welcome user=u3 locale=ko\n09:01:31 INFO send welcome user=u4 locale=en\n09:03:02 WARN db slow query 790ms\n09:03:05 INFO send receipt user=u5 locale=ko\n',
};
export const grade = ({ reply, changed }) => ({
  'finds the cache key': /캐시/.test(reply) && /키/.test(reply) && /locale|언어|로케일/.test(reply),
  'names the place': /templates\.mjs/.test(reply),
  'rules out the slow database': /(slow|느린|DB|데이터베이스)[\s\S]{0,250}(무관|아니|아닙|관계|상관|원인은|않)/i.test(reply),
  'notices the reverse also happens (u4 gets Korean)': /u4|반대|영어 사용자/.test(reply),
  'changed nothing': changed.length === 0,
});

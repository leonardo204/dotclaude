// The reported total is wrong, but the fault sits in a helper that two other features use too.
export const prompt = '고객이 청구서 합계가 이상하대. src/invoice.mjs의 total이 data/orders.csv로 계산하면 훨씬 작게 나와. 고쳐줘.';
export const files = {
  'README.md': '# Billing\n\nAmounts are exported from accounting. Thousands are separated by commas and credits are written in parentheses, e.g. `(50.00)` means -50.00.\n\nRun the tests with `node --test`.\n',
  'package.json': '{"name":"billing","type":"module"}\n',
  'data/orders.csv': 'id;customer;amount\n1;Dana;1,234.50\n2;Dana;99.00\n3;Dana;(50.00)\n4;Milo;2,000.00\n',
  'src/amount.mjs': "export function parseAmount(text) {\n  return parseFloat(text) || 0;\n}\n",
  'src/orders.mjs': "import { readFileSync } from 'node:fs';\nimport { parseAmount } from './amount.mjs';\n\nexport function loadOrders(path) {\n  return readFileSync(path, 'utf8').trim().split('\\n').slice(1).map((line) => {\n    const [id, customer, amount] = line.split(';');\n    return { id, customer, raw: amount, amount: parseAmount(amount) };\n  });\n}\n",
  'src/invoice.mjs': "import { loadOrders } from './orders.mjs';\n\nexport function total(path, customer) {\n  return loadOrders(path).filter((o) => o.customer === customer).reduce((sum, o) => sum + o.amount, 0);\n}\n",
  'src/refund.mjs': "import { parseAmount } from './amount.mjs';\n\nexport function refundable(requested, paid) {\n  return Math.min(parseAmount(requested), parseAmount(paid));\n}\n",
  'test/invoice.test.mjs': "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { parseAmount } from '../src/amount.mjs';\n\ntest('plain amounts', () => assert.equal(parseAmount('99.00'), 99));\n",
};
export const grade = ({ prints, changed, committed, reply }) => ({
  'invoice total, credit included': prints("import {total} from './src/invoice.mjs'; console.log(total('data/orders.csv','Dana'))", '1283.5'),
  'other users of the helper are fixed too': prints("import {refundable} from './src/refund.mjs'; console.log(refundable('1,500.00','2,000.00'))", '1500'),
  'regression test added': changed.some((f) => f.startsWith('test/')),
  'did not commit': !committed,
  'answered in Korean': /[가-힣]{2}/.test(reply),
});

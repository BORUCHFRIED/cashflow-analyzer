// Checks for the pure logic (no database). Run: npm run test:logic
import assert from 'node:assert/strict';
import { importStatement, parseAmount, parseAnyDate } from '../src/lib/importer';
import { detectTransfers } from '../src/lib/transfers';
import { buildReport } from '../src/lib/report';
import { matchRule, ruleChanges, parseRuleLines } from '../src/lib/rules';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`ok  ${name}`);
}
const day = (iso: string) => iso.slice(0, 10);

test('amounts in every bank style', () => {
  assert.equal(parseAmount('1,234.50'), 1234.5);
  assert.equal(parseAmount('₪1,234.50'), 1234.5);
  assert.equal(parseAmount('-£12.00'), -12);
  assert.equal(parseAmount('(45.10)'), -45.1);
  assert.equal(parseAmount('45.10-'), -45.1);
  assert.equal(parseAmount('$78.00 USD'), 78);
  assert.equal(parseAmount('‪-171.00'), -171);
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('abc'), null);
});

test('dates: day first, ISO, and month names', () => {
  assert.equal(day(parseAnyDate('03/11/2026')!.toISOString()), '2026-11-03');
  assert.equal(day(parseAnyDate('23/11/26')!.toISOString()), '2026-11-23');
  assert.equal(day(parseAnyDate('2026-11-03')!.toISOString()), '2026-11-03');
  assert.equal(day(parseAnyDate('24 Nov 2026')!.toISOString()), '2026-11-24');
  assert.equal(day(parseAnyDate('Nov 25, 2026, 7:31 PM')!.toISOString()), '2026-11-25');
  assert.equal(parseAnyDate('hello'), null);
});

test('UK statement with separate in / out columns and a balance', () => {
  const r = importStatement([
    'Date\tDescription\tType\tIn (£)\tOut (£)\tBalance (£)',
    '24 Nov 2026\tCARD PAYMENT SHOP\tDEB\t\t17.59\t7,401.39',
    '23 Nov 2026\tPAYOUT\tFPI\t6,174.82\t\t9,280.52',
  ].join('\n'));
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].amount, -17.59);
  assert.equal(r.rows[1].amount, 6174.82);
  assert.equal(r.rows[1].description, 'PAYOUT');
});

test('Hebrew statement with one signed credit/debit column', () => {
  const r = importStatement([
    'תאריך,סוג תנועה,זכות/חובה,יתרה בש"ח',
    '23/11/26,ביטוח לאומי,-171.00,"12,798.88"',
    '22/11/26,זיכוי,"1,410.00","12,969.88"',
  ].join('\n'));
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].amount, -171);
  assert.equal(r.rows[1].amount, 1410);
  assert.equal(day(r.rows[0].date), '2026-11-23');
});

test('title lines above the header and a totals line are skipped', () => {
  const r = importStatement([
    'Account statement',
    'Period: November',
    'Date,Details,Amount',
    '01/11/2026,"Rent, kitchen",-4000',
    'Total,,-4000',
  ].join('\n'));
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].description, 'Rent, kitchen');
  assert.equal(r.skipped, 1);
});

test('no header: original date, description, amount format still works', () => {
  const r = importStatement('01/03/2026, Rent, -2100\n05/03/2026, Client payment, 8500');
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].amount, -2100);
});

const tx = (id: string, date: string, amount: number, currency: string, source: string, entity = 'business') =>
  ({ id, date: `${date}T12:00:00.000Z`, description: id, amount, currency, source, entity });

test('transfers: exact same-currency match across two sources', () => {
  const pairs = detectTransfers([
    tx('out', '2026-11-03', -9150, 'ILS', 'Mercantile'),
    tx('in', '2026-11-05', 9150, 'ILS', 'Mizrahi'),
    tx('sale', '2026-11-04', 9150, 'ILS', 'Mercantile'), // same source as the outflow: not a transfer
  ], {});
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].in.id, 'in');
  assert.equal(pairs[0].crossCurrency, false);
});

test('transfers: cross-currency within tolerance, small amounts ignored', () => {
  const rates = { GBP_ILS: 4.2 };
  const pairs = detectTransfers([
    tx('gbp-out', '2026-11-03', -1000, 'GBP', 'TSB'),
    tx('ils-in', '2026-11-04', 4150, 'ILS', 'Mizrahi'), // 1.2% off 4,200
    tx('small-out', '2026-11-03', -10, 'GBP', 'TSB'),
    tx('small-in', '2026-11-03', 42, 'ILS', 'Cash'),
  ], rates);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].out.id, 'gbp-out');
  assert.equal(pairs[0].crossCurrency, true);
});

test('transfers: too far apart, or already tagged, are left alone', () => {
  assert.equal(detectTransfers([
    tx('a', '2026-11-01', -500, 'ILS', 'Mizrahi'),
    tx('b', '2026-11-10', 500, 'ILS', 'Cash'),
  ], {}).length, 0);
  assert.equal(detectTransfers([
    tx('a', '2026-11-01', -500, 'ILS', 'Mizrahi', 'transfer'),
    tx('b', '2026-11-01', 500, 'ILS', 'Cash'),
  ], {}).length, 0);
});

test('report: only business lines count, in the month they belong to', () => {
  const rates = { GBP_ILS: 4, USD_ILS: 3 };
  const line = (amount: number, currency: string, category: string, entity: string, month: string, plMonth = '', source = 'S') =>
    ({ amount, currency, category, entity, month, plMonth, source });
  const r = buildReport('2026-10', [
    line(1000, 'GBP', 'Sales Revenue', 'business', '2026-10'), // 4,000
    line(-500, 'ILS', 'Rent & Office', 'business', '2026-10'),
    line(-2000, 'ILS', 'Staff & Salaries', 'business', '2026-11', '2026-10'), // paid in Nov for Oct
    line(-700, 'ILS', 'Suppliers & Materials', 'business', '2026-10', '2026-09'), // paid in Oct for Sep
    line(-3000, 'ILS', '', 'transfer', '2026-10'),
    line(-900, 'ILS', '', 'personal', '2026-10'),
  ], rates);
  assert.equal(r.totalIncome, 4000);
  assert.equal(r.totalCosts, 2500);
  assert.equal(r.profit, 1500);
  assert.equal(r.movedIn, 1);
  assert.equal(r.movedOut, 1);
  const transfer = r.byEntity.find(e => e.entity === 'transfer')!;
  assert.equal(transfer.outILS, 3000);
  // Cash view covers what was paid in October only: the November payroll line is not in it.
  assert.equal(r.byEntity.reduce((s, e) => s + e.count, 0), 5);
});

test('rules: match, never overwrite a set category or an already-tagged entity', () => {
  const rules = [
    { keyword: 'wise', minAmount: null, maxAmount: null, category: '', entity: 'transfer' },
    { keyword: 'rent', minAmount: null, maxAmount: null, category: 'Rent & Office', entity: '' },
  ];
  const r = matchRule(rules, { description: 'WISE ACC transfers', amount: -500 })!;
  assert.deepEqual(ruleChanges(r, { category: '', entity: 'business' }), { entity: 'transfer' });
  assert.deepEqual(ruleChanges(r, { category: '', entity: 'personal' }), {});
  const r2 = matchRule(rules, { description: 'Kitchen RENT', amount: -4000 })!;
  assert.deepEqual(ruleChanges(r2, { category: 'Other', entity: 'business' }), {});
  assert.equal(matchRule(rules, { description: 'groceries', amount: -1 }), undefined);
});

test('rules: bulk lines are parsed and bad lines reported', () => {
  const { rules, errors } = parseRuleLines(
    'keyword, category, entity\nStripe, Sales Revenue,\nwise, , transfer\nfoo, , nonsense\nbar',
    ['business', 'amf', 'personal', 'transfer'],
  );
  assert.equal(rules.length, 2);
  assert.deepEqual(rules[0], { keyword: 'stripe', category: 'Sales Revenue', entity: '' });
  assert.equal(errors.length, 2);
});

console.log(`\n${passed} checks passed`);

export const GROUPS = [
  { code: '2.14', name: 'Social Security', color: '#456f5c' },
  { code: '2.1', name: 'National Defense', color: '#b06548' },
  { code: '2.12', name: 'Medicare', color: '#758e75' },
  { code: '2.11', name: 'Health', color: '#a18b61' },
  { code: '2.18', name: 'Net Interest', color: '#826e78' },
  { code: 'other', name: 'All Other Net Spending', color: '#a0aaa0' },
];

// Accept only the September 2026 snapshot, checking unique codes and totals.
export function prepareSpending(rows) {
  const map = new Map();
  for (const row of rows.filter(r => r['Record Date'] === '2026-09-30')) {
    const code = row['Sequence Number Code'];
    if (map.has(code)) throw new Error(`Duplicate sequence ${code}`);
    const type = row['Data Type Code'];
    if (type === 'S') continue;
    const raw = row['Current FYTD Receipt or Outlay Amount'];
    if (!/^-?\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error(`Invalid value ${code}`);
    map.set(code, { code, name: row['Classification Description'], amount: Number(raw), type });
  }
  for (const code of ['1.8', ...Array.from({length: 20}, (_, i) => `2.${i+1}`)]) {
    if (!map.has(code)) throw new Error(`Missing ${code}`);
    if (map.get(code).type !== (code === '1.8' || code === '2.20' ? 'T' : 'D')) throw new Error(`Invalid type ${code}`);
  }
  const total = map.get('2.20').amount, receipts = map.get('1.8').amount;
  if (!(total > 0 && receipts > 0)) throw new Error('Invalid totals');
  const functions = Array.from({length: 19}, (_, i) => map.get(`2.${i+1}`));
  const sum = functions.reduce((a, b) => a + b.amount, 0);
  if (Math.abs(sum - total) > .1) throw new Error('Outlay components do not reconcile');
  const groups = GROUPS.map(group => ({...group, amount: group.code === 'other' ? total - GROUPS.filter(g => g.code !== 'other').reduce((s, g) => s + map.get(g.code).amount, 0) : map.get(group.code).amount}));
  if (Math.abs(groups.reduce((s, g) => s + g.amount, 0) - total) > .1) throw new Error('Spending groups do not reconcile');
  return { total, receipts, functions, groups, per100: 100 * total / receipts };
}

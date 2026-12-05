// Exploratory analysis of Treasury Table 9 September fiscal-year-to-date records.
// Run: node scripts/EDA.js [path/to/csv]
const fs = require('node:fs');
const path = require('node:path');
const input = process.argv[2] || path.join(__dirname, '../data/MTS_fiscal_data.csv');
const text = fs.readFileSync(input, 'utf8').replace(/^\uFEFF/, '');
function parseCsv(s) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('Unclosed quoted field');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const headers = rows.shift();
  return rows.map((values, i) => {
    if (values.length !== headers.length) throw new Error(`Invalid column count on row ${i + 2}`);
    return Object.fromEntries(headers.map((h, j) => [h, values[j]]));
  });
}
const rows = parseCsv(text);
const field = 'Current FYTD Receipt or Outlay Amount';
const annual = new Map();
for (const row of rows.filter(r => r['Record Date'].endsWith('-09-30'))) {
  const year = Number(row['Fiscal Year']);
  if (!annual.has(year)) annual.set(year, new Map());
  const code = row['Sequence Number Code'];
  if (annual.get(year).has(code)) throw new Error(`Duplicate ${year} ${code}`);
  annual.get(year).set(code, row);
}
const years = [...annual.keys()].sort((a, b) => a - b);
function value(year, code) {
  const row = annual.get(year)?.get(code);
  if (!row || !/^-?\d+(\.\d{1,2})?$/.test(row[field])) throw new Error(`Missing or invalid value ${year} ${code}`);
  return Number(row[field]);
}
const receiptCodes = ['1.1','1.2','1.3.1','1.3.2','1.3.3','1.4','1.5','1.6','1.7'];
const outlayCodes = Array.from({length: 19}, (_, i) => `2.${i + 1}`);
const trillion = n => (n / 1e12).toFixed(3);
const billion = n => (n / 1e9).toFixed(1);
const pct = n => n.toFixed(1) + '%';
const fmt = n => n.toFixed(2);
const table = (header, body) => [header, header.map(() => '---'), ...body].map(r => '| ' + r.join(' | ') + ' |').join('\n');
function label(year, code) { return annual.get(year).get(code)['Classification Description']; }
function categoryTable(codes, base, latest, totalCode) {
  return table(['Category', `FY${latest} ($bn)`, `FY${latest} share`, `FY${base}–FY${latest} change ($bn)`, 'Change in share (pp)'],
    codes.map(code => {
      const a = value(base, code), b = value(latest, code);
      const oldShare = 100 * a / value(base, totalCode), newShare = 100 * b / value(latest, totalCode);
      return { code, b, cells: [label(latest, code), billion(b), pct(newShare), billion(b - a), (newShare - oldShare).toFixed(1)] };
    }).sort((a,b) => b.b - a.b).map(x => x.cells));
}
const base = 2016, latest = 2026;
if (!annual.has(base) || !annual.has(latest)) throw new Error('Expected FY2016 and FY2026 snapshots');
const annualRows = years.map(year => {
  const r = value(year, '1.8'), o = value(year, '2.20');
  return [year, trillion(r), trillion(o), trillion(o-r), fmt(100*o/r), pct(100*(o-r)/o)];
});
const r0 = value(base,'1.8'), r1 = value(latest,'1.8'), o0 = value(base,'2.20'), o1 = value(latest,'2.20');
const annualDeficits = years.map(y => ({year:y, deficit:value(y,'2.20')-value(y,'1.8')})).sort((a,b) => b.deficit-a.deficit);
const social = year => ['1.3.1','1.3.2','1.3.3'].reduce((sum,code) => sum + value(year,code),0);
const annualOutput = table(['Fiscal year','Receipts ($tn)','Net outlays ($tn)','Deficit ($tn)','Outlays per $100 receipts','Gap / net outlays'], annualRows);
const report = `# FiscalFlow exploratory data analysis\n\nGenerated with \`node scripts/EDA.js\` from the local Treasury Table 9 CSV. Run \`node scripts/validate-data.js\` first. Amounts are nominal US dollars; FY values use September current FYTD. Changes compare FY2016 with FY2026 unless noted. Figures are rounded for display, so displayed values may not sum exactly. FY2015 has a valid annual snapshot but incomplete monthly coverage.\n\n## Annual totals\n\n${annualOutput}\n\nReceipts increased ${pct(100*(r1/r0-1))} and net outlays increased ${pct(100*(o1/o0-1))} from FY${base} to FY${latest}. Every annual observation in this file is a deficit. The largest nominal deficit in the available annual snapshots is FY${annualDeficits[0].year} ($${trillion(annualDeficits[0].deficit)} trillion). These are descriptive comparisons, not inflation-adjusted or causal claims.\n\n## Revenue details\n\nShares use total receipts as the denominator. The social insurance header is excluded; its three child rows appear separately. Combined, those three rows are $${billion(social(latest))} billion, or ${pct(100*social(latest)/r1)} of FY${latest} receipts.\n\n${categoryTable(receiptCodes, base, latest, '1.8')}\n\n## Spending details\n\nShares use **net** outlays as the denominator. Negative entries are offsets: positive shares can sum to more than 100%, and these signed amounts must not be shown as negative areas or widths. Treasury functions are broad accounting categories.\n\n${categoryTable(outlayCodes, base, latest, '2.20')}\n\n## Candidate annotations and narrative\n\n1. **Start with sources:** In FY2026, individual income taxes supplied ${pct(100*value(2026,'1.1')/r1)} of receipts. The three social insurance and retirement receipt categories together supplied ${pct(100*social(2026)/r1)}. This supports a progressive reveal of the two largest sources.\n2. **Ask before revealing spending:** Social Security was the largest FY2026 spending function at $${trillion(value(2026,'2.14'))} trillion, ${pct(100*value(2026,'2.14')/o1)} of net outlays. Show all functions with signed bars and label offsets.\n3. **Reveal the gap:** FY2026 receipts were $${trillion(r1)} trillion and net outlays were $${trillion(o1)} trillion, a $${trillion(o1-r1)} trillion deficit. For every $100 collected, the government spent $${fmt(100*o1/r1)}. The gap equals ${pct(100*(o1-r1)/o1)} of net outlays. These are aggregate ratios, not earmarked taxpayer dollars.\n4. **Put the twist in context:** FY${annualDeficits[0].year} had the largest nominal annual deficit in FY${years[0]}–FY${years.at(-1)} at $${trillion(annualDeficits[0].deficit)} trillion. A time chart can show that FY2026 was not the period's maximum without asserting why the earlier gap widened.\n5. **End with a challenge:** Give readers a clearly hypothetical, static calculator that changes selected category amounts and recomputes the gap. Include baseline, reset, and a note that it omits behavioral, economic and legal effects.\n\n## Interpretation limits\n\nFY2016–FY2026 nominal dollar changes mix price-level and population changes with other factors. This dataset alone cannot explain causes, indicate the effect of a policy, or identify the ultimate beneficiaries of each dollar. Revenue and spending categories are not earmarked flows. Fiscal years run October–September. For monthly analysis, use current-month values; do not sum FYTD values. See [data validation](DATA_VALIDATION.md) for the reconciliation and coverage checks.\n`;
const output = path.join(__dirname, '../docs/EDA.md');
fs.writeFileSync(output, report);
console.log(`Wrote ${output}\n\n${annualOutput}`);

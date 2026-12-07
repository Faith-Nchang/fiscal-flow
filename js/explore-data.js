// Annual Table 9 values are fiscal-year-to-date snapshots, never monthly sums.
const FIELD = 'Current FYTD Receipt or Outlay Amount';
const REVENUE = [
  { code: '1.1', name: 'Individual income taxes', codes: ['1.1'] },
  { code: '1.2', name: 'Corporate income taxes', codes: ['1.2'] },
  { code: 'social', name: 'Social insurance and retirement', codes: ['1.3.1', '1.3.2', '1.3.3'] },
  { code: '1.4', name: 'Excise taxes', codes: ['1.4'] },
  { code: '1.5', name: 'Estate and gift taxes', codes: ['1.5'] },
  { code: '1.6', name: 'Customs duties', codes: ['1.6'] },
  { code: '1.7', name: 'Miscellaneous receipts', codes: ['1.7'] },
];

export function prepareExplorer(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2016 || year > 2026 || row['Record Date'] !== `${year}-09-30` || row['Data Type Code'] === 'S') continue;
    if (!grouped.has(year)) grouped.set(year, new Map());
    const map = grouped.get(year), code = row['Sequence Number Code'], raw = row[FIELD];
    if (map.has(code) || !/^-?\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error(`Invalid annual record ${year} ${code}`);
    map.set(code, { amount: Number(raw), name: row['Classification Description'], type: row['Data Type Code'] });
  }
  const years = [...grouped.keys()].sort((a,b) => a-b);
  const spendCodes = Array.from({length: 19}, (_, i) => `2.${i+1}`);
  const receiptCodes = REVENUE.flatMap(item => item.codes);
  if (!years.length) throw new Error('No complete annual records');
  const series = years.map(year => {
    const records = grouped.get(year), required = ['1.8', '2.20', ...spendCodes, ...receiptCodes];
    if (required.some(code => !records.has(code))) throw new Error(`Incomplete FY${year}`);
    if (records.get('1.8').type !== 'T' || records.get('2.20').type !== 'T' || [...spendCodes, ...receiptCodes].some(code => records.get(code).type !== 'D')) throw new Error(`Invalid FY${year} row types`);
    const receipts = records.get('1.8').amount, outlays = records.get('2.20').amount;
    if (receipts <= 0 || outlays <= 0) throw new Error(`Invalid FY${year} totals`);
    if (Math.abs(receiptCodes.reduce((s, c) => s + records.get(c).amount, 0) - receipts) > .1 || Math.abs(spendCodes.reduce((s, c) => s + records.get(c).amount, 0) - outlays) > .1) throw new Error(`FY${year} does not reconcile`);
    return { year, receipts, outlays, balance: receipts - outlays, spending: Object.fromEntries(spendCodes.map(code => [code, records.get(code).amount])), revenue: Object.fromEntries(REVENUE.map(item => [item.code, item.codes.reduce((s, c) => s + records.get(c).amount, 0)])) };
  });
  const latest = grouped.get(years.at(-1));
  return { years, series, revenue: REVENUE.map(({code, name}) => ({code, name})), spending: spendCodes.map(code => ({code, name: latest.get(code).name})) };
}

export function getExplorerView(model, state) {
  const years = model.series.filter(item => item.year >= state.from && item.year <= state.to);
  if (!years.length) throw new Error('No data in the selected range');
  if (state.mode === 'deficit') {
    const worst = years.reduce((a,b) => b.balance < a.balance ? b : a);
    const note = worst.balance < 0 ? `FY${worst.year} had the largest deficit: ${displayValue(-worst.balance, 'money')}.` : worst.balance === 0 ? `FY${worst.year} was balanced; no year in this period had a deficit.` : `There was no deficit in this period. FY${worst.year} had the smallest surplus: ${displayValue(worst.balance, 'money')}.`;
    return { years, points: years.map(r => ({year:r.year, values:[r.balance]})), note, annotation: {year:worst.year, value:worst.balance}, names:['Budget balance'], unit:'money' };
  }
  const categories = state.mode === 'spending' ? model.spending : model.revenue;
  const codes = state.mode === 'spending' ? [state.first, state.second] : [state.source];
  if (new Set(codes).size !== codes.length || codes.some(code => !categories.some(item => item.code === code))) throw new Error('Choose valid distinct categories');
  const names = codes.map(code => categories.find(item => item.code === code).name);
  const points = years.map(row => ({year:row.year, values:codes.map(code => { const amount = row[state.mode === 'spending' ? 'spending' : 'revenue'][code]; return state.unit === 'share' ? amount / (state.mode === 'spending' ? row.outlays : row.receipts) * 100 : amount; })}));
  const first = points[0], last = points.at(-1), unit = state.unit;
  if (state.mode === 'revenue') {
    const change = last.values[0] - first.values[0];
    const note = first.year === last.year ? `In FY${first.year}, ${names[0]} was ${displayValue(first.values[0], unit)}${unit === 'share' ? ' of receipts' : ''}.` : `${names[0]} ${change > 0 ? 'increased' : change < 0 ? 'decreased' : 'was unchanged'} from ${displayValue(first.values[0], unit)} in FY${first.year} to ${displayValue(last.values[0], unit)} in FY${last.year}${change ? `, a change of ${unit === 'share' ? `${Math.abs(change).toFixed(2)} percentage points` : displayValue(Math.abs(change), unit)}` : ''}.`;
    return {years, points, note, names, unit, annotation:{year:last.year,value:last.values[0]}};
  }
  let previous = 0, reversal = null;
  for (const point of points) { const sign = Math.sign(point.values[0]-point.values[1]); if (sign && previous && sign !== previous) { reversal = {point, sign}; break; } if (sign) previous = sign; }
  const gap = last.values[0] - last.values[1], leader = gap > 0 ? names[0] : names[1];
  const note = reversal ? `The first observed reversal is FY${reversal.point.year}, when ${reversal.sign > 0 ? names[0] : names[1]} moved ahead.` : gap === 0 ? `${names[0]} and ${names[1]} were equal in FY${last.year}${points.length > 1 ? '; no order reversal was observed' : ''}.` : `${leader} ${points.length === 1 ? 'was higher' : 'led or tied throughout'}; the FY${last.year} gap was ${unit === 'share' ? `${Math.abs(gap).toFixed(2)} percentage points` : displayValue(Math.abs(gap), unit)}.`;
  const point = reversal?.point || last;
  return {years, points, note, names, unit, annotation:{year:point.year,value:point.values[reversal ? (reversal.sign > 0 ? 0 : 1) : (gap >= 0 ? 0 : 1)]}};
}

export function displayValue(value, unit) {
  if (unit === 'share') return `${value.toFixed(2)}%`;
  const sign = value < 0 ? '−' : '', n = Math.abs(value);
  return n >= 1e12 ? `${sign}$${(n/1e12).toFixed(2)}T` : `${sign}$${(n/1e9).toFixed(1)}B`;
}

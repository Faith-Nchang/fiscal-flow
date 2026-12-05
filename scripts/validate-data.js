// Validate the downloaded Treasury Table 9 snapshot using exact integer cents.
const fs = require('node:fs');
const path = require('node:path');
const file = process.argv[2] || path.join(__dirname, '..', 'data', 'MTS_fiscal_data.csv');
const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
// RFC 4180-style parser, including quoted commas, quotes and line breaks.
function parseCsv(input) {
  const records = []; let record = [], field = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { record.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && input[i + 1] === '\n') i++;
      record.push(field); records.push(record); record = []; field = '';
    } else field += c;
  }
  if (quoted) throw new Error('Unclosed quoted CSV field');
  if (field || record.length) { record.push(field); records.push(record); }
  return records;
}
const records = parseCsv(text);
const headers = records.shift();
if (!headers || new Set(headers).size !== headers.length) throw new Error('Missing or duplicate headers');
const rows = records.map((record, i) => {
  if (record.length !== headers.length) throw new Error(`Wrong column count on CSV row ${i + 2}`);
  return Object.fromEntries(headers.map((key, index) => [key, record[index]]));
});
const errors = [];
const expected = ['1','1.1','1.2','1.3','1.3.1','1.3.2','1.3.3','1.4','1.5','1.6','1.7','1.8','2', ...Array.from({length: 20}, (_, i) => `2.${i + 1}`)];
const fields = ['Current Month Receipt or Outlay Amount', 'Current FYTD Receipt or Outlay Amount', 'Prior FYTD Receipt or Outlay Amount'];
const groups = new Map();
for (const row of rows) {
  const date = row['Record Date'];
  if (!groups.has(date)) groups.set(date, []);
  groups.get(date).push(row);
}
function cents(value) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error(`Invalid dollar amount: ${value}`);
  const amount = BigInt(match[2]) * 100n + BigInt((match[3] || '').padEnd(2, '0'));
  return match[1] ? -amount : amount;
}
let maxDiff = 0n, previous, negative = new Map();
const dates = [...groups.keys()].sort();
for (const date of dates) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) { errors.push(`Invalid date: ${date}`); continue; }
  const [, y, m, d] = match, year = Number(y), month = Number(m), day = Number(d);
  if (month < 1 || month > 12 || day !== new Date(Date.UTC(year, month, 0)).getUTCDate()) errors.push(`Not a month-end date: ${date}`);
  const index = year * 12 + month;
  if (previous !== undefined && index !== previous + 1) errors.push(`Missing or duplicate month before ${date}`);
  previous = index;
  const entries = groups.get(date), byCode = new Map();
  for (const row of entries) {
    const code = row['Sequence Number Code'];
    if (byCode.has(code)) errors.push(`Duplicate ${code} on ${date}`);
    byCode.set(code, row);
    if (Number(row['Fiscal Year']) !== year + (month >= 10 ? 1 : 0) || row['Table Number'] !== '9') errors.push(`Invalid fiscal year or table: ${date} ${code}`);
    const type = ['1','1.3','2'].includes(code) ? 'S' : ['1.8','2.20'].includes(code) ? 'T' : 'D';
    if (row['Data Type Code'] !== type) errors.push(`Unexpected row type: ${date} ${code}`);
    for (const field of fields) {
      if (type === 'S') { if (row[field] !== 'null') errors.push(`Header has value: ${date} ${code} ${field}`); continue; }
      try {
        const value = cents(row[field]);
        if (field === fields[0] && value < 0n) negative.set(code, (negative.get(code) || 0) + 1);
      } catch { errors.push(`Invalid amount: ${date} ${code} ${field}`); }
    }
  }
  if (entries.length !== expected.length) errors.push(`Wrong row count on ${date}: ${entries.length}`);
  for (const code of expected) if (!byCode.has(code)) errors.push(`Missing ${code} on ${date}`);
  if (byCode.size !== expected.length || expected.some(code => !byCode.has(code))) continue;
  for (const field of fields) for (const prefix of ['1','2']) {
    try {
      const total = cents(byCode.get(prefix === '1' ? '1.8' : '2.20')[field]);
      const sum = entries.filter(row => row['Data Type Code'] === 'D' && row['Sequence Number Code'].startsWith(`${prefix}.`)).reduce((a, row) => a + cents(row[field]), 0n);
      const diff = sum >= total ? sum - total : total - sum;
      if (diff > maxDiff) maxDiff = diff;
      if (diff > 5n) errors.push(`Reconciliation difference ${diff} cents on ${date} ${prefix} ${field}`);
    } catch { /* Invalid values are reported above. */ }
  }
}
console.log(`Rows: ${rows.length}; columns: ${headers.length}; months: ${dates.length}; range: ${dates[0]} to ${dates.at(-1)}`);
console.log(`Maximum absolute reconciliation difference: ${maxDiff} cents`);
console.log('Negative current-month detail rows by code: ' + [...negative].sort(([a], [b]) => a.localeCompare(b)).map(([code, count]) => `${code}=${count}`).join(', '));
for (const date of dates.filter(d => d.endsWith('-09-30'))) {
  const entries = groups.get(date);
  const receipt = cents(entries.find(row => row['Sequence Number Code'] === '1.8')[fields[1]]);
  const outlay = cents(entries.find(row => row['Sequence Number Code'] === '2.20')[fields[1]]);
  const dollars = value => `${value < 0n ? '-' : ''}${(value < 0n ? -value : value) / 100n}.${String((value < 0n ? -value : value) % 100n).padStart(2, '0')}`;
  console.log(`FY${date.slice(0, 4)}: receipts=${dollars(receipt)}; outlays=${dollars(outlay)}; deficit=${dollars(outlay - receipt)}; spending per 100=${(100 * Number(outlay) / Number(receipt)).toFixed(2)}`);
}
if (errors.length) { errors.forEach(error => console.error(`ERROR: ${error}`)); process.exitCode = 1; }
else console.log('PASS: All structural and reconciliation checks passed.');

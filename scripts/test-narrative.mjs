// Run with node scripts/test-narrative.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { largestDeficit, changeInShare } from '../js/narrative-insights.js';

const lines = fs.readFileSync(new URL('../data/MTS_fiscal_data.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
const parse = line => [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m => m[1].replaceAll('""', '"'));
const headers = parse(lines.shift());
const rows = lines.map(line => Object.fromEntries(parse(line).map((v, i) => [headers[i], v])));
const annual = new Map();
for (const row of rows) {
  if (!/^20(?:1[6-9]|2[0-6])-09-30$/.test(row['Record Date'])) continue;
  const year = Number(row['Fiscal Year']);
  if (!annual.has(year)) annual.set(year, new Map());
  annual.get(year).set(row['Sequence Number Code'], Number(row['Current FYTD Receipt or Outlay Amount']));
}
const series = [...annual].map(([year, records]) => ({year, deficit: records.get('2.20') - records.get('1.8'), shares: {'2.18': 100 * records.get('2.18') / records.get('2.20')}})).sort((a,b) => a.year-b.year);
assert.equal(series.length, 11);
const peak = largestDeficit(series);
assert.equal(peak.year, 2020);
assert.ok(Math.abs(peak.deficit - 3131917248888.30) < 0.1);
const interest = changeInShare(series[0], series.at(-1), '2.18');
assert.ok(Math.abs(interest.start - 6.247) < .01);
assert.ok(Math.abs(interest.end - 14.221) < .01);
assert.ok(Math.abs(interest.difference - (interest.end - interest.start)) < 1e-10);
assert.throws(() => largestDeficit([]));
assert.throws(() => changeInShare(series[0], series.at(-1), 'missing'));
console.log('PASS: widest annual deficit and net-interest annotations match the Treasury snapshot');

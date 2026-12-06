import assert from 'node:assert/strict';
import fs from 'node:fs';
import { prepareGap } from '../js/deficit.js';

const lines = fs.readFileSync(new URL('../data/MTS_fiscal_data.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
const parse = line => [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(match => match[1].replaceAll('""', '"'));
const headers = parse(lines.shift());
const rows = lines.map(line => Object.fromEntries(parse(line).map((value, i) => [headers[i], value])));
const gap = prepareGap(rows);
assert.ok(Math.abs(gap.per100 - 136.87) < .02);
assert.ok(Math.abs(gap.deficit - (gap.outlays - gap.receipts)) < .001);
assert.ok(Math.abs(gap.gapPer100 - (gap.per100 - 100)) < 1e-10);
assert.throws(() => prepareGap([]));
const duplicate = rows.find(row => row['Record Date'] === '2026-09-30' && row['Sequence Number Code'] === '1.8');
assert.throws(() => prepareGap([...rows, duplicate]));
console.log('PASS: FY2026 gap calculations and missing/duplicate data handling');

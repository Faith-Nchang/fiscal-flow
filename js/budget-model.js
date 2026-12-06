import { buildFundingModel } from './sankey-data.js';

export const MIN_ADJUSTMENT = -100;
export const MAX_ADJUSTMENT = 100;
// A difference under $1 billion is described as approximately balanced.
export const BALANCE_TOLERANCE = 1e9;

const revenueGroups = [
  ['income', 'Individual income taxes', ['income']],
  ['corporate', 'Corporate income taxes', ['corporate']],
  ['social', 'Social insurance and retirement', ['social']],
  ['customs', 'Customs duties', ['customs']],
  ['excise', 'Excise taxes', ['excise']],
  ['other-revenue', 'Other receipts', ['misc', 'estate']],
];
const spendingGroups = [
  ['social-security', 'Social Security', '2.14'],
  ['medicare', 'Medicare', '2.12'],
  ['health', 'Health', '2.11'],
  ['defense', 'National Defense', '2.1'],
  ['income-security', 'Income Security', '2.13'],
  ['veterans', 'Veterans Benefits and Services', '2.15'],
  ['education', 'Education, Training, Employment, and Social Services', '2.10'],
];

export function prepareBudget(rows) {
  const source = buildFundingModel(rows);
  // Negative receipt components are fixed, so no slider can invert an offset.
  const revenue = revenueGroups.map(([id, name, ids]) => ({ id, name, kind: 'revenue', baseline: source.sources.filter(s => ids.includes(s.id)).flatMap(s => s.components).reduce((sum, c) => sum + Math.max(0, c.value), 0) }));
  const namedCodes = new Set(spendingGroups.map(([, , code]) => code));
  const spending = spendingGroups.map(([id, name, code]) => {
    const item = source.functions.find(f => f.code === code);
    if (!item || item.amount < 0) throw new Error(`Invalid adjustable spending category ${code}`);
    return { id, name, kind: 'spending', baseline: item.amount };
  });
  spending.push({ id: 'other-spending', name: 'Other adjustable spending', kind: 'spending', baseline: source.functions.filter(f => f.amount > 0 && f.code !== '2.18' && !namedCodes.has(f.code)).reduce((sum, f) => sum + f.amount, 0) });
  const fixedInterest = source.functions.find(f => f.code === '2.18')?.amount;
  const spendingOffsets = source.functions.filter(f => f.amount < 0).reduce((s, f) => s + f.amount, 0);
  const receiptOffsets = source.negativeReceipts.reduce((s, f) => s + f.value, 0);
  const sum = list => list.reduce((s, item) => s + item.baseline, 0);
  if (!Number.isFinite(fixedInterest) || fixedInterest < 0 || Math.abs(sum(revenue) + receiptOffsets - source.receipts) > .1 || Math.abs(sum(spending) + fixedInterest + spendingOffsets - source.total) > .1) throw new Error('Budget categories do not reconcile');
  if ([...revenue, ...spending].some(item => !Number.isFinite(item.baseline) || item.baseline < 0)) throw new Error('Invalid adjustable amount');
  return { revenue, spending, receipts: source.receipts, outlays: source.total, deficit: source.total - source.receipts, fixedInterest, spendingOffsets, receiptOffsets };
}

export function emptyAdjustments() { return {}; }
export function setAdjustment(state, id, value, model) {
  if (![...model.revenue, ...model.spending].some(item => item.id === id)) throw new Error('Unknown category');
  if (typeof value !== 'number' || !Number.isInteger(value) || value < MIN_ADJUSTMENT || value > MAX_ADJUSTMENT) throw new Error('Adjustment must be a whole percentage from −100 to +100');
  return { ...state, [id]: value };
}
export function calculateBudget(model, adjustments = {}) {
  const categories = [...model.revenue, ...model.spending];
  for (const [id, value] of Object.entries(adjustments)) setAdjustment({}, id, value, model);
  const changes = categories.map(item => {
    const percent = adjustments[item.id] ?? 0;
    const change = item.baseline * percent / 100;
    return { ...item, percent, change, adjusted: item.baseline + change, contribution: item.kind === 'revenue' ? change : -change };
  });
  const revenueChange = changes.filter(c => c.kind === 'revenue').reduce((sum, c) => sum + c.change, 0);
  const spendingChange = changes.filter(c => c.kind === 'spending').reduce((sum, c) => sum + c.change, 0);
  const receipts = model.receipts + revenueChange, outlays = model.outlays + spendingChange;
  const deficit = outlays - receipts, improvement = model.deficit - deficit;
  return { changes, receipts, outlays, deficit, improvement, revenueChange, spendingChange, percentClosed: improvement / model.deficit * 100, status: Math.abs(deficit) < BALANCE_TOLERANCE ? 'balanced' : deficit > 0 ? 'deficit' : 'surplus' };
}

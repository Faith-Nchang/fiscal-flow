// A positive contribution improves the balance; a negative one worsens it.
export const formatMagnitude = value => {
  const amount = Math.abs(value);
  return amount >= 1e12 ? `$${(amount / 1e12).toFixed(2)} trillion` : `$${(amount / 1e9).toLocaleString('en-US', { maximumFractionDigits: 1 })} billion`;
};
export const formatImpact = value => `${value < 0 ? '−' : value > 0 ? '+' : ''}$${(Math.abs(value) / 1e9).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}B`;
export const formatAxis = value => {
  const amount = Math.abs(value);
  const number = amount >= 1e12 ? amount / 1e12 : amount / 1e9;
  return `${value < 0 ? '−' : ''}$${Number(number.toPrecision(3)).toLocaleString('en-US')}${amount >= 1e12 ? 'T' : 'B'}`;
};
export function actionLabel(item) {
  const verb = item.percent < 0 ? (item.kind === 'spending' ? 'Cut' : 'Decreased') : 'Increased';
  const name = item.name.charAt(0).toLowerCase() + item.name.slice(1);
  const target = item.kind === 'spending' && item.id !== 'other-spending' ? `${name} spending` : item.kind === 'revenue' && !/receipts$/i.test(name) ? `${name} receipts` : name;
  return `${verb} ${target} by ${Math.abs(item.percent)}%`;
}
export function describeResults(model, result) {
  const changes = result.changes.filter(item => item.percent !== 0).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution) || a.name.localeCompare(b.name));
  const contributionSum = changes.reduce((sum, item) => sum + item.contribution, 0);
  if (Math.abs(contributionSum - result.improvement) > .1) throw new Error('Budget contributions do not reconcile with the change in balance');
  let headline;
  if (!changes.length) headline = 'Start with the FY2026 budget.';
  else if (result.status === 'balanced') headline = 'Your budget is approximately balanced.';
  else if (result.status === 'surplus') headline = `You closed the deficit and created a ${formatMagnitude(-result.deficit)} surplus.`;
  else if (result.improvement > 0) headline = `You narrowed the deficit by ${formatMagnitude(result.improvement)}.`;
  else if (result.improvement < 0) headline = `You widened the deficit by ${formatMagnitude(-result.improvement)}.`;
  else headline = 'Your changes left the deficit unchanged.';
  const balance = result.status === 'balanced' ? `approximately balanced (${formatMagnitude(Math.abs(result.deficit))} ${result.deficit < 0 ? 'surplus' : 'deficit'})` : `${formatMagnitude(Math.abs(result.deficit))} ${result.status}`;
  const closing = changes.filter(item => item.contribution > 0).sort((a,b) => b.contribution - a.contribution)[0];
  const widening = changes.filter(item => item.contribution < 0).sort((a,b) => a.contribution - b.contribution)[0];
  const describe = (item, direction) => `Your choice to ${actionLabel(item).toLowerCase()} ${direction} the gap by ${formatMagnitude(item.contribution)}`;
  let tradeoff = 'Adjust the budget to see which choices make the biggest difference.';
  if (closing && widening) tradeoff = `${describe(closing, 'closed')}, while your choice to ${actionLabel(widening).toLowerCase()} widened it by ${formatMagnitude(widening.contribution)}.`;
  else if (closing || widening) tradeoff = `${describe(closing || widening, closing ? 'closed' : 'widened')}.`;
  return { headline, balance, tradeoff, changes, contributionSum };
}

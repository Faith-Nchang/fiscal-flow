// Pure calculations for narrative annotations. Inputs come from validated series.
export function largestDeficit(series) {
  if (!series.length || series.some(item => !Number.isFinite(item.deficit))) throw new Error('Invalid deficit series');
  return series.reduce((best, item) => item.deficit > best.deficit ? item : best);
}

export function changeInShare(first, last, code) {
  const start = first.shares[code], end = last.shares[code];
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw new Error('Invalid share series');
  return { start, end, difference: end - start };
}

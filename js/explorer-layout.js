// Keep directly labeled line endpoints inside the plot and separate their text.
export function wrapExplorerLabel(name, maxCharacters = 22) {
  const lines = [];
  for (const word of name.split(' ')) {
    if (!lines.length || `${lines.at(-1)} ${word}`.length > maxCharacters) lines.push(word);
    else lines[lines.length - 1] += ` ${word}`;
  }
  return lines;
}
export function positionExplorerLabels(labels, height) {
  const gap = 8;
  const positioned = labels.map(label => ({ ...label, height: (label.lines.length + 1) * 13 + 4 }))
    .sort((a, b) => a.pointY - b.pointY || a.index - b.index);
  for (let i = 0; i < positioned.length; i++) {
    const label = positioned[i];
    const desired = Math.max(0, Math.min(height - label.height, label.pointY - label.height / 2));
    label.top = i ? Math.max(desired, positioned[i-1].top + positioned[i-1].height + gap) : desired;
  }
  for (let i = positioned.length - 1; i >= 0; i--) {
    const label = positioned[i];
    const limit = i === positioned.length - 1 ? height - label.height : positioned[i+1].top - label.height - gap;
    label.top = Math.max(0, Math.min(label.top, limit));
  }
  return positioned.sort((a,b) => a.index - b.index);
}

import { prepareBudget, calculateBudget, emptyAdjustments, setAdjustment, MIN_ADJUSTMENT, MAX_ADJUSTMENT } from './budget-model.js';
import { actionLabel, describeResults, formatAxis, formatImpact, formatMagnitude } from './budget-results.js';

const money = value => `${value < 0 ? '−' : ''}$${Math.abs(value) >= 1e12 ? `${(Math.abs(value) / 1e12).toFixed(2)}T` : `${(Math.abs(value) / 1e9).toFixed(1)}B`}`;
const changeMoney = value => `${value < 0 ? '−' : value > 0 ? '+' : ''}$${(Math.abs(value) / 1e9).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}B`;
const percent = value => `${value > 0 ? '+' : ''}${value}%`;

export async function initBudgetSimulator() {
  const root = document.querySelector('#budget-simulator');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const model = prepareBudget(await d3.csv('data/MTS_fiscal_data.csv'));
    let adjustments = emptyAdjustments(), showAllChanges = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    root.innerHTML = `<div class="budget-baseline"><span>THE ACTUAL FY2026 BASELINE</span><dl><div><dt>Receipts</dt><dd>${money(model.receipts)}</dd></div><div><dt>Net outlays</dt><dd>${money(model.outlays)}</dd></div><div><dt>Deficit</dt><dd>${money(model.deficit)}</dd></div></dl><p>Before any changes · nominal dollars</p></div>
      <div class="budget-heading"><div><p class="eyebrow">A budget experiment</p><h3>Can you balance the federal budget?</h3><p>Change the amounts below and watch the gap respond. Adjustments are to receipts and outlays, not statutory tax rates.</p></div><button type="button" class="budget-reset-all">Reset all changes ↺</button></div>
      <div class="budget-mobile-status" aria-hidden="true"></div><div class="budget-layout"><div class="budget-controls"><div class="budget-group" data-group="revenue"><div class="budget-group-heading"><span>01 / REVENUE</span><h4>Change what comes in.</h4><p>Adjust the amount collected from each source.</p></div><div class="budget-rows"></div></div><div class="budget-group" data-group="spending"><div class="budget-group-heading"><span>02 / SPENDING</span><h4>Change what goes out.</h4><p>Adjust spending for each function.</p></div><div class="budget-rows"></div></div><details class="budget-fixed"><summary>What stays fixed?</summary><p>Net interest: ${money(model.fixedInterest)}. Negative spending offsets: ${money(model.spendingOffsets)}. These offsets remain in net outlays and are not treated as adjustable spending.${model.receiptOffsets ? ` Negative receipt adjustments of ${money(model.receiptOffsets)} also remain fixed.` : ''}</p><p>Other adjustable spending combines the remaining positive spending functions. Other receipts combine miscellaneous and estate and gift taxes.</p></details></div>
      <aside class="budget-visual" aria-label="Your hypothetical budget"><div class="budget-visual-head"><span>THE LIVING BUDGET</span><span>FY2026 → HYPOTHETICAL</span></div><h4>The gap, in motion.</h4><p class="budget-visual-intro">See how your choices change the distance between what comes in and what goes out.</p><div class="budget-chart-key" aria-hidden="true"><span><i class="budget-key-revenue"></i> Hypothetical revenue</span><span><i class="budget-key-spending"></i> Hypothetical spending</span><span><i class="budget-key-reference"></i> Actual FY2026</span></div><div class="budget-chart"></div><p class="budget-chart-caption">Both bars use the same scale, starting at zero.</p><div class="budget-result" aria-live="polite" aria-atomic="true"></div><div class="budget-progress-label"><span>ORIGINAL DEFICIT CLOSED</span><strong></strong></div><div class="budget-progress" aria-hidden="true"><span></span></div><p class="budget-feedback"></p><p class="budget-fixed-summary">Net interest and negative offsets remain fixed.</p></aside></div>
      <section class="budget-contributions" aria-labelledby="budget-changes-title"><p class="eyebrow">The effect of your choices</p><div class="budget-impact-summary"><h3 id="budget-changes-title" class="budget-impact-overall"></h3><p class="budget-balance-comparison"></p><p class="budget-impact-breakdown"></p></div><div class="budget-contribution-display" hidden><div class="budget-chart-heading"><h4>Which choices mattered most?</h4><p>Ranked by the size of their effect on the original deficit.</p></div><div class="budget-contribution-axis" aria-hidden="true"><span class="budget-axis-title">IMPACT ON THE DEFICIT</span><div class="budget-axis-scale"><span data-axis-min></span><span>$0</span><span data-axis-max></span></div></div><div class="budget-contribution-directions" aria-hidden="true"><span>← Widens the gap</span><span>Closes the gap →</span></div><div id="budget-contribution-chart" class="budget-contribution-chart" role="list" aria-label="Adjustments ranked by size of impact on the deficit"></div><button type="button" class="budget-show-all" aria-controls="budget-contribution-chart" aria-expanded="false" hidden></button><p class="budget-contribution-note">All bars share one scale. Positive values reduce the deficit; negative values increase it.</p></div></section>
      <p class="budget-method">This simulation illustrates simplified budget arithmetic using FY2026 Treasury data. It does not model economic behavior, statutory constraints, policy consequences, changes in debt servicing, or long-term fiscal effects. Adjustments range from −100% to +100% in whole percentage points; this range does not imply feasibility. “Approximately balanced” means a difference of less than $1 billion. Amounts are nominal.</p><p class="budget-source">Baseline: September FY2026 fiscal-year-to-date totals · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury, Monthly Treasury Statement Table 9 ↗</a><br>Simulator inspiration: <a href="https://www.crfb.org/debtfixer">Debt Fixer, Committee for a Responsible Federal Budget ↗</a></p><p class="budget-reflection">Balancing the numbers is one thing. <em>Balancing the priorities behind them is another.</em></p><a class="inline-link" href="#explore">Follow your own questions →</a>`;
    const all = [...model.revenue, ...model.spending];
    for (const item of all) {
      const row = document.createElement('div'); row.className = 'budget-control'; row.dataset.id = item.id;
      row.innerHTML = `<div class="budget-control-head"><label for="budget-${item.id}">${item.name}</label><button type="button" class="budget-reset-one" aria-label="Reset ${item.name}">Reset ↺</button></div><p class="budget-control-baseline">FY2026 actual <strong>${money(item.baseline)}</strong></p><div class="budget-inputs"><div class="budget-range-wrap"><input id="budget-${item.id}" type="range" min="${MIN_ADJUSTMENT}" max="${MAX_ADJUSTMENT}" value="0" step="1" aria-label="${item.name} percentage adjustment"><div class="budget-range-labels" aria-hidden="true"><span>−100%</span><span>0</span><span>+100%</span></div></div><label class="budget-number-label"><span class="sr-only">${item.name} percentage adjustment</span><input type="number" min="${MIN_ADJUSTMENT}" max="${MAX_ADJUSTMENT}" step="1" value="0" inputmode="numeric">%</label></div><div class="budget-control-values"><span>New amount <strong data-adjusted></strong></span><span data-change></span></div>`;
      root.querySelector(`[data-group="${item.kind}"] .budget-rows`).append(row);
    }
    const svg = d3.select(root.querySelector('.budget-chart')).append('svg').attr('viewBox', '0 0 600 270').attr('role', 'img');
    const plot = svg.append('g').attr('transform', 'translate(24,22)');
    const x = d3.scaleLinear().range([0, 530]);
    plot.append('line').attr('class', 'budget-zero').attr('y1', 18).attr('y2', 205);
    const labels = ['Revenue', 'Net spending'];
    const rows = plot.selectAll('.budget-bar-row').data(labels).join('g').attr('class', 'budget-bar-row').attr('transform', (_, i) => `translate(0,${i * 94})`);
    rows.append('text').attr('class', 'budget-svg-label').attr('y', 16).text(d => d.toUpperCase());
    rows.append('rect').attr('class', (_, i) => `budget-bar ${i ? 'is-spending' : 'is-revenue'}`).attr('y', 27).attr('height', 27);
    rows.append('line').attr('class', 'budget-reference').attr('y1', 21).attr('y2', 61);
    rows.append('text').attr('class', 'budget-svg-value').attr('y', 77);
    const gap = plot.append('g').attr('class', 'budget-gap');
    gap.append('path'); gap.append('text').attr('text-anchor', 'middle');
    const contrib = d3.select(root.querySelector('.budget-contribution-chart'));
    function render() {
      const result = calculateBudget(model, adjustments);
      for (const item of result.changes) {
        const row = root.querySelector(`[data-id="${item.id}"]`);
        row.querySelector('[type=range]').value = item.percent;
        const number = row.querySelector('[type=number]');
        if (document.activeElement !== number) number.value = item.percent;
        row.querySelector('[type=range]').setAttribute('aria-valuetext', `${percent(item.percent)}; ${money(item.adjusted)} hypothetical`);
        row.querySelector('[data-adjusted]').textContent = money(item.adjusted);
        row.querySelector('[data-change]').textContent = `${changeMoney(item.change)} from actual`;
        row.querySelector('.budget-reset-one').disabled = item.percent === 0;
      }
      root.querySelector('.budget-reset-all').disabled = !result.changes.some(c => c.percent !== 0);
      x.domain([0, Math.max(model.receipts, model.outlays, result.receipts, result.outlays) * 1.06]);
      const values = [result.receipts, result.outlays], originals = [model.receipts, model.outlays];
      rows.select('.budget-bar').interrupt().transition().duration(motion.matches ? 0 : 180).attr('width', (_, i) => x(values[i]));
      rows.select('.budget-reference').attr('x1', (_, i) => x(originals[i])).attr('x2', (_, i) => x(originals[i]));
      rows.select('.budget-svg-value').text((_, i) => `${money(values[i])}  (${changeMoney(values[i] - originals[i])} from actual)`);
      const start = x(Math.min(...values)), end = x(Math.max(...values));
      gap.select('path').attr('d', `M${start},214 v10 H${end} v-10`);
      gap.select('text').attr('x', Math.max(55, Math.min(475, (start + end) / 2))).attr('y', 243).text(result.status === 'surplus' ? 'SURPLUS' : result.status === 'balanced' ? 'NEAR BALANCE' : 'DEFICIT');
      svg.attr('aria-label', `Hypothetical revenue ${money(result.receipts)}, net spending ${money(result.outlays)}, ${result.status} ${money(Math.abs(result.deficit))}. Actual revenue ${money(model.receipts)} and spending ${money(model.outlays)}.`);
      const resultNode = root.querySelector('.budget-result');
      resultNode.innerHTML = result.status === 'balanced' ? `<span>APPROXIMATELY BALANCED</span><strong>The numbers now balance.</strong><p>Within $1 billion; mathematical balance does not imply practical feasibility.</p>` : `<span>HYPOTHETICAL ${result.status.toUpperCase()}</span><strong>${money(Math.abs(result.deficit))}</strong>`;
      root.querySelector('.budget-mobile-status').textContent = result.status === 'balanced' ? 'Approximately balanced · within $1B' : `Hypothetical ${result.status} · ${money(Math.abs(result.deficit))}`;
      root.querySelector('.budget-progress-label strong').textContent = `${result.percentClosed.toFixed(1)}%`;
      root.querySelector('.budget-progress span').style.width = `${Math.max(0, Math.min(100, result.percentClosed))}%`;
      root.querySelector('.budget-feedback').textContent = result.improvement > 0 ? `Your changes ${result.status === 'surplus' ? 'closed the original deficit and produced a surplus' : `reduced the original deficit by ${result.percentClosed.toFixed(1)}%`}.` : result.improvement < 0 ? `Your changes increased the original deficit by ${Math.abs(result.percentClosed).toFixed(1)}%.` : 'The hypothetical budget matches the actual FY2026 baseline.';
      const story = describeResults(model, result);
      const changed = story.changes;
      root.querySelector('.budget-contribution-display').hidden = !changed.length;
      root.querySelector('.budget-impact-overall').textContent = story.headline;
      root.querySelector('.budget-balance-comparison').textContent = `Original FY2026 deficit: ${formatMagnitude(model.deficit)} → Simulated balance: ${story.balance}`;
      root.querySelector('.budget-impact-breakdown').textContent = story.tradeoff;
      const showButton = root.querySelector('.budget-show-all');
      showButton.hidden = changed.length <= 5;
      showButton.setAttribute('aria-expanded', String(showAllChanges && changed.length > 5));
      showButton.textContent = showAllChanges ? 'Show the five largest changes' : `Show all ${changed.length} changes`;
      const extent = d3.scaleLinear().domain([0, Math.max(1, ...changed.map(c => Math.abs(c.contribution)))]).nice(4).domain()[1];
      root.querySelector('[data-axis-min]').textContent = formatAxis(-extent);
      root.querySelector('[data-axis-max]').textContent = formatAxis(extent);
      const items = contrib.selectAll('.budget-contribution').data(showAllChanges ? changed : changed.slice(0, 5), c => c.id).join(enter => { const row = enter.append('div').attr('class', 'budget-contribution').attr('role', 'listitem'); row.html('<div class="budget-contribution-label"><span></span></div><div class="budget-contribution-track"><i aria-hidden="true"></i><b aria-hidden="true"></b><strong class="budget-contribution-value"></strong></div>'); return row; });
      items.select('.budget-contribution-label span').text(actionLabel);
      items.select('.budget-contribution-value').text(c => formatImpact(c.contribution)).attr('aria-label', c => `${formatMagnitude(c.contribution)} ${c.contribution >= 0 ? 'reduces' : 'increases'} the deficit`).style('left', c => `${50 + c.contribution / extent * 50}%`).classed('is-negative', c => c.contribution < 0).classed('is-edge-left', c => c.contribution / extent < -.6).classed('is-edge-right', c => c.contribution / extent > .6);
      items.select('b').attr('class', c => c.contribution >= 0 ? 'is-improvement' : 'is-worsening').style('left', c => `${c.contribution < 0 ? 50 - Math.abs(c.contribution) / extent * 50 : 50}%`).style('width', c => `${Math.abs(c.contribution) / extent * 50}%`);
    }
    root.addEventListener('input', event => {
      const input = event.target, row = input.closest('.budget-control');
      if (!row || !input.matches('input')) return;
      const raw = input.value.trim(), value = Number(raw);
      if (!raw || !Number.isInteger(value) || value < MIN_ADJUSTMENT || value > MAX_ADJUSTMENT) { input.setCustomValidity('Enter a whole number from −100 to 100.'); return; }
      input.setCustomValidity(''); adjustments = setAdjustment(adjustments, row.dataset.id, value, model); render();
    });
    root.addEventListener('change', event => {
      const input = event.target, row = input.closest('.budget-control');
      if (row && input.matches('input[type=number]')) {
        if (input.value.trim() && input.checkValidity()) adjustments = setAdjustment(adjustments, row.dataset.id, Number(input.value), model);
        else input.setCustomValidity('');
        input.value = adjustments[row.dataset.id] ?? 0;
        render();
      }
    });
    root.addEventListener('click', event => {
      const one = event.target.closest('.budget-reset-one');
      if (one) { adjustments = setAdjustment(adjustments, one.closest('.budget-control').dataset.id, 0, model); render(); }
      if (event.target.closest('.budget-reset-all')) { adjustments = emptyAdjustments(); showAllChanges = false; render(); }
      if (event.target.closest('.budget-show-all')) { showAllChanges = !showAllChanges; render(); }
    });
    render();
  } catch (error) {
    console.error('Budget simulator:', error);
    root.innerHTML = '<p role="alert">The budget simulator could not load the validated Treasury data. Check your connection and reload the page.</p>';
  }
}

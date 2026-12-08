import { getPredictions, onPredictionsChange } from './prediction-state.js';

// Table 9 totals are already fiscal-year-to-date; never add monthly records.
export function prepareGap(rows) {
  const totals = new Map();
  for (const row of rows) {
    if (row['Record Date'] !== '2026-09-30' || row['Fiscal Year'] !== '2026') continue;
    const code = row['Sequence Number Code'];
    if (!['1.8', '2.20'].includes(code)) continue;
    const raw = row['Current FYTD Receipt or Outlay Amount'];
    const value = Number(raw);
    if (totals.has(code) || row['Data Type Code'] !== 'T' || !raw?.trim() || !Number.isFinite(value) || value <= 0) throw new Error(`Invalid FY2026 total ${code}`);
    totals.set(code, value);
  }
  if (totals.size !== 2) throw new Error('Missing FY2026 September totals');
  const receipts = totals.get('1.8'), outlays = totals.get('2.20');
  const deficit = outlays - receipts, per100 = outlays / receipts * 100;
  if (deficit <= 0) throw new Error('This narrative requires a deficit');
  return { receipts, outlays, deficit, per100, gapPer100: per100 - 100 };
}

const dollars = n => `$${n.toFixed(2)}`;
const trillions = n => `$${(n / 1e12).toFixed(2)} trillion`;

export async function initDeficit() {
  const section = document.querySelector('#deficit');
  const stage = section?.querySelector('.visual-stage');
  if (!stage || stage.dataset.initialized) return;
  stage.dataset.initialized = 'true';
  stage.classList.add('deficit-stage', 'gap-stage');
  stage.innerHTML = '<p class="deficit-message" role="status">Loading Treasury data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const data = prepareGap(await d3.csv('data/MTS_fiscal_data.csv'));
    stage.innerHTML = `<div class="gap-stage-head"><span>THE GAP · FY2026</span><span class="gap-progress"></span></div>
      <div class="gap-mobile-story"></div><div class="gap-stage-body"><p class="gap-stage-label"></p><div class="gap-prediction"></div><div class="gap-graphic"></div><p class="gap-annotation"></p><div class="gap-climax"></div></div>
      <div class="gap-controls" aria-label="Deficit story controls"><button type="button" data-gap-prev>← Previous</button><span aria-live="polite" class="gap-position"></span><button type="button" data-gap-next>Next →</button></div>
      <p class="deficit-source">FY2026 September fiscal-year-to-date totals · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;
    const steps = [...section.querySelectorAll('.gap-step')];
    section.classList.add('gap-enhanced');
    const graphic = d3.select(stage.querySelector('.gap-graphic'));
    const svg = graphic.append('svg').attr('viewBox', '0 0 600 340').attr('aria-hidden', 'true');
    const unitLayer = svg.append('g');
    const barLayer = svg.append('g');
    const cell = 23, spacing = 5, columns = 20, left = 22, top = 42;
    const count = Math.ceil(data.per100);
    const units = d3.range(count).map(i => ({ i, fraction: Math.min(1, Math.max(0, data.per100 - i)) }));
    const cells = unitLayer.selectAll('rect').data(units).join('rect')
      .attr('x', d => left + (d.i % columns) * (cell + spacing))
      .attr('y', d => top + Math.floor(d.i / columns) * (cell + spacing))
      .attr('height', cell).attr('width', d => cell * (d.i < 100 ? 1 : d.fraction))
      .attr('class', d => d.i < 100 ? 'gap-unit-receipt' : 'gap-unit-shortfall');
    const shortfallRows = Math.ceil(Math.max(0, count - 100) / columns);
    const outline = unitLayer.append('rect').attr('class', 'gap-unit-outline').attr('x', left - 6).attr('y', top + 5 * (cell + spacing) - 6)
      .attr('width', columns * (cell + spacing) - spacing + 12).attr('height', shortfallRows * (cell + spacing) - spacing + 12);
    unitLayer.append('text').attr('class', 'gap-svg-label').attr('x', left).attr('y', 24).text('EACH SQUARE = $1');
    const x = d3.scaleLinear().domain([0, data.outlays]).range([0, 420]);
    const bars = barLayer.append('g').attr('transform', 'translate(90,58)');
    bars.append('line').attr('class', 'gap-baseline').attr('y1', -16).attr('y2', 165);
    bars.append('text').attr('class', 'gap-svg-label').attr('x', 0).attr('y', -25).text('COMMON ZERO BASELINE');
    bars.append('text').attr('class', 'gap-svg-label').attr('x', 0).attr('y', 3).text('RECEIPTS');
    bars.append('rect').attr('class', 'gap-unit-receipt gap-bar-receipts').attr('y', 13).attr('height', 30);
    bars.append('text').attr('class', 'gap-svg-value').attr('x', 0).attr('y', 65).text(trillions(data.receipts));
    bars.append('text').attr('class', 'gap-svg-label').attr('x', 0).attr('y', 95).text('NET OUTLAYS');
    bars.append('rect').attr('class', 'gap-unit-receipt gap-bar-covered').attr('y', 105).attr('height', 30);
    bars.append('rect').attr('class', 'gap-unit-shortfall gap-bar-extra').attr('y', 105).attr('height', 30);
    bars.append('text').attr('class', 'gap-svg-value').attr('x', 0).attr('y', 158).text(trillions(data.outlays));
    const bracket = bars.append('g').attr('class', 'gap-bracket');
    bracket.append('path').attr('d', `M${x(data.receipts)},145 v12 H${x(data.outlays)} v-12`);
    bracket.append('text').attr('x', (x(data.receipts) + x(data.outlays)) / 2).attr('y', 179).attr('text-anchor', 'middle').text('THE DIFFERENCE ↑');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = 0, manual = false;
    const hasGuess = () => Number.isFinite(getPredictions()?.gap);
    function render() {
      const guess = hasGuess() ? getPredictions().gap : null;
      if (active === 0 && guess === null) active = 1;
      const effective = active;
      steps[0].hidden = guess === null;
      steps.forEach((el, i) => el.classList.toggle('is-current', i === effective));
      stage.querySelector('.gap-mobile-story').replaceChildren(...[...steps[effective].children].map(child => child.cloneNode(true)));
      stage.querySelector('.gap-progress').textContent = `0${effective + 1} / 05`;
      stage.querySelector('.gap-position').textContent = `Scene ${effective + 1} of 5`;
      stage.querySelector('[data-gap-prev]').disabled = effective <= (guess === null ? 1 : 0);
      stage.querySelector('[data-gap-next]').disabled = effective === 4;
      const labels = ['YOUR ESTIMATE', 'THE BASELINE', 'BEYOND RECEIPTS', 'THE NATIONAL PICTURE', 'THE NEXT QUESTION'];
      stage.querySelector('.gap-stage-label').textContent = labels[effective];
      stage.querySelector('.gap-prediction').textContent = effective === 0 ? dollars(guess) : '';
      stage.querySelector('.gap-prediction').hidden = effective !== 0;
      if (effective === 0) stage.querySelector('.gap-prediction').insertAdjacentHTML('beforeend', '<span>estimated spending for every $100 collected</span>');
      const note = stage.querySelector('.gap-annotation');
      if (effective === 1) note.textContent = '$100 collected · each square represents $1 in receipts.';
      else if (effective === 2) {
        const difference = data.per100 - guess;
        const comparison = guess === null ? '' : Math.abs(difference) < .005 ? ` Your estimate of ${dollars(guess)} matched the displayed amount.` : ` Your estimate was ${dollars(guess)}; you ${difference > 0 ? 'underestimated' : 'overestimated'} spending by ${dollars(Math.abs(difference))}.`;
        note.textContent = `$100 collected → ${dollars(data.per100)} spent. The outlined ${dollars(data.gapPer100)} was not covered by receipts. The final square is proportional to the fractional dollar.${comparison}`;
      } else note.textContent = effective === 3 ? `Receipts: ${trillions(data.receipts)}. Net outlays: ${trillions(data.outlays)}. Both bars start at zero and use the same scale. The highlighted segment is spending beyond receipts.` : '';
      const climax = stage.querySelector('.gap-climax');
      climax.innerHTML = effective === 3 ? `<span>FY2026 FEDERAL DEFICIT</span><strong>${trillions(data.deficit)}</strong><p>This difference is the federal budget deficit—the amount by which government spending exceeds its revenue during a fiscal year.</p>` : effective === 4 ? '<strong>Where does the additional money come from?</strong><a href="#debt">Continue to the missing money ↓</a>' : '';
      graphic.style('display', effective === 1 || effective === 2 || effective === 3 ? null : 'none');
      unitLayer.style('display', effective === 1 || effective === 2 ? null : 'none');
      barLayer.style('display', effective === 3 ? null : 'none');
      const duration = reduced.matches ? 0 : 450;
      cells.interrupt().transition().duration(duration).delay(d => reduced.matches ? 0 : (effective === 1 && d.i < 100 ? d.i * 3 : effective === 2 && d.i >= 100 ? (d.i - 100) * 5 : 0)).attr('opacity', d => d.i < 100 || effective === 2 ? 1 : 0);
      outline.attr('opacity', effective === 2 ? 1 : 0);
      bars.select('.gap-bar-receipts').interrupt().attr('width', 0).transition().duration(duration).attr('width', x(data.receipts));
      bars.select('.gap-bar-covered').interrupt().attr('width', 0).transition().duration(duration).attr('width', x(data.receipts));
      bars.select('.gap-bar-extra').interrupt().attr('x', x(data.receipts)).attr('width', 0).transition().duration(duration).attr('width', x(data.deficit));
    }
    function setStep(i, scroll = false) {
      active = Math.max(hasGuess() ? 0 : 1, Math.min(4, i));
      render();
      if (scroll && window.matchMedia('(min-width: 901px)').matches) { manual = true; steps[active].scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' }); window.setTimeout(() => { manual = false; }, 800); }
    }
    stage.querySelector('[data-gap-prev]').addEventListener('click', () => setStep(active - 1, true));
    stage.querySelector('[data-gap-next]').addEventListener('click', () => setStep(active + 1, true));
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (manual || window.matchMedia('(max-width: 900px)').matches) return;
        const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setStep(steps.indexOf(visible.target));
      }, { rootMargin: '-35% 0px -45% 0px', threshold: 0 });
      steps.forEach(step => observer.observe(step));
    }
    onPredictionsChange(() => render());
    render();
  } catch (error) {
    console.error('Deficit story:', error);
    stage.innerHTML = '<p class="deficit-message" role="alert">The FY2026 deficit story could not be loaded. Check your connection and try again.</p>';
  }
}

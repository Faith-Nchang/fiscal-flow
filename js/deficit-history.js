import { getPredictions, onPredictionsChange } from './prediction-state.js';

// Annual gap uses September FYTD totals only: receipts 1.8 and net outlays 2.20.
function prepareData(rows) {
  const years = new Map();
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2016 || year > 2026) continue;
    const code = row['Sequence Number Code'];
    if (code !== '1.8' && code !== '2.20') continue;
    if (!years.has(year)) years.set(year, new Map());
    if (years.get(year).has(code)) throw new Error(`Duplicate total ${year} ${code}`);
    if (row['Data Type Code'] !== 'T') throw new Error(`Unexpected total type ${code}`);
    const raw = row['Current FYTD Receipt or Outlay Amount'];
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error(`Invalid total ${year} ${code}`);
    years.get(year).set(code, amount);
  }
  const series = [];
  for (let year = 2016; year <= 2026; year++) {
    const records = years.get(year);
    if (!records?.has('1.8') || !records.has('2.20')) throw new Error(`Missing annual totals for ${year}`);
    const receipts = records.get('1.8');
    const outlays = records.get('2.20');
    series.push({ year, receipts, outlays, deficit: outlays - receipts, per100: 100 * outlays / receipts });
  }
  return series;
}

const money = value => {
  const abs = Math.abs(value);
  const amount = abs >= 1e12 ? `$${(abs / 1e12).toFixed(2)}T` : `$${(abs / 1e9).toFixed(1)}B`;
  return value < 0 ? `−${amount}` : amount;
};
const perHundred = value => `$${Math.abs(value).toFixed(2)}`;

export async function initDeficit() {
  const stage = document.querySelector('#deficit .visual-stage');
  if (!stage) return;
  const section = document.querySelector('#deficit');
  stage.classList.add('deficit-stage');
  section?.classList.add('has-deficit-chart');
  stage.setAttribute('aria-label', 'Annual deficit and spending per 100 dollars of receipts');
  stage.innerHTML = '<p class="deficit-message" role="status">Loading Treasury deficit data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const series = prepareData(await d3.csv('data/MTS_fiscal_data.csv'));
    const widest = series.reduce((best, item) => item.deficit > best.deficit ? item : best);
    stage.innerHTML = `<div class="deficit-header"><div><p class="deficit-kicker">THE DISTANCE BETWEEN</p><h3>When the numbers diverge</h3></div></div>
      <div class="deficit-year"><div class="deficit-year-heading"><label for="deficit-year">FISCAL YEAR</label><output id="deficit-year-value" for="deficit-year">FY 2026</output></div><div class="deficit-timeline"><button class="deficit-play" type="button" aria-label="Play years" aria-pressed="false"><span class="play-icon" aria-hidden="true">▶</span><span class="play-label">Play</span></button><div class="deficit-slider"><input id="deficit-year" type="range" min="2016" max="2026" step="1" value="2026" aria-valuetext="Fiscal year 2026"><div class="deficit-year-ends" aria-hidden="true"><span>2016</span><span>2026</span></div></div><button class="deficit-reset" type="button" aria-label="Reset to latest available fiscal year, 2026">Latest <span aria-hidden="true">↺</span></button></div></div>
      <p class="deficit-intro-copy">The shaded band is the deficit: net outlays minus receipts. Select a year on the chart or the slider.</p>
      <div class="deficit-figures" aria-hidden="true"><p><span>Receipts</span><strong data-field="receipts"></strong></p><p><span>Net outlays</span><strong data-field="outlays"></strong></p><p><span>Deficit</span><strong data-field="deficit"></strong></p></div>
      <div class="deficit-legend" aria-hidden="true"><span><i class="is-receipts"></i>Receipts</span><span><i class="is-outlays"></i>Net outlays</span><span><i class="is-gap"></i>Deficit</span></div>
      <div class="deficit-plot"></div>
      <p class="deficit-widest"></p>
      <div class="deficit-ruler-block"><p class="deficit-kicker">PER $100 COLLECTED</p><p class="deficit-ruler-readout" aria-hidden="true"></p><div class="deficit-ruler"><div class="deficit-ruler-track"><span class="deficit-ruler-gap"></span><span class="deficit-ruler-hundred">$100</span><span class="deficit-ruler-mark"></span><span class="deficit-ruler-guess" hidden><b></b><i aria-hidden="true"></i></span></div><div class="deficit-ruler-ends" aria-hidden="true"><span data-end="low"></span><span data-end="high"></span></div></div></div>
      <p class="deficit-summary sr-only" aria-live="polite"></p>
      <table class="sr-only"><caption>Annual receipts, net outlays, deficit, and spending per $100 of receipts, fiscal years 2016 to 2026. Amounts are nominal.</caption><thead><tr><th scope="col">Fiscal year</th><th scope="col">Receipts</th><th scope="col">Net outlays</th><th scope="col">Deficit</th><th scope="col">Spent per $100 collected</th></tr></thead><tbody></tbody></table>
      <p class="deficit-source">September fiscal-year-to-date totals · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;
    const select = stage.querySelector('#deficit-year');
    const play = stage.querySelector('.deficit-play');
    const reset = stage.querySelector('.deficit-reset');
    const yearValue = stage.querySelector('#deficit-year-value');
    const summary = stage.querySelector('.deficit-summary');
    const widestNote = stage.querySelector('.deficit-widest');
    const rulerReadout = stage.querySelector('.deficit-ruler-readout');
    const guessMark = stage.querySelector('.deficit-ruler-guess');
    const tableBody = stage.querySelector('tbody');
    for (const item of series) {
      const row = document.createElement('tr');
      row.innerHTML = '<th scope="row"></th><td></td><td></td><td></td><td></td>';
      const cells = row.querySelectorAll('th, td');
      cells[0].textContent = String(item.year);
      cells[1].textContent = money(item.receipts);
      cells[2].textContent = money(item.outlays);
      cells[3].textContent = money(item.deficit);
      cells[4].textContent = perHundred(item.per100);
      tableBody.append(row);
    }
    widestNote.textContent = `The widest gap in these years is FY${widest.year}, ${money(widest.deficit)}. The chart does not show why it widened.`;

    const width = 720;
    const height = 250;
    const margin = { top: 28, right: 16, bottom: 32, left: 48 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const x = d3.scaleLinear().domain([2016, 2026]).range([0, innerWidth]);
    const y = d3.scaleLinear().domain([0, d3.max(series, item => item.outlays)]).nice().range([innerHeight, 0]);
    const svg = d3.select(stage.querySelector('.deficit-plot')).append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-hidden', 'true');
    const plot = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    plot.append('g').attr('class', 'deficit-axis y').call(d3.axisLeft(y).ticks(4).tickSize(-innerWidth).tickFormat(value => value === 0 ? '$0' : `$${Number((value / 1e12).toFixed(1))}T`)).call(group => group.select('.domain').remove());
    plot.append('g').attr('class', 'deficit-axis x').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).tickValues(series.map(item => item.year)).tickFormat(d3.format('d')));
    plot.append('path').attr('class', 'deficit-band').attr('d', d3.area().x(item => x(item.year)).y0(item => y(item.receipts)).y1(item => y(item.outlays))(series));
    plot.append('path').attr('class', 'deficit-line is-receipts').attr('d', d3.line().x(item => x(item.year)).y(item => y(item.receipts))(series));
    plot.append('path').attr('class', 'deficit-line is-outlays').attr('d', d3.line().x(item => x(item.year)).y(item => y(item.outlays))(series));
    plot.selectAll('circle.deficit-point').data(series.flatMap(item => [{ ...item, key: 'receipts' }, { ...item, key: 'outlays' }])).join('circle')
      .attr('class', item => `deficit-point is-${item.key}`)
      .attr('cx', item => x(item.year))
      .attr('cy', item => y(item[item.key]))
      .attr('r', 2.5);
    const atRight = x(widest.year) > innerWidth * 0.72;
    plot.append('circle').attr('class','deficit-peak-ring')
      .attr('cx',x(widest.year)).attr('cy',y(widest.outlays)).attr('r',7);
    plot.append('line').attr('class','deficit-annotation-line')
      .attr('x1',x(widest.year)).attr('y1',y(widest.outlays))
      .attr('x2',x(widest.year) + (atRight ? -18 : 18)).attr('y2',y(widest.outlays) - 14);
    plot.append('text').attr('class', 'deficit-widest-label')
      .attr('x', x(widest.year) + (atRight ? -21 : 21))
      .attr('y', y(widest.outlays) - 14)
      .attr('text-anchor', atRight ? 'end' : 'start')
      .text(`FY${widest.year}: widest gap`);
    const cursor = plot.append('g').attr('class', 'deficit-cursor');
    cursor.append('line').attr('y1', 0).attr('y2', innerHeight);
    cursor.append('circle').attr('class', 'is-receipts').attr('r', 4.5);
    cursor.append('circle').attr('class', 'is-outlays').attr('r', 4.5);
    cursor.append('text').attr('class', 'deficit-cursor-label').attr('y', -10).attr('text-anchor', 'middle');
    const band = x(2017) - x(2016);
    plot.selectAll('rect.deficit-hit').data(series).join('rect')
      .attr('class', 'deficit-hit')
      .attr('fill', 'transparent')
      .attr('x', item => Math.max(0, x(item.year) - band / 2))
      .attr('width', item => Math.min(innerWidth, x(item.year) + band / 2) - Math.max(0, x(item.year) - band / 2))
      .attr('y', 0)
      .attr('height', innerHeight)
      .on('click', (event, item) => { stopPlayback(); select.value = String(item.year); update(); });
    cursor.raise();

    let guess = Number.isFinite(getPredictions()?.gap) ? getPredictions().gap : null;
    let timer = null;
    const current = () => series.find(item => item.year === Number(select.value));
    function stopPlayback() {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      play.setAttribute('aria-pressed', 'false');
      play.setAttribute('aria-label', 'Play years');
      play.querySelector('.play-icon').textContent = '▶';
      play.querySelector('.play-label').textContent = 'Play';
    }
    function place(value, low, high) {
      return `${((value - low) / (high - low)) * 100}%`;
    }
    function updateRuler(item) {
      const showGuess = guess != null && item.year === 2026;
      const low = showGuess ? Math.min(100, guess) : 100;
      const high = showGuess ? Math.max(200, guess, item.per100) : Math.max(200, item.per100);
      const gap = stage.querySelector('.deficit-ruler-gap');
      const hundred = stage.querySelector('.deficit-ruler-hundred');
      const mark = stage.querySelector('.deficit-ruler-mark');
      const hundredAt = (100 - low) / (high - low) * 100;
      const markAt = (item.per100 - low) / (high - low) * 100;
      hundred.style.left = place(100, low, high);
      hundred.textContent = low < 100 ? '$100' : '';
      mark.style.left = place(item.per100, low, high);
      gap.style.left = `${Math.min(hundredAt, markAt)}%`;
      gap.style.width = `${Math.abs(markAt - hundredAt)}%`;
      stage.querySelector('[data-end="low"]').textContent = low === 100 ? '$100 collected' : perHundred(low);
      stage.querySelector('[data-end="high"]').textContent = perHundred(high);
      const uncovered = item.per100 - 100;
      rulerReadout.textContent = uncovered >= 0
        ? `${perHundred(item.per100)} spent per $100 collected. ${perHundred(uncovered)} is not covered.`
        : `${perHundred(item.per100)} spent per $100 collected, ${perHundred(-uncovered)} under the amount collected.`;
      guessMark.hidden = !showGuess;
      if (showGuess) {
        const guessAt = (guess - low) / (high - low);
        guessMark.style.left = place(guess, low, high);
        guessMark.style.transform = guessAt > 0.75 ? 'translateX(-100%)' : guessAt < 0.2 ? 'translateX(0)' : 'translateX(-50%)';
        guessMark.querySelector('b').textContent = `Your FY2026 estimate ${perHundred(guess)}`;
      }
    }
    function update() {
      const item = current();
      yearValue.value = `FY ${item.year}`;
      yearValue.textContent = `FY ${item.year}`;
      select.setAttribute('aria-valuetext', `Fiscal year ${item.year}`);
      stage.querySelector('[data-field="receipts"]').textContent = money(item.receipts);
      stage.querySelector('[data-field="outlays"]').textContent = money(item.outlays);
      stage.querySelector('[data-field="deficit"]').textContent = money(item.deficit);
      cursor.attr('transform', `translate(${x(item.year)},0)`);
      cursor.select('.is-receipts').attr('cy', y(item.receipts));
      cursor.select('.is-outlays').attr('cy', y(item.outlays));
      const label = item.year === widest.year ? `FY ${item.year} · widest` : `FY ${item.year}`;
      cursor.select('text').text(label).attr('text-anchor', x(item.year) > innerWidth * 0.82 ? 'end' : x(item.year) < innerWidth * 0.12 ? 'start' : 'middle');
      updateRuler(item);
      const uncovered = item.per100 - 100;
      const coverage = uncovered >= 0
        ? `${perHundred(item.per100)} spent per $100 collected. ${perHundred(uncovered)} is not covered.`
        : `${perHundred(item.per100)} spent per $100 collected, ${perHundred(-uncovered)} under the amount collected.`;
      const estimate = guess != null && item.year === 2026 ? ` Your FY2026 estimate was ${perHundred(guess)}.` : '';
      summary.textContent = `Fiscal year ${item.year}. Receipts ${money(item.receipts)}. Net outlays ${money(item.outlays)}. Deficit ${money(item.deficit)}. ${coverage}${estimate}`;
    }
    select.addEventListener('pointerdown', stopPlayback);
    select.addEventListener('input', () => { stopPlayback(); update(); });
    reset.addEventListener('click', () => { stopPlayback(); select.value = select.max; update(); });
    play.addEventListener('click', () => {
      if (timer !== null) { stopPlayback(); return; }
      if (Number(select.value) >= Number(select.max)) { select.value = select.min; update(); }
      play.setAttribute('aria-pressed', 'true');
      play.setAttribute('aria-label', 'Pause years');
      play.querySelector('.play-icon').textContent = '❚❚';
      play.querySelector('.play-label').textContent = 'Pause';
      timer = window.setInterval(() => {
        select.value = String(Number(select.value) + 1);
        update();
        if (Number(select.value) >= Number(select.max)) stopPlayback();
      }, 1200);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
    onPredictionsChange(value => {
      guess = Number.isFinite(value?.gap) ? value.gap : null;
      update();
    });
    update();
  } catch (error) {
    console.error('Deficit chart:', error);
    stage.innerHTML = '<p class="deficit-message" role="alert">The deficit chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

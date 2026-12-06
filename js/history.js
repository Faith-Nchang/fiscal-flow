import { largestDeficit, changeInShare } from './narrative-insights.js';

// Annual history uses September FYTD totals only. Shares use net outlays as the denominator.
const SHARES = [
  { code: '2.14', name: 'Social Security', color: '#1c2d29' },
  { code: '2.12', name: 'Medicare', color: '#2f6b52' },
  { code: '2.18', name: 'Net interest', color: '#b65b3e', highlight: true },
  { code: '2.11', name: 'Health', color: '#6e9a7c' },
  { code: '2.1', name: 'National defense', color: '#355e4c' },
  { code: '2.13', name: 'Income security', color: '#8d7a55' },
];

function prepareData(rows) {
  const needed = new Set(['1.8', '2.20', ...SHARES.map(item => item.code)]);
  const years = new Map();
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2016 || year > 2026) continue;
    const code = row['Sequence Number Code'];
    if (!needed.has(code)) continue;
    if (row['Data Type Code'] === 'S') continue;
    if (!years.has(year)) years.set(year, new Map());
    if (years.get(year).has(code)) throw new Error(`Duplicate annual category ${year} ${code}`);
    const raw = row['Current FYTD Receipt or Outlay Amount'];
    const amount = Number(raw);
    if (!Number.isFinite(amount) || raw === 'null') throw new Error(`Invalid annual amount ${year} ${code}`);
    years.get(year).set(code, { amount, name: row['Classification Description'], type: row['Data Type Code'] });
  }
  const series = [];
  for (let year = 2016; year <= 2026; year++) {
    const records = years.get(year);
    if (!records || [...needed].some(code => !records.has(code))) throw new Error(`Missing annual history for ${year}`);
    const receipts = records.get('1.8');
    const outlays = records.get('2.20');
    if (receipts.type !== 'T' || outlays.type !== 'T' || receipts.amount <= 0 || outlays.amount <= 0) throw new Error(`Unexpected annual totals for ${year}`);
    if (outlays.name !== 'Total') throw new Error(`Unexpected outlay total for ${year}`);
    const shares = {};
    for (const item of SHARES) {
      const record = records.get(item.code);
      if (record.type !== 'D' || !record.name) throw new Error(`Unexpected spending function ${year} ${item.code}`);
      shares[item.code] = 100 * record.amount / outlays.amount;
    }
    series.push({
      year,
      receipts: receipts.amount,
      outlays: outlays.amount,
      deficit: outlays.amount - receipts.amount,
      per100: 100 * outlays.amount / receipts.amount,
      shares,
    });
  }
  return series;
}

const money = value => {
  const sign = value < 0 ? '−' : '';
  return `${sign}$${(Math.abs(value) / 1e12).toFixed(2)}T`;
};
const percent = value => `${value.toFixed(1)}%`;
const perHundred = value => `$${Math.abs(value).toFixed(2)}`;
const signedPoints = value => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)} percentage points`;

export async function initHistory() {
  const stage = document.querySelector('#history .visual-stage');
  const section = document.querySelector('#history');
  if (!stage || !section) return;
  stage.classList.add('history-stage');
  stage.setAttribute('aria-label', 'Annual receipts, net outlays, the deficit, and shares of net outlays from fiscal year 2016 to 2026');
  stage.innerHTML = '<p class="history-message" role="status">Loading Treasury history…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const series = prepareData(await d3.csv('data/MTS_fiscal_data.csv'));
    const first = series[0];
    const last = series.at(-1);
    const widest = largestDeficit(series);
    const leader = item => SHARES.reduce((best, fn) => item.shares[fn.code] > item.shares[best.code] ? fn : best);
    const openingLeader = leader(first);
    const closingLeader = leader(last);
    const interest = SHARES.find(item => item.highlight);
    const interestTrend = changeInShare(first, last, interest.code);
    const interestChange = interestTrend.difference;
    const gapCaption = `Receipts went from ${money(first.receipts)} in FY2016 to ${money(last.receipts)} in FY2026. Net outlays went from ${money(first.outlays)} to ${money(last.outlays)}. The deficit went from ${money(first.deficit)} to ${money(last.deficit)}. The widest gap in these years is FY${widest.year}, ${money(widest.deficit)}. Spending per $100 collected was ${perHundred(first.per100)} in FY2016, ${perHundred(widest.per100)} in FY${widest.year}, and ${perHundred(last.per100)} in FY2026.`;
    const shareCaption = `The net interest share of net outlays went from ${percent(first.shares[interest.code])} in FY2016 to ${percent(last.shares[interest.code])} in FY2026, a change of ${signedPoints(interestChange)}. ${openingLeader.code === closingLeader.code ? `${openingLeader.name} was the largest of these six functions in both years.` : `${openingLeader.name} was the largest of these six functions in FY2016, and ${closingLeader.name} was the largest in FY2026.`} Shares use net outlays as the denominator.`;

    stage.innerHTML = `<div class="history-header"><div><p class="history-kicker">THE LONG VIEW</p><h3>Finances over time</h3></div><p class="history-index">VISUALIZATION 05</p></div>
      <div class="history-views" role="group" aria-label="What the chart shows"><button type="button" data-view="gap" aria-pressed="true">The gap</button><button type="button" data-view="shares" aria-pressed="false">Function shares</button></div>
      <p class="history-intro"></p>
      <div class="history-legend" aria-hidden="true"></div>
      <div class="history-plot" tabindex="0" role="group" aria-describedby="history-caption history-readout"></div>
      <p class="history-caption" id="history-caption"></p>
      <p class="history-readout" id="history-readout" aria-live="polite"></p>
      <table class="sr-only"><caption>Annual receipts, net outlays, deficit, spending per $100 of receipts, and selected function shares of net outlays, fiscal years 2016 to 2026. Amounts are nominal.</caption><thead><tr><th scope="col">Fiscal year</th><th scope="col">Receipts</th><th scope="col">Net outlays</th><th scope="col">Deficit</th><th scope="col">Spent per $100 collected</th>${SHARES.map(item => `<th scope="col">${item.name} share of net outlays</th>`).join('')}</tr></thead><tbody></tbody></table>
      <p class="history-source">September fiscal-year-to-date totals · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;

    const tableBody = stage.querySelector('tbody');
    for (const item of series) {
      const row = document.createElement('tr');
      row.innerHTML = `<th scope="row"></th>${'<td></td>'.repeat(4 + SHARES.length)}`;
      const cells = row.querySelectorAll('th, td');
      cells[0].textContent = String(item.year);
      cells[1].textContent = money(item.receipts);
      cells[2].textContent = money(item.outlays);
      cells[3].textContent = money(item.deficit);
      cells[4].textContent = perHundred(item.per100);
      SHARES.forEach((fn, index) => { cells[5 + index].textContent = percent(item.shares[fn.code]); });
      tableBody.append(row);
    }

    const width = 720;
    const height = 416;
    const marginLeft = 54;
    const innerWidth = width - marginLeft - 12;
    const topY = 28;
    const topH = 156;
    const bottomY = 220;
    const bottomH = 160;
    const shareY = 20;
    const shareH = 360;
    const x = d3.scaleLinear().domain([2016, 2026]).range([0, innerWidth]);
    const yTop = d3.scaleLinear().domain([0, d3.max(series, item => item.outlays)]).nice().range([topH, 0]);
    const yGap = d3.scaleLinear().domain([0, d3.max(series, item => item.deficit)]).nice().range([bottomH, 0]);
    const yShare = d3.scaleLinear().domain([0, d3.max(series, item => d3.max(SHARES, fn => item.shares[fn.code]))]).nice().range([shareH, 0]);
    const plot = stage.querySelector('.history-plot');
    const svg = d3.select(plot).append('svg')
      .attr('class', 'history-svg is-gap')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-hidden', 'true');
    const axisFormat = value => value === 0 ? '$0' : `$${Number((value / 1e12).toFixed(1))}T`;
    const gap = svg.append('g').attr('class', 'history-gap');
    const top = gap.append('g').attr('transform', `translate(${marginLeft},${topY})`);
    const bottom = gap.append('g').attr('transform', `translate(${marginLeft},${bottomY})`);
    const share = svg.append('g').attr('class', 'history-shares').attr('transform', `translate(${marginLeft},${shareY})`);
    top.append('text').attr('class', 'history-panel-label').attr('x', 0).attr('y', -10).text('Receipts and net outlays');
    top.append('g').attr('class', 'history-axis y').call(d3.axisLeft(yTop).ticks(4).tickSize(-innerWidth).tickFormat(axisFormat)).call(group => group.select('.domain').remove());
    bottom.append('text').attr('class', 'history-panel-label').attr('x', 0).attr('y', -10).text('Deficit, own scale');
    bottom.append('g').attr('class', 'history-axis y').call(d3.axisLeft(yGap).ticks(4).tickSize(-innerWidth).tickFormat(axisFormat)).call(group => group.select('.domain').remove());
    bottom.append('g').attr('class', 'history-axis x').attr('transform', `translate(0,${bottomH})`).call(d3.axisBottom(x).tickValues(series.map(item => item.year)).tickFormat(d3.format('d')));
    top.append('path').attr('class', 'history-line is-receipts').attr('fill', 'none').attr('stroke', '#2f6b52').attr('stroke-width', 2.5)
      .attr('d', d3.line().x(item => x(item.year)).y(item => yTop(item.receipts))(series));
    top.append('path').attr('class', 'history-line is-outlays').attr('fill', 'none').attr('stroke', '#1c2d29').attr('stroke-width', 2.5)
      .attr('d', d3.line().x(item => x(item.year)).y(item => yTop(item.outlays))(series));
    for (const item of [first, last]) {
      const anchor = item === last ? 'end' : 'start';
      const dx = anchor === 'end' ? -8 : 8;
      const tight = Math.abs(yTop(item.outlays) - yTop(item.receipts)) < 18;
      top.append('text').attr('class', 'history-end is-outlays').attr('fill', '#1c2d29').attr('text-anchor', anchor)
        .attr('x', x(item.year) + dx).attr('y', yTop(item.outlays) + (tight ? -11 : -7)).text(money(item.outlays));
      top.append('text').attr('class', 'history-end is-receipts').attr('fill', '#2f6b52').attr('text-anchor', anchor)
        .attr('x', x(item.year) + dx).attr('y', yTop(item.receipts) + (tight ? 14 : 12)).text(money(item.receipts));
    }
    const barWidth = (x(2017) - x(2016)) * 0.56;
    const barX = year => Math.min(innerWidth - barWidth, Math.max(0, x(year) - barWidth / 2));
    bottom.append('rect').attr('class', 'history-peak-region')
      .attr('x', barX(widest.year) - 4).attr('y', 0).attr('width', barWidth + 8).attr('height', bottomH);
    const columns = bottom.selectAll('rect.history-column').data(series).join('rect')
      .attr('class', 'history-column')
      .attr('fill', item => item.year === widest.year ? '#b65b3e' : '#e7a88a')
      .attr('x', item => barX(item.year))
      .attr('width', barWidth)
      .attr('y', item => yGap(item.deficit))
      .attr('height', item => bottomH - yGap(item.deficit));
    const peakX = x(widest.year), peakY = yGap(widest.deficit);
    const peakLabelX = peakX < innerWidth / 2 ? peakX + 20 : peakX - 20;
    bottom.append('line').attr('class', 'history-annotation-line')
      .attr('x1', peakX).attr('y1', peakY + 5).attr('x2', peakLabelX).attr('y2', 13);
    bottom.append('text').attr('class', 'history-widest').attr('fill', '#7a3424')
      .attr('text-anchor', peakX < innerWidth / 2 ? 'start' : 'end')
      .attr('x', peakLabelX).attr('y', 11).text(`FY${widest.year}: ${money(widest.deficit)}`);
    share.append('g').attr('class', 'history-axis y').call(d3.axisLeft(yShare).ticks(4).tickSize(-innerWidth).tickFormat(value => `${value}%`)).call(group => group.select('.domain').remove());
    share.append('g').attr('class', 'history-axis x').attr('transform', `translate(0,${shareH})`).call(d3.axisBottom(x).tickValues(series.map(item => item.year)).tickFormat(d3.format('d')));
    const shareOrder = [...SHARES.filter(item => !item.highlight), ...SHARES.filter(item => item.highlight)];
    for (const fn of shareOrder) {
      share.append('path').attr('class', `history-line is-share${fn.highlight ? ' is-highlight' : ''}`).attr('fill', 'none').attr('stroke', fn.color).attr('stroke-width', fn.highlight ? 3 : 2)
        .attr('d', d3.line().x(item => x(item.year)).y(item => yShare(item.shares[fn.code]))(series));
    }
    // Enclose and connect the net-interest endpoints; the caption carries the
    // same evidence for screen-reader users and small screens.
    const interestY0 = yShare(interestTrend.start), interestY1 = yShare(interestTrend.end);
    share.append('line').attr('class','history-annotation-line')
      .attr('x1',x(last.year)-6).attr('y1',interestY1).attr('x2',x(last.year)-65).attr('y2',interestY1+25);
    share.append('text').attr('class','history-interest-note').attr('text-anchor','end')
      .attr('x',x(last.year)-70).attr('y',interestY1+29)
      .text(`Interest: ${percent(interestTrend.start)} → ${percent(interestTrend.end)}`);
    share.selectAll('circle.history-interest-ring').data([{year:first.year,value:interestTrend.start},{year:last.year,value:interestTrend.end}]).join('circle')
      .attr('class','history-interest-ring').attr('cx',d=>x(d.year)).attr('cy',d=>yShare(d.value)).attr('r',7);
    const dots = share.selectAll('circle.history-dot').data(series.flatMap(item => shareOrder.map(fn => ({ year: item.year, color: fn.color, value: item.shares[fn.code], highlight: !!fn.highlight })))).join('circle')
      .attr('class', 'history-dot')
      .attr('fill', item => item.color)
      .attr('cx', item => x(item.year))
      .attr('cy', item => yShare(item.value))
      .attr('r', item => item.highlight ? 3.2 : 2.4);
    const gapCursor = top.append('g').attr('class', 'history-cursor').attr('display', 'none');
    gapCursor.append('line').attr('stroke', '#b65b3e').attr('stroke-width', 1.5).attr('y1', 0).attr('y2', topH);
    gapCursor.append('circle').attr('class', 'is-receipts').attr('r', 4.5).attr('fill', '#2f6b52').attr('stroke', '#f7f8f1').attr('stroke-width', 1.5);
    gapCursor.append('circle').attr('class', 'is-outlays').attr('r', 4.5).attr('fill', '#1c2d29').attr('stroke', '#f7f8f1').attr('stroke-width', 1.5);
    const gapCursorBottom = bottom.append('g').attr('class', 'history-cursor').attr('display', 'none');
    gapCursorBottom.append('line').attr('stroke', '#b65b3e').attr('stroke-width', 1.5).attr('y1', 0).attr('y2', bottomH);
    const shareCursor = share.append('g').attr('class', 'history-cursor').attr('display', 'none');
    shareCursor.append('line').attr('stroke', '#b65b3e').attr('stroke-width', 1.5).attr('y1', 0).attr('y2', shareH);
    const band = x(2017) - x(2016);
    svg.append('g').attr('class', 'history-hits').attr('transform', `translate(${marginLeft},0)`).selectAll('rect').data(series).join('rect')
      .attr('class', 'history-hit')
      .attr('fill', 'transparent')
      .attr('x', item => Math.max(0, x(item.year) - band / 2))
      .attr('width', item => Math.min(innerWidth, x(item.year) + band / 2) - Math.max(0, x(item.year) - band / 2))
      .attr('y', 0)
      .attr('height', height)
      .on('pointerenter', (event, item) => {
        if (event.pointerType === 'touch') return;
        hover = item.year;
        updateFocus();
      })
      .on('click', (event, item) => {
        pinned = pinned === item.year ? null : item.year;
        hover = null;
        updateFocus();
      });

    const intro = stage.querySelector('.history-intro');
    const caption = stage.querySelector('.history-caption');
    const readout = stage.querySelector('.history-readout');
    const legend = stage.querySelector('.history-legend');
    const viewButtons = [...stage.querySelectorAll('.history-views button')];
    const steps = [...section.querySelectorAll('.story-step')];
    let mode = 'gap';
    let hover = null;
    let pinned = null;
    let pinnedByButton = false;

    function yearSentence(item) {
      if (mode === 'gap') return `FY${item.year}. Receipts ${money(item.receipts)}. Net outlays ${money(item.outlays)}. Deficit ${money(item.deficit)}.`;
      return `FY${item.year}. ${SHARES.map(fn => `${fn.name} ${percent(item.shares[fn.code])}`).join('. ')}.`;
    }
    function updateFocus() {
      const shown = hover ?? pinned;
      const item = series.find(entry => entry.year === shown) ?? null;
      columns.classed('is-active', entry => entry.year === shown);
      dots.classed('is-active', entry => entry.year === shown);
      for (const cursor of [gapCursor, gapCursorBottom, shareCursor]) cursor.attr('display', item ? null : 'none');
      if (item) {
        const at = x(item.year);
        gapCursor.attr('transform', `translate(${at},0)`);
        gapCursor.select('.is-receipts').attr('cy', yTop(item.receipts));
        gapCursor.select('.is-outlays').attr('cy', yTop(item.outlays));
        gapCursorBottom.attr('transform', `translate(${at},0)`);
        shareCursor.attr('transform', `translate(${at},0)`);
        readout.textContent = yearSentence(item);
      } else {
        readout.textContent = 'Hover a year, or use the arrow keys. Escape clears the year.';
      }
      plot.setAttribute('aria-label', mode === 'gap'
        ? 'Receipts, net outlays, and the deficit for fiscal years 2016 through 2026. Left and right arrow keys read a year.'
        : 'Shares of net outlays for six spending functions, fiscal years 2016 through 2026. Left and right arrow keys read a year.');
    }
    function renderLegend() {
      legend.replaceChildren();
      const items = mode === 'gap'
        ? [{ name: 'Receipts', color: '#2f6b52' }, { name: 'Net outlays', color: '#1c2d29' }, { name: 'Deficit', color: '#e7a88a' }]
        : SHARES.map(item => ({ name: item.name, color: item.color, highlight: item.highlight }));
      for (const item of items) {
        const row = document.createElement('span');
        if (item.highlight) row.className = 'is-highlight';
        const swatch = document.createElement('i');
        swatch.style.background = item.color;
        row.append(swatch, document.createTextNode(item.name));
        legend.append(row);
      }
    }
    function setMode(next, source) {
      if (source === 'scroll' && pinnedByButton) {
        if (next === mode) pinnedByButton = false;
        else return;
      }
      if (source === 'button') pinnedByButton = true;
      mode = next;
      svg.classed('is-gap', mode === 'gap').classed('is-shares', mode === 'shares');
      intro.textContent = mode === 'gap'
        ? 'The lines are receipts and net outlays. The columns are the deficit, drawn on a separate scale.'
        : 'Each line is that function’s share of net outlays. Net interest is the rust line.';
      caption.textContent = mode === 'gap' ? gapCaption : shareCaption;
      viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === mode)));
      steps.forEach((step, index) => step.classList.toggle('is-current', (index === 1) === (mode === 'shares')));
      renderLegend();
      updateFocus();
    }
    stage.querySelector('.history-views').addEventListener('click', event => {
      const button = event.target.closest('button[data-view]');
      if (button) setMode(button.dataset.view, 'button');
    });
    plot.addEventListener('pointerleave', () => { hover = null; updateFocus(); });
    plot.addEventListener('keydown', event => {
      if (event.key === 'Escape') { pinned = null; hover = null; updateFocus(); return; }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const shown = hover ?? pinned;
      const index = shown == null ? (event.key === 'ArrowRight' ? -1 : series.length) : series.findIndex(item => item.year === shown);
      const next = index + (event.key === 'ArrowRight' ? 1 : -1);
      if (next < 0 || next >= series.length) return;
      hover = null;
      pinned = series[next].year;
      updateFocus();
    });
    const desktop = window.matchMedia('(min-width: 651px)');
    if ('IntersectionObserver' in window && steps.length > 1) {
      const visible = new Map();
      const observer = new IntersectionObserver(entries => {
        if (!desktop.matches) return;
        for (const entry of entries) visible.set(entry.target, entry);
        const ranked = [...visible.values()].filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (!ranked.length) return;
        setMode(ranked[0].target === steps[1] ? 'shares' : 'gap', 'scroll');
      }, { rootMargin: '-30% 0px -40% 0px', threshold: [0.2, 0.5, 0.8] });
      const connect = () => {
        if (desktop.matches) steps.forEach(step => observer.observe(step));
        else observer.disconnect();
      };
      connect();
      desktop.addEventListener('change', connect);
    }
    setMode('gap', 'init');
  } catch (error) {
    console.error('History chart:', error);
    stage.innerHTML = '<p class="history-message" role="alert">The history chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

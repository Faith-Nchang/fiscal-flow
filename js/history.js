// Annual history uses September FYTD totals only. One chart: receipts and net outlays.
const STEPS = ['baseline', 'spending', 'deficit', 'interest'];

function prepareData(rows) {
  const FUNCTION_CODES = Array.from({ length: 19 }, (_, index) => `2.${index + 1}`);
  const needed = ['1.8', '2.20', ...FUNCTION_CODES];
  const years = new Map();
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2016 || year > 2026) continue;
    const code = row['Sequence Number Code'];
    if (!needed.includes(code) || row['Data Type Code'] === 'S') continue;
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
    if (!records || needed.some(code => !records.has(code))) throw new Error(`Missing annual history for ${year}`);
    const receipts = records.get('1.8');
    const outlays = records.get('2.20');
    const interest = records.get('2.18');
    if (receipts.type !== 'T' || outlays.type !== 'T' || receipts.amount <= 0 || outlays.amount <= 0) throw new Error(`Unexpected annual totals for ${year}`);
    if (outlays.name !== 'Total') throw new Error(`Unexpected outlay total for ${year}`);
    if (interest.type !== 'D' || interest.amount <= 0) throw new Error(`Unexpected net interest for ${year}`);
    const parts = {
      social: records.get('2.14').amount,
      medicare: records.get('2.12').amount,
      health: records.get('2.11').amount,
      defense: records.get('2.1').amount,
      income: records.get('2.13').amount,
      veterans: records.get('2.15').amount,
      interest: interest.amount,
    };
    if (FUNCTION_CODES.some(code => records.get(code).type !== 'D')) throw new Error(`Unexpected spending function for ${year}`);
    const componentSum = FUNCTION_CODES.reduce((sum, code) => sum + records.get(code).amount, 0);
    if (Math.abs(componentSum - outlays.amount) > 1) throw new Error(`Spending functions do not reconcile for ${year}`);
    parts.other = outlays.amount - Object.values(parts).reduce((sum, amount) => sum + amount, 0);
    if (parts.other <= 0) throw new Error(`Other spending is not positive for ${year}`);
    series.push({
      year,
      receipts: receipts.amount,
      outlays: outlays.amount,
      deficit: outlays.amount - receipts.amount,
      interest: interest.amount,
      interestShare: 100 * interest.amount / outlays.amount,
      ...parts,
    });
  }
  return series;
}

const money = value => `$${(Math.abs(value) / 1e12).toFixed(2)}T`;
const percent = value => `${value.toFixed(1)}%`;

export async function initHistory() {
  const stage = document.querySelector('#history .visual-stage');
  const section = document.querySelector('#history');
  if (!stage || !section) return;
  stage.classList.add('history-stage');
  stage.setAttribute('aria-label', 'Money earned and money spent, fiscal years 2016 through 2026');
  stage.innerHTML = '<p class="history-message" role="status">Loading Treasury history…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const series = prepareData(await d3.csv('data/MTS_fiscal_data.csv'));
    const first = series[0];
    const last = series.at(-1);
    const at = year => series.find(item => item.year === year);
    const y2019 = at(2019);
    const y2020 = at(2020);
    const y2021 = at(2021);
    const y2022 = at(2022);
    const widest = series.reduce((best, item) => item.deficit > best.deficit ? item : best);
    const fills = {
      'earned-2016': money(first.receipts),
      'spent-2016': money(first.outlays),
      'earned-2026': money(last.receipts),
      'spent-2026': money(last.outlays),
      'spent-2019': money(y2019.outlays),
      'spent-2020': money(y2020.outlays),
      'gap-2020': money(y2020.deficit),
      'gap-2021': money(y2021.deficit),
      'gap-2022': money(y2022.deficit),
      'gap-2026': money(last.deficit),
      'interest-2016': money(first.interest),
      'interest-2022': money(y2022.interest),
      'interest-2026': money(last.interest),
      'interest-share-2016': percent(first.interestShare),
      'interest-share-2022': percent(y2022.interestShare),
      'interest-share-2026': percent(last.interestShare),
    };
    section.querySelectorAll('[data-fill]').forEach(slot => {
      if (fills[slot.dataset.fill]) slot.textContent = fills[slot.dataset.fill];
    });

    stage.innerHTML = `<div class="history-header"><p class="history-kicker">FY2016 — FY2026</p><p class="history-index"></p></div>
      <p class="history-focus" aria-live="polite"></p>
      <div class="history-plot"></div>
      <table class="sr-only"><caption>Money earned, money spent, the deficit, and net interest, fiscal years 2016 to 2026. Amounts are nominal. Net interest is one part of money spent.</caption><thead><tr><th scope="col">Fiscal year</th><th scope="col">Money earned</th><th scope="col">Money spent</th><th scope="col">Deficit</th><th scope="col">Net interest</th><th scope="col">Net interest share of money spent</th></tr></thead><tbody></tbody></table>
      <p class="history-source">September fiscal-year-to-date totals · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;
    const tableBody = stage.querySelector('tbody');
    for (const item of series) {
      const row = document.createElement('tr');
      row.innerHTML = '<th scope="row"></th><td></td><td></td><td></td><td></td><td></td>';
      const cells = row.querySelectorAll('th, td');
      cells[0].textContent = String(item.year);
      cells[1].textContent = money(item.receipts);
      cells[2].textContent = money(item.outlays);
      cells[3].textContent = money(item.deficit);
      cells[4].textContent = money(item.interest);
      cells[5].textContent = percent(item.interestShare);
      tableBody.append(row);
    }

    const width = 760;
    const height = 420;
    const margin = { top: 28, right: 118, bottom: 32, left: 48 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const x = d3.scaleLinear().domain([2016, 2026]).range([0, innerWidth]);
    const y = d3.scaleLinear().domain([0, d3.max(series, item => item.outlays) * 1.12]).nice().range([innerHeight, 0]);
    const svg = d3.select(stage.querySelector('.history-plot')).append('svg')
      .attr('class', 'history-svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'group')
      .attr('aria-label', 'Money earned and money spent, fiscal years 2016 through 2026');
    const plot = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const yearStep = x(2017) - x(2016);
    const periods = [
      { start: 2022, end: 2022, label: 'Narrower', fill: '#c5d2c4' },
      { start: 2023, end: 2026, label: 'Opens again', fill: '#efd3c4' },
    ];
    // Ticks are September 30. March 11, 2020 is 163 days into the leap-year fiscal year; May 5, 2023 is 217 days into the next.
    const march2020 = 2019 + 163 / 366;
    const may2023 = 2022 + 217 / 365;
    const along = (yearValue, field) => {
      const start = at(Math.floor(yearValue));
      const end = at(Math.floor(yearValue) + 1);
      const t = yearValue - Math.floor(yearValue);
      return start[field] + (end[field] - start[field]) * t;
    };
    plot.append('rect').attr('class', 'history-covid').attr('fill', '#efd0c0').attr('stroke', 'none')
      .attr('x', x(march2020)).attr('y', 0).attr('width', x(may2023) - x(march2020)).attr('height', innerHeight);
    const periodLayer = plot.append('g').attr('class', 'history-periods');
    for (const period of periods) {
      const x0 = period.start === 2016 ? 0 : x(period.start) - yearStep / 2;
      const x1 = period.end === 2026 ? innerWidth : x(period.end) + yearStep / 2;
      periodLayer.append('rect').attr('fill', period.fill).attr('x', x0).attr('y', 0).attr('width', x1 - x0).attr('height', innerHeight);
      periodLayer.append('text').attr('class', 'history-period-label').attr('fill', '#3e5248').attr('text-anchor', 'middle')
        .attr('x', (x0 + x1) / 2).attr('y', 14).text(period.label);
    }
    plot.append('g').attr('class', 'history-axis y').call(d3.axisLeft(y).ticks(4).tickSize(-innerWidth).tickFormat(value => value === 0 ? '$0' : `$${Number((value / 1e12).toFixed(1))}T`)).call(group => group.select('.domain').remove());
    const xAxis = plot.append('g').attr('class', 'history-axis x').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).tickValues(series.map(item => item.year)).tickFormat(d3.format('d')));
    plot.append('path').attr('class', 'history-band').attr('fill', '#e7a88a').attr('stroke', 'none')
      .attr('d', d3.area().x(item => x(item.year)).y0(item => y(item.receipts)).y1(item => y(item.outlays))(series));
    const line = field => d3.line().x(item => x(item.year)).y(item => y(item[field]))(series);
    plot.append('path').attr('class', 'history-line history-earned').attr('fill', 'none').attr('stroke', '#2f6b52').attr('stroke-width', 2.5).attr('d', line('receipts'));
    plot.append('path').attr('class', 'history-line history-spent').attr('fill', 'none').attr('stroke', '#1c2d29').attr('stroke-width', 2.5).attr('d', line('outlays'));
    const stackLayers = [
      { key: 'social', name: 'Social Security', fill: '#1f4d3d' },
      { key: 'medicare', name: 'Medicare', fill: '#2f6b52' },
      { key: 'health', name: 'Health', fill: '#4d8668' },
      { key: 'defense', name: 'Defense', fill: '#6da184' },
      { key: 'income', name: 'Income security', fill: '#8fb89d' },
      { key: 'veterans', name: 'Veterans', fill: '#b7d0c2' },
      { key: 'other', name: 'Other spending', fill: '#d7e4dc' },
      { key: 'interest', name: 'Net interest', fill: '#b65b3e' },
    ];
    const stacked = d3.stack().keys(stackLayers.map(layer => layer.key))(series);
    const stackArea = d3.area().x(item => x(item.data.year)).y0(item => y(item[0])).y1(item => y(item[1]));
    const stackGroup = plot.append('g').attr('class', 'history-stack');
    stacked.forEach((band, index) => {
      const layer = stackLayers[index];
      stackGroup.append('path').attr('class', 'history-stack-area').attr('data-key', layer.key)
        .attr('fill', layer.fill).attr('stroke', '#f7f8f1').attr('stroke-width', 0.6).attr('d', stackArea(band))
        .attr('tabindex', -1).attr('role', 'button').attr('aria-label', layer.name)
        .attr('aria-pressed', layer.key === 'interest' ? 'true' : 'false');
      const end = band.at(-1);
      const mid = (end[0] + end[1]) / 2;
      const text = stackGroup.append('text').attr('class', 'history-stack-label').attr('data-key', layer.key)
        .attr('fill', layer.key === 'interest' ? '#7a3424' : '#1c2d29')
        .attr('x', x(last.year) + 8).attr('y', y(mid) + (layer.key === 'interest' ? -6 : 4));
      text.append('tspan').attr('x', x(last.year) + 8).text(layer.name);
      if (layer.key === 'interest') text.append('tspan').attr('x', x(last.year) + 8).attr('dy', 12).text(money(last.interest));
    });
    const bands = new Map(stacked.map((band, index) => [stackLayers[index].key, band]));
    const yearGuide = stackGroup.append('g').attr('class', 'history-year-guide').attr('opacity', 0);
    yearGuide.append('rect').attr('class', 'history-year-band').attr('fill', '#b65b3e').attr('opacity', 0.16).attr('y', 0).attr('height', innerHeight);
    yearGuide.append('line').attr('class', 'history-year-rule').attr('fill', 'none').attr('stroke', '#7a3424').attr('stroke-width', 1.25).attr('y1', 0).attr('y2', innerHeight);
    yearGuide.append('line').attr('class', 'history-year-level').attr('fill', 'none').attr('stroke', '#7a3424').attr('stroke-width', 4);
    const shareMarks = stackGroup.append('g').attr('class', 'history-share-marks');
    let chosen = 'interest';
    const drawShareMarks = key => {
      const band = bands.get(key);
      const climb = band.filter(point => point.data.year >= 2022);
      const startShare = 100 * y2022[key] / y2022.outlays;
      const endShare = 100 * last[key] / last.outlays;
      const rise = endShare - startShare;
      shareMarks.selectAll('*').remove();
      shareMarks.append('path').attr('fill', 'none').attr('stroke', '#7a3424').attr('stroke-width', 1.4).attr('stroke-dasharray', '2.5 2.5')
        .attr('d', d3.line().x(point => x(point.data.year)).y(point => y((point[0] + point[1]) / 2))(climb));
      const markShare = (point, labelText) => {
        const px = x(point.data.year);
        shareMarks.append('circle').attr('fill', '#f7f8f1').attr('stroke', '#7a3424').attr('stroke-width', 2)
          .attr('cx', px).attr('cy', y((point[0] + point[1]) / 2)).attr('r', 4.5);
        shareMarks.append('text').attr('class', 'history-share-label').attr('fill', '#7a3424').attr('text-anchor', 'end')
          .attr('x', px - 8).attr('y', Math.max(12, y(point[1]) - 8)).text(labelText);
      };
      markShare(climb[0], percent(startShare));
      markShare(climb.at(-1), percent(endShare));
      const middle = climb.find(point => point.data.year === 2024);
      shareMarks.append('text').attr('class', 'history-share-label').attr('fill', '#7a3424').attr('text-anchor', 'middle')
        .attr('x', x(2024)).attr('y', Math.max(13, y(middle[1]) - 14))
        .text(`${rise >= 0 ? '+' : ''}${rise.toFixed(1)} points`);
      stackGroup.selectAll('.history-stack-area, .history-stack-label').classed('is-chosen', function chosenLayer() { return this.dataset.key === key; });
      stackGroup.selectAll('.history-stack-area').attr('aria-pressed', function pressed() { return this.dataset.key === key ? 'true' : 'false'; });
    };
    const shareNote = key => {
      const layer = stackLayers.find(entry => entry.key === key);
      const startShare = 100 * y2022[key] / y2022.outlays;
      const endShare = 100 * last[key] / last.outlays;
      if (key === 'interest') return `Net interest rose from ${percent(startShare)} of money spent in FY2022 to ${percent(endShare)} in FY2026, the largest jump in the stack.`;
      return `${layer.name} went from ${percent(startShare)} of money spent in FY2022 to ${percent(endShare)} in FY2026.`;
    };
    drawShareMarks(chosen);
    const tooltip = document.createElement('div');
    tooltip.className = 'history-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.hidden = true;
    stage.append(tooltip);
    const yearAt = event => {
      const [px] = d3.pointer(event, plot.node());
      return Math.max(2016, Math.min(2026, Math.round(x.invert(px))));
    };
    const hideLayer = () => {
      stackGroup.classed('is-active', false);
      stackGroup.selectAll('.is-hot').classed('is-hot', false);
      yearGuide.attr('opacity', 0);
      xAxis.selectAll('.tick').classed('is-year', false);
      tooltip.hidden = true;
    };
    const showLayer = (key, year, clientX, clientY) => {
      const item = at(year);
      const layer = stackLayers.find(entry => entry.key === key);
      const amount = item[key];
      const share = 100 * amount / item.outlays;
      tooltip.replaceChildren();
      const kicker = document.createElement('span');
      kicker.className = 'history-tooltip-kicker';
      kicker.textContent = `FY${year}`;
      const heading = document.createElement('strong');
      heading.textContent = layer.name;
      const amountLine = document.createElement('p');
      amountLine.className = 'history-tooltip-amount';
      amountLine.textContent = money(amount);
      const shareLine = document.createElement('p');
      shareLine.textContent = `${percent(share)} of money spent`;
      tooltip.append(kicker, heading, amountLine, shareLine);
      const point = bands.get(key).find(entry => entry.data.year === year);
      const px = x(year);
      const bandStart = Math.max(0, px - yearStep / 2);
      const bandEnd = Math.min(innerWidth, px + yearStep / 2);
      yearGuide.attr('opacity', 1);
      yearGuide.select('.history-year-band').attr('x', bandStart).attr('width', bandEnd - bandStart);
      yearGuide.select('.history-year-rule').attr('x1', px).attr('x2', px);
      yearGuide.select('.history-year-level').attr('x1', 0).attr('x2', 0).attr('y1', y(point[0])).attr('y2', y(point[1]));
      xAxis.selectAll('.tick').classed('is-year', datum => Number(datum) === year);
      if (key === 'interest') {
        const jump = document.createElement('p');
        jump.className = 'history-tooltip-note';
        jump.textContent = 'The largest rise in the stack.';
        tooltip.append(jump);
      }
      if (key === 'other') {
        const note = document.createElement('p');
        note.className = 'history-tooltip-note';
        note.textContent = 'Smaller functions, including the offsets that reduce the total.';
        tooltip.append(note);
      }
      tooltip.hidden = false;
      const left = clientX + 16 + tooltip.offsetWidth > window.innerWidth ? clientX - tooltip.offsetWidth - 12 : clientX + 16;
      const top = clientY + 16 + tooltip.offsetHeight > window.innerHeight ? clientY - tooltip.offsetHeight - 12 : clientY + 16;
      tooltip.style.left = `${Math.max(8, left)}px`;
      tooltip.style.top = `${Math.max(8, top)}px`;
      stackGroup.classed('is-active', true);
      stackGroup.selectAll('.history-stack-area, .history-stack-label').classed('is-hot', function hot() { return this.dataset.key === key; });
    };
    const chooseLayer = key => {
      chosen = key;
      drawShareMarks(key);
      if (current === 'interest') focus.textContent = shareNote(key);
    };
    stackGroup.selectAll('.history-stack-area')
      .on('pointerenter pointermove', (event) => showLayer(event.currentTarget.dataset.key, yearAt(event), event.clientX, event.clientY))
      .on('click', event => chooseLayer(event.currentTarget.dataset.key))
      .on('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        chooseLayer(event.currentTarget.dataset.key);
      })
      .on('focus', event => {
        const box = event.currentTarget.getBoundingClientRect();
        showLayer(event.currentTarget.dataset.key, 2026, box.right - 20, box.top + 20);
      })
      .on('blur', hideLayer);
    stackGroup.on('pointerleave', hideLayer);
    const label = (cls, color, field, title, amount, item, dy) => {
      const pointY = y(item[field]);
      const text = plot.append('text').attr('class', `history-label ${cls}`).attr('fill', color);
      text.append('tspan').attr('x', x(item.year) + 10).attr('y', pointY + dy).text(title);
      text.append('tspan').attr('x', x(item.year) + 10).attr('dy', 14).text(amount);
    };
    label('history-label-spent', '#1c2d29', 'outlays', 'Money spent', money(last.outlays), last, -2);
    label('history-label-earned', '#2f6b52', 'receipts', 'Money earned', money(last.receipts), last, -2);
    label('history-label-start', '#1c2d29', 'outlays', 'Money spent', money(first.outlays), first, -28);
    plot.append('text').attr('class', 'history-label history-label-start').attr('fill', '#2f6b52')
      .attr('x', x(first.year) + 10).attr('y', y(first.receipts) + 16)
      .text(`Money earned ${money(first.receipts)}`);
    const callout = ({ group, px, py, lx, ly, lines, anchor }) => {
      const note = plot.append('g').attr('class', group);
      const dx = lx - px;
      const dy = ly - py;
      const len = Math.hypot(dx, dy) || 1;
      note.append('line').attr('fill', 'none').attr('stroke', '#7a3424').attr('stroke-width', 1.25)
        .attr('x1', px + dx / len * 6).attr('y1', py + dy / len * 6)
        .attr('x2', lx - dx / len * 12).attr('y2', ly - dy / len * 12);
      note.append('circle').attr('fill', '#7a3424').attr('stroke', 'none').attr('cx', px).attr('cy', py).attr('r', 3.5);
      const text = note.append('text').attr('class', group === 'history-gap' ? 'history-gap-note' : 'history-spend-label')
        .attr('fill', '#7a3424').attr('text-anchor', anchor).attr('x', lx).attr('y', ly);
      lines.forEach((lineText, index) => {
        const tspan = text.append('tspan').attr('x', lx).text(lineText);
        if (index) tspan.attr('dy', 12);
      });
    };
    callout({
      group: 'history-covid',
      px: x(march2020),
      py: y(along(march2020, 'outlays')),
      lx: x(march2020) - 28,
      ly: 48,
      lines: ['WHO declares pandemic'],
      anchor: 'end',
    });
    callout({
      group: 'history-covid',
      px: x(y2020.year),
      py: y(y2020.outlays),
      lx: x(y2020.year) + 22,
      ly: y(y2020.outlays) - 36,
      lines: ['Spending spike', money(y2020.outlays)],
      anchor: 'start',
    });
    callout({
      group: 'history-covid',
      px: x(may2023),
      py: y(along(may2023, 'outlays')),
      lx: x(may2023) + 26,
      ly: 40,
      lines: ['WHO declares an end to', 'the public health emergency'],
      anchor: 'start',
    });
    callout({
      group: 'history-gap',
      px: x(widest.year),
      py: (y(widest.receipts) + y(widest.outlays)) / 2,
      lx: x(widest.year) + 36,
      ly: (y(widest.receipts) + y(widest.outlays)) / 2 - 28,
      lines: ['The deficit', money(widest.deficit)],
      anchor: 'start',
    });

    const steps = [...section.querySelectorAll('.history-step')];
    const title = stage.querySelector('.history-index');
    const focus = stage.querySelector('.history-focus');
    const notes = {
    };
    let current = null;
    function show(step) {
      if (!STEPS.includes(step) || step === current) return;
      current = step;
      svg.attr('class', `history-svg is-${step}`);
      stackGroup.selectAll('.history-stack-area').attr('tabindex', step === 'interest' ? 0 : -1);
      if (step !== 'interest') hideLayer();
      steps.forEach(item => item.classList.toggle('is-current', item.dataset.step === step));
      title.textContent = steps.find(item => item.dataset.step === step)?.querySelector('span')?.textContent || '';
      focus.textContent = step === 'interest' ? shareNote(chosen) : (notes[step] || '');
    }
    if ('IntersectionObserver' in window) {
      const visible = new Map();
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) visible.set(entry.target, entry);
        const ranked = [...visible.values()].filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (ranked.length) show(ranked[0].target.dataset.step);
      }, { rootMargin: '-25% 0px -50% 0px', threshold: [0.15, 0.4, 0.75] });
      steps.forEach(step => observer.observe(step));
    }
    show('baseline');
  } catch (error) {
    console.error('History chart:', error);
    stage.innerHTML = '<p class="history-message" role="alert">The history chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

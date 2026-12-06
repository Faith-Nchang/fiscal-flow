// Annual receipts use September FYTD values; structural rows and totals are excluded.
const CATEGORIES = [
  { code: '1.1', name: 'Individual income taxes' },
  { code: 'social', name: 'Social insurance & retirement', children: ['1.3.1', '1.3.2', '1.3.3'] },
  { code: '1.2', name: 'Corporate income taxes' },
  { code: '1.6', name: 'Customs duties' },
  { code: '1.4', name: 'Excise taxes' },
  { code: '1.7', name: 'Miscellaneous receipts' },
  { code: '1.5', name: 'Estate and gift taxes' },
];
const CHILD_NAMES = { '1.3.1': 'Employment and general retirement', '1.3.2': 'Unemployment insurance', '1.3.3': 'Other retirement' };

function prepareData(rows) {
  const years = new Map();
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2016 || year > 2026) continue;
    const code = row['Sequence Number Code'];
    if (!years.has(year)) years.set(year, new Map());
    if (years.get(year).has(code)) throw new Error('Duplicate annual category');
    if (row['Data Type Code'] === 'S') continue;
    const amount = Number(row['Current FYTD Receipt or Outlay Amount']);
    if (!Number.isFinite(amount) || row['Current FYTD Receipt or Outlay Amount'] === 'null') throw new Error('Invalid annual amount');
    years.get(year).set(code, amount);
  }
  for (let year = 2016; year <= 2026; year++) {
    const records = years.get(year);
    const required = ['1.8', ...CATEGORIES.flatMap(c => c.children || [c.code])];
    if (!records || required.some(code => !records.has(code)) || records.get('1.8') <= 0) throw new Error(`Missing annual data for ${year}`);
    const sum = required.slice(1).reduce((total, code) => total + records.get(code), 0);
    if (Math.abs(sum - records.get('1.8')) > 0.1) throw new Error(`Revenue totals do not reconcile for ${year}`);
  }
  return years;
}

const money = value => {
  const abs = Math.abs(value);
  const amount = abs >= 1e12 ? `$${(abs / 1e12).toFixed(2)}T` : `$${(abs / 1e9).toFixed(1)}B`;
  return value < 0 ? `−${amount}` : amount;
};
const percent = (amount, total) => `${(100 * amount / total).toFixed(1)}%`;

export async function initRevenue() {
  const stage = document.querySelector('#revenue .visual-stage');
  if (!stage) return;
  stage.classList.add('revenue-stage');
  stage.setAttribute('aria-label', 'Federal revenue by source');
  stage.innerHTML = '<p class="revenue-message" role="status">Loading Treasury revenue data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const years = prepareData(await d3.csv('data/MTS_fiscal_data.csv'));
    stage.innerHTML = `<div class="revenue-header"><div><p class="revenue-kicker">THE REVENUE PICTURE</p><h3>Where revenue begins</h3></div></div>
      <div class="revenue-year"><div class="revenue-year-heading"><label for="revenue-year">FISCAL YEAR</label><output id="revenue-year-value" for="revenue-year">FY 2026</output></div><div class="revenue-timeline"><button class="revenue-play" type="button" aria-label="Play years" aria-pressed="false"><span class="play-icon" aria-hidden="true">▶</span><span class="play-label">Play</span></button><div class="revenue-slider"><input id="revenue-year" type="range" min="2016" max="2026" step="1" value="2026" aria-valuetext="Fiscal year 2026"><div class="revenue-year-ends" aria-hidden="true"><span>2016</span><span>2026</span></div></div><button class="revenue-reset" type="button" aria-label="Reset to latest available fiscal year, 2026">Latest <span aria-hidden="true">↺</span></button></div></div>
      <p class="revenue-intro">Hover, focus, or select a source for details. Press Escape to close.</p>
      <p class="revenue-insight"></p>
      <div class="revenue-axis" aria-hidden="true"><span class="revenue-scale-label"></span><span>SHARE OF TOTAL</span></div>
      <div class="revenue-chart" aria-label="Revenue categories"></div>
      <div class="revenue-tooltip" id="revenue-tooltip" role="tooltip" hidden></div>
      <p class="revenue-source">Annual fiscal-year-to-date totals · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;
    const select = stage.querySelector('#revenue-year');
    const play = stage.querySelector('.revenue-play');
    const reset = stage.querySelector('.revenue-reset');
    const yearValue = stage.querySelector('#revenue-year-value');
    const chart = stage.querySelector('.revenue-chart');
    const tooltip = stage.querySelector('.revenue-tooltip');
    const categoryAmount = (values, category) => category.children ? d3.sum(category.children, code => values.get(code)) : values.get(category.code);
    const allAmounts = [...years.values()].flatMap(values => CATEGORIES.map(category => categoryAmount(values, category)));
    const minAmount = Math.min(0, d3.min(allAmounts)), maxAmount = Math.max(0, d3.max(allAmounts));
    const scale = d3.scaleLinear().domain(minAmount === maxAmount ? [0, 1] : [minAmount, maxAmount]).range([0, 100]);
    stage.querySelector('.revenue-scale-label').textContent = `FIXED SCALE ${money(minAmount)} TO ${money(maxAmount)} · NOMINAL`;
    let selected = null, highlighted = null, activeCode = null, timer = null;
    function stopPlayback() {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      play.setAttribute('aria-pressed', 'false');
      play.setAttribute('aria-label', 'Play years');
      play.querySelector('.play-icon').textContent = '▶';
      play.querySelector('.play-label').textContent = 'Play';
    }
    function showTooltip(code, anchor) {
      const year = Number(select.value), values = years.get(year), total = values.get('1.8');
      const category = CATEGORIES.find(item => item.code === code);
      if (!category || !anchor) return;
      const amount = category.children ? d3.sum(category.children, child => values.get(child)) : values.get(code);
      activeCode = code;
      tooltip.replaceChildren();
      const kicker = document.createElement('span');
      kicker.className = 'tooltip-kicker';
      kicker.textContent = `FEDERAL RECEIPTS  /  FY ${year}`;
      const heading = document.createElement('strong');
      heading.textContent = category.name;
      const metrics = document.createElement('div');
      metrics.className = 'tooltip-metrics';
      const valueMetric = document.createElement('div');
      const shareMetric = document.createElement('div');
      valueMetric.innerHTML = '<span>AMOUNT</span><b></b>';
      shareMetric.innerHTML = '<span>SHARE OF RECEIPTS</span><b></b>';
      valueMetric.querySelector('b').textContent = money(amount);
      shareMetric.querySelector('b').textContent = percent(amount, total);
      metrics.append(valueMetric, shareMetric);
      tooltip.append(kicker, heading, metrics);
      if (category.children) {
        const caption = document.createElement('p');
        caption.className = 'tooltip-caption';
        caption.textContent = 'WITHIN THIS SOURCE · NOMINAL DOLLARS';
        tooltip.append(caption);
        const childValues = category.children.map(child => ({ name: CHILD_NAMES[child], amount: values.get(child) }));
        const min = Math.min(0, d3.min(childValues, d => d.amount));
        const max = Math.max(0, d3.max(childValues, d => d.amount));
        const scale = d3.scaleLinear().domain(min === max ? [0, 1] : [min, max]).range([0, 100]);
        const rows = d3.select(tooltip).append('div').attr('class', 'tooltip-components')
          .selectAll('div.tooltip-component').data(childValues).join('div').attr('class', 'tooltip-component');
        const labels = rows.append('div').attr('class', 'tooltip-component-label');
        labels.append('span').text(d => d.name);
        labels.append('span').text(d => money(d.amount));
        const tracks = rows.append('div').attr('class', 'tooltip-track').attr('aria-hidden', 'true');
        tracks.append('span').attr('class', 'tooltip-zero').style('left', `${scale(0)}%`);
        tracks.append('span').attr('class', 'tooltip-bar')
          .style('left', d => `${Math.min(scale(0), scale(d.amount))}%`)
          .style('width', d => `${Math.abs(scale(d.amount) - scale(0))}%`);
      }
      tooltip.hidden = false;
      const anchorRect = anchor.getBoundingClientRect();
      const left = anchorRect.left + anchorRect.width / 2 - tooltip.offsetWidth / 2;
      tooltip.style.left = `${Math.max(12, Math.min(window.innerWidth - tooltip.offsetWidth - 12, left))}px`;
      const above = anchorRect.top - tooltip.offsetHeight - 10;
      const below = anchorRect.bottom + 10;
      tooltip.style.top = `${above >= 12 ? above : Math.min(below, Math.max(12, window.innerHeight - tooltip.offsetHeight - 12))}px`;
      d3.select(chart).selectAll('.revenue-row').attr('aria-describedby', d => d.code === code ? 'revenue-tooltip' : null);
    }
    function hideTooltip() {
      activeCode = null;
      tooltip.hidden = true;
      d3.select(chart).selectAll('.revenue-row').attr('aria-describedby', null);
    }
    function update() {
      const year = Number(select.value), values = years.get(year), total = values.get('1.8');
      yearValue.value = `FY ${year}`;
      yearValue.textContent = `FY ${year}`;
      select.setAttribute('aria-valuetext', `Fiscal year ${year}`);
      const entries = CATEGORIES.map(category => ({ ...category, amount: categoryAmount(values, category) }));
      const largest = entries.reduce((best, item) => item.amount > best.amount ? item : best);
      stage.querySelector('.revenue-insight').textContent = `Largest source in FY${year}: ${largest.name}, ${percent(largest.amount, total)} of receipts.`;
      const visible = entries;
      const buttons = d3.select(chart).selectAll('button.revenue-row')
        .data(visible, d => d.code)
        .join(enter => {
          const button = enter.append('button').attr('type', 'button').attr('class', 'revenue-row');
          button.html('<span class="revenue-name"></span><span class="revenue-measure"><span class="revenue-track"><span class="revenue-zero"></span><span class="revenue-bar"></span></span><span class="revenue-value"></span></span><span class="revenue-share"></span>');
          return button;
        })
        .attr('data-code', d => d.code)
        .classed('is-highlighted', d => d.code === (selected || highlighted))
        .attr('aria-pressed', d => String(selected === d.code))
        .attr('aria-label', d => `${d.name}: ${money(d.amount)}, ${percent(d.amount, total)} of FY ${year} receipts`)
        .on('mouseenter focus', (event, d) => { if (!selected) showTooltip(d.code, event.currentTarget); })
        .on('mouseleave blur', () => { if (!selected) hideTooltip(); })
        .on('click', (event, d) => { selected = selected === d.code ? null : d.code; update(); if (selected) showTooltip(d.code, event.currentTarget); else hideTooltip(); });
      buttons.select('.revenue-name').text(d => d.name);
      buttons.select('.revenue-zero').style('left', `${scale(0)}%`);
      buttons.select('.revenue-bar')
        .style('left', d => `${Math.min(scale(0), scale(d.amount))}%`)
        .style('width', d => `${Math.abs(scale(d.amount) - scale(0))}%`);
      buttons.select('.revenue-value').text(d => money(d.amount));
      buttons.select('.revenue-share').text(d => percent(d.amount, total));
    }
    function updateYear() {
      update();
      if (activeCode) showTooltip(activeCode, [...chart.querySelectorAll('.revenue-row')].find(row => row.dataset.code === activeCode));
    }
    select.addEventListener('pointerdown', stopPlayback);
    select.addEventListener('input', () => { stopPlayback(); updateYear(); });
    reset.addEventListener('click', () => { stopPlayback(); select.value = select.max; updateYear(); });
    play.addEventListener('click', () => {
      if (timer !== null) { stopPlayback(); return; }
      if (Number(select.value) >= Number(select.max)) { select.value = select.min; updateYear(); }
      play.setAttribute('aria-pressed', 'true');
      play.setAttribute('aria-label', 'Pause years');
      play.querySelector('.play-icon').textContent = '❚❚';
      play.querySelector('.play-label').textContent = 'Pause';
      timer = window.setInterval(() => {
        select.value = String(Number(select.value) + 1);
        updateYear();
        if (Number(select.value) >= Number(select.max)) stopPlayback();
      }, 1200);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
    stage.addEventListener('keydown', event => { if (event.key === 'Escape') { selected = null; hideTooltip(); update(); } });
    const reposition = () => { if (activeCode) showTooltip(activeCode, [...chart.querySelectorAll('.revenue-row')].find(row => row.dataset.code === activeCode)); };
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, { passive: true });
    document.addEventListener('pointerdown', event => {
      if (selected && !event.target.closest('.revenue-row')) { selected = null; hideTooltip(); update(); }
    });
    update();
    const steps = document.querySelectorAll('#revenue .story-step');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          highlighted = entry.target === steps[0] ? '1.1' : null;
          chart.querySelectorAll('.revenue-row').forEach(row => row.classList.toggle('is-highlighted', row.dataset.code === (selected || highlighted)));
        }
      }, { rootMargin: '-25% 0px -55% 0px', threshold: 0 });
      steps.forEach(step => observer.observe(step));
    }
  } catch (error) {
    console.error('Revenue chart:', error);
    stage.innerHTML = '<p class="revenue-message" role="alert">The revenue chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

// Annual outlays use September FYTD values. Headers and the net total are excluded from the bars.
const FUNCTIONS = [
  { code: '2.1', short: 'National defense' },
  { code: '2.2', short: 'International affairs' },
  { code: '2.3', short: 'Science, space & technology' },
  { code: '2.4', short: 'Energy' },
  { code: '2.5', short: 'Natural resources & environment' },
  { code: '2.6', short: 'Agriculture' },
  { code: '2.7', short: 'Commerce & housing credit' },
  { code: '2.8', short: 'Transportation' },
  { code: '2.9', short: 'Community & regional development' },
  { code: '2.10', short: 'Education, training & social services' },
  { code: '2.11', short: 'Health' },
  { code: '2.12', short: 'Medicare' },
  { code: '2.13', short: 'Income security' },
  { code: '2.14', short: 'Social Security' },
  { code: '2.15', short: 'Veterans benefits & services' },
  { code: '2.16', short: 'Administration of justice' },
  { code: '2.17', short: 'General government' },
  { code: '2.18', short: 'Net interest' },
  { code: '2.19', short: 'Undistributed offsetting receipts' },
];

function prepareData(rows) {
  const years = new Map();
  const shortName = new Map(FUNCTIONS.map(item => [item.code, item.short]));
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2016 || year > 2026) continue;
    const code = row['Sequence Number Code'];
    if (!years.has(year)) years.set(year, new Map());
    if (years.get(year).has(code)) throw new Error('Duplicate annual category');
    if (row['Data Type Code'] === 'S') continue;
    const raw = row['Current FYTD Receipt or Outlay Amount'];
    const amount = Number(raw);
    if (!Number.isFinite(amount) || raw === 'null') throw new Error('Invalid annual amount');
    years.get(year).set(code, { amount, name: row['Classification Description'] });
  }
  for (let year = 2016; year <= 2026; year++) {
    const records = years.get(year);
    const required = ['2.20', ...FUNCTIONS.map(item => item.code)];
    if (!records || required.some(code => !records.has(code)) || records.get('2.20').amount <= 0) throw new Error(`Missing annual data for ${year}`);
    for (const code of FUNCTIONS.map(item => item.code)) {
      if (!shortName.has(code) || !records.get(code).name) throw new Error(`Missing function name ${code}`);
    }
    if (records.get('2.20').name !== 'Total') throw new Error(`Unexpected outlay total for ${year}`);
    const sum = FUNCTIONS.reduce((total, item) => total + records.get(item.code).amount, 0);
    if (Math.abs(sum - records.get('2.20').amount) > 0.1) throw new Error(`Outlay totals do not reconcile for ${year}`);
  }
  return years;
}

const money = value => {
  const abs = Math.abs(value);
  const amount = abs >= 1e12 ? `$${(abs / 1e12).toFixed(2)}T` : `$${(abs / 1e9).toFixed(1)}B`;
  return value < 0 ? `−${amount}` : amount;
};
const percent = (amount, total) => {
  const text = `${(100 * amount / total).toFixed(1)}%`;
  return amount < 0 ? text.replace('-', '−') : text;
};

export async function initFlow() {
  const stage = document.querySelector('#flow .visual-stage');
  if (!stage) return;
  stage.classList.add('flow-stage');
  stage.setAttribute('aria-label', 'Federal spending by function');
  stage.innerHTML = '<p class="flow-message" role="status">Loading Treasury spending data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const years = prepareData(await d3.csv('data/MTS_fiscal_data.csv'));
    stage.innerHTML = `<div class="flow-header"><div><p class="flow-kicker">THE SPENDING PICTURE</p><h3>Where the money goes</h3></div></div>
      <div class="flow-year"><div class="flow-year-heading"><label for="flow-year">FISCAL YEAR</label><output id="flow-year-value" for="flow-year">FY 2026</output></div><div class="flow-timeline"><button class="flow-play" type="button" aria-label="Play years" aria-pressed="false"><span class="play-icon" aria-hidden="true">▶</span><span class="play-label">Play</span></button><div class="flow-slider"><input id="flow-year" type="range" min="2016" max="2026" step="1" value="2026" aria-valuetext="Fiscal year 2026"><div class="flow-year-ends" aria-hidden="true"><span>2016</span><span>2026</span></div></div><button class="flow-reset" type="button" aria-label="Reset to latest available fiscal year, 2026">Latest <span aria-hidden="true">↺</span></button></div></div>
      <p class="flow-intro">Bars to the right of zero are spending functions, ranked from largest to smallest. Bars to the left are offsets: negative amounts that reduce net outlays. Hover, focus, or select a row for details. Press Escape to close.</p>
      <p class="flow-equation" aria-live="polite"></p>
      <p class="flow-note">Shares use net outlays as the denominator, so positive shares can add to more than 100%.</p>
      <div class="flow-legend"><span><i class="flow-swatch is-spend" aria-hidden="true"></i>Spending function</span><span><i class="flow-swatch is-offset" aria-hidden="true"></i>Offset</span></div>
      <p class="flow-scale"></p>
      <div class="flow-chart">
        <div class="flow-axis" aria-hidden="true"><span></span><span class="flow-axis-track"><span class="flow-axis-zero">$0</span></span><span></span><span>SHARE</span></div>
        <section class="flow-block" aria-labelledby="flow-spending-heading"><h4 id="flow-spending-heading">Spending functions</h4><div class="flow-rows" data-group="spending"></div></section>
        <section class="flow-block" aria-labelledby="flow-offset-heading"><h4 id="flow-offset-heading">Offsets</h4><div class="flow-rows" data-group="offsets"></div></section>
      </div>
      <div class="flow-tooltip" id="flow-tooltip" role="tooltip" hidden></div>
      <p class="flow-source">Annual fiscal-year-to-date totals · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;
    const select = stage.querySelector('#flow-year');
    const play = stage.querySelector('.flow-play');
    const reset = stage.querySelector('.flow-reset');
    const yearValue = stage.querySelector('#flow-year-value');
    const equation = stage.querySelector('.flow-equation');
    const tooltip = stage.querySelector('#flow-tooltip');
    const spendingRows = stage.querySelector('[data-group="spending"]');
    const offsetRows = stage.querySelector('[data-group="offsets"]');
    const amounts = [...years.values()].flatMap(records => FUNCTIONS.map(item => records.get(item.code).amount));
    const minAmount = Math.min(0, d3.min(amounts));
    const maxAmount = Math.max(0, d3.max(amounts));
    const scale = d3.scaleLinear().domain(minAmount === maxAmount ? [0, 1] : [minAmount, maxAmount]).range([0, 100]);
    stage.querySelector('.flow-scale').textContent = `FIXED SCALE ${money(minAmount)} TO ${money(maxAmount)} · NOMINAL`;
    stage.querySelector('.flow-axis-zero').style.left = `${scale(0)}%`;
    let selected = null, activeCode = null, timer = null;

    function entriesFor(records) {
      return FUNCTIONS.map(item => {
        const record = records.get(item.code);
        return { code: item.code, short: item.short, name: record.name, amount: record.amount };
      });
    }
    function stopPlayback() {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      play.setAttribute('aria-pressed', 'false');
      play.setAttribute('aria-label', 'Play years');
      play.querySelector('.play-icon').textContent = '▶';
      play.querySelector('.play-label').textContent = 'Play';
    }
    function showTooltip(code, anchor) {
      const year = Number(select.value);
      const records = years.get(year);
      const total = records.get('2.20').amount;
      const entry = entriesFor(records).find(item => item.code === code);
      if (!entry || !anchor) return;
      activeCode = code;
      tooltip.replaceChildren();
      const kicker = document.createElement('span');
      kicker.className = 'tooltip-kicker';
      kicker.textContent = `FEDERAL OUTLAYS  /  FY ${year}`;
      const heading = document.createElement('strong');
      heading.textContent = entry.name;
      const metrics = document.createElement('div');
      metrics.className = 'tooltip-metrics';
      const valueMetric = document.createElement('div');
      const shareMetric = document.createElement('div');
      valueMetric.innerHTML = '<span>AMOUNT</span><b></b>';
      shareMetric.innerHTML = '<span>SHARE OF NET OUTLAYS</span><b></b>';
      valueMetric.querySelector('b').textContent = money(entry.amount);
      shareMetric.querySelector('b').textContent = percent(entry.amount, total);
      metrics.append(valueMetric, shareMetric);
      const caption = document.createElement('p');
      caption.className = 'tooltip-caption';
      caption.textContent = entry.amount < 0
        ? `This offset reduces net outlays by ${money(Math.abs(entry.amount))}. It is included in the net total of ${money(total)}.`
        : `Included in FY ${year} net outlays of ${money(total)}.`;
      tooltip.append(kicker, heading, metrics, caption);
      tooltip.hidden = false;
      const anchorRect = anchor.getBoundingClientRect();
      const left = anchorRect.left + anchorRect.width / 2 - tooltip.offsetWidth / 2;
      tooltip.style.left = `${Math.max(12, Math.min(window.innerWidth - tooltip.offsetWidth - 12, left))}px`;
      const above = anchorRect.top - tooltip.offsetHeight - 10;
      const below = anchorRect.bottom + 10;
      tooltip.style.top = `${above >= 12 ? above : Math.min(below, Math.max(12, window.innerHeight - tooltip.offsetHeight - 12))}px`;
      stage.querySelectorAll('.flow-row').forEach(row => {
        if (row.dataset.code === code) row.setAttribute('aria-describedby', 'flow-tooltip');
        else row.removeAttribute('aria-describedby');
      });
    }
    function hideTooltip() {
      activeCode = null;
      tooltip.hidden = true;
      stage.querySelectorAll('.flow-row').forEach(row => row.removeAttribute('aria-describedby'));
    }
    function renderGroup(container, entries, total, year, largestCode) {
      const buttons = d3.select(container).selectAll('button.flow-row')
        .data(entries, d => d.code)
        .join(enter => {
          const button = enter.append('button').attr('type', 'button').attr('class', 'flow-row');
          button.html('<span class="flow-name"></span><span class="flow-track"><span class="flow-zero"></span><span class="flow-bar"></span></span><span class="flow-value"></span><span class="flow-share"></span>');
          return button;
        });
      buttons.order();
      buttons
        .attr('data-code', d => d.code)
        .classed('is-offset', d => d.amount < 0)
        .classed('is-highlighted', d => d.code === selected)
        .attr('aria-pressed', d => String(selected === d.code))
        .attr('aria-label', d => `${d.amount < 0 ? 'Offset' : 'Spending function'}: ${d.name}, ${money(d.amount)}, ${percent(d.amount, total)} of FY ${year} net outlays.${d.code === largestCode ? ' Largest spending function.' : ''}${d.amount < 0 ? ` Reduces net outlays by ${money(Math.abs(d.amount))}.` : ''}`)
        .on('mouseenter focus', (event, d) => { if (!selected) showTooltip(d.code, event.currentTarget); })
        .on('mouseleave blur', () => { if (!selected) hideTooltip(); })
        .on('click', (event, d) => {
          selected = selected === d.code ? null : d.code;
          update();
          if (selected) showTooltip(d.code, event.currentTarget);
          else hideTooltip();
        });
      buttons.select('.flow-name').each(function applyName(d) {
        const name = d3.select(this);
        name.text(d.short);
        if (d.code === largestCode) name.append('em').text('Largest');
      });
      buttons.select('.flow-zero').style('left', `${scale(0)}%`);
      buttons.select('.flow-bar')
        .style('left', d => `${Math.min(scale(0), scale(d.amount))}%`)
        .style('width', d => `${Math.abs(scale(d.amount) - scale(0))}%`);
      buttons.select('.flow-value').text(d => money(d.amount));
      buttons.select('.flow-share').text(d => percent(d.amount, total));
      const empty = container.querySelector('.flow-empty');
      if (!entries.length) {
        if (!empty) {
          const note = document.createElement('p');
          note.className = 'flow-empty';
          note.textContent = 'No function reduced net outlays in this year.';
          container.append(note);
        }
      } else if (empty) empty.remove();
    }
    function update() {
      const year = Number(select.value);
      const records = years.get(year);
      const total = records.get('2.20').amount;
      const entries = entriesFor(records);
      const spending = entries.filter(item => item.amount >= 0).sort((a, b) => b.amount - a.amount);
      const offsets = entries.filter(item => item.amount < 0).sort((a, b) => a.amount - b.amount);
      const gross = spending.reduce((sum, item) => sum + item.amount, 0);
      const offsetTotal = offsets.reduce((sum, item) => sum + item.amount, 0);
      yearValue.value = `FY ${year}`;
      yearValue.textContent = `FY ${year}`;
      select.setAttribute('aria-valuetext', `Fiscal year ${year}`);
      equation.textContent = `Positive net functions ${money(gross)} − negative functions ${money(Math.abs(offsetTotal))} = net outlays ${money(total)}.`;
      renderGroup(spendingRows, spending, total, year, spending[0]?.code ?? null);
      renderGroup(offsetRows, offsets, total, year, null);
    }
    function updateYear() {
      update();
      if (!activeCode) return;
      const anchor = [...stage.querySelectorAll('.flow-row')].find(row => row.dataset.code === activeCode);
      if (anchor) showTooltip(activeCode, anchor);
      else hideTooltip();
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
    const reposition = () => {
      if (!activeCode) return;
      const anchor = [...stage.querySelectorAll('.flow-row')].find(row => row.dataset.code === activeCode);
      if (anchor) showTooltip(activeCode, anchor);
    };
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, { passive: true });
    document.addEventListener('pointerdown', event => {
      if (selected && !stage.contains(event.target)) { selected = null; hideTooltip(); update(); }
    });
    update();
  } catch (error) {
    console.error('Spending chart:', error);
    stage.innerHTML = '<p class="flow-message" role="alert">The spending chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

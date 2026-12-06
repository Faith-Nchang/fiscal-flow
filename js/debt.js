// Debt principal is the September 30 balance from the Schedules of Federal Debt.
// The deficit is the Table 9 gap for that fiscal year. Monthly borrowings are not summed.
const MILLION = 1e6;

function prepareDeficits(rows) {
  const years = new Map();
  for (const row of rows) {
    if (!/^\d{4}-09-30$/.test(row['Record Date'])) continue;
    const year = Number(row['Fiscal Year']);
    if (year < 2017 || year > 2026) continue;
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
  const deficits = new Map();
  for (let year = 2017; year <= 2026; year++) {
    const records = years.get(year);
    if (!records?.has('1.8') || !records.has('2.20')) throw new Error(`Missing annual totals for ${year}`);
    deficits.set(year, records.get('2.20') - records.get('1.8'));
  }
  return deficits;
}

function prepareBalances(rows) {
  const balances = new Map();
  for (const row of rows) {
    const match = /^Balance as of September 30, (\d{4})$/.exec(row['Security Class 1 Description']);
    if (!match) continue;
    const year = Number(match[1]);
    if (year < 2017 || year > 2026) continue;
    const holder = row['Debt Holder Type'];
    const key = holder === 'Held by the Public' ? 'public' : holder === 'Intragovernmental Debt Holdings' ? 'intra' : null;
    if (!key) continue;
    if (row['Record Date'] !== `${year}-10-31`) throw new Error(`Unexpected debt record date for FY${year}`);
    const raw = row['Principal Amount in Millions'];
    const amount = Number(raw) * MILLION;
    if (!Number.isFinite(amount) || raw === 'null' || amount <= 0) throw new Error(`Invalid debt principal for FY${year}`);
    if (!balances.has(year)) balances.set(year, {});
    if (balances.get(year)[key] != null) throw new Error(`Duplicate debt principal for FY${year}`);
    balances.get(year)[key] = amount;
  }
  for (let year = 2017; year <= 2026; year++) {
    const item = balances.get(year);
    if (!item?.public || !item?.intra) throw new Error(`Missing debt principal for FY${year}`);
  }
  return balances;
}

const money = value => `${value < 0 ? '−' : ''}$${(Math.abs(value) / 1e12).toFixed(2)}T`;

export async function initDebt() {
  const stage = document.querySelector('#debt .visual-stage');
  if (!stage) return;
  stage.classList.add('debt-stage');
  stage.setAttribute('aria-label', 'Annual deficit beside the change in principal debt held by the public, fiscal years 2018 to 2026');
  stage.innerHTML = '<p class="debt-message" role="status">Loading Treasury debt data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const [receipts, debt] = await Promise.all([
      d3.csv('data/MTS_fiscal_data.csv'),
      d3.csv('data/SFD_SchedFedDebtMo_20161201_20261130.csv'),
    ]);
    const deficits = prepareDeficits(receipts);
    const balances = prepareBalances(debt);
    const series = [];
    for (let year = 2018; year <= 2026; year++) {
      series.push({
        year,
        deficit: deficits.get(year),
        debtChange: balances.get(year).public - balances.get(year - 1).public,
      });
    }
    const wedge = item => item.debtChange - item.deficit;
    const roseMore = series.reduce((best, item) => wedge(item) > wedge(best) ? item : best);
    const roseLess = series.reduce((best, item) => wedge(item) < wedge(best) ? item : best);
    const rise = balances.get(2026).public - balances.get(2017).public;
    const deficitSum = d3.sum(series, item => item.deficit);
    const publicStock = balances.get(2026).public;
    const intraStock = balances.get(2026).intra;

    stage.innerHTML = `<div class="debt-header"><div><p class="debt-kicker">WHERE THE GAP SHOWS UP</p><h3>Debt held by the public</h3></div><p class="debt-index">VISUALIZATION 04</p></div>
      <p class="debt-intro">Each year pairs the deficit with the change in principal held by the public. The debt amounts are September 30 balances.</p>
      <div class="debt-legend" aria-hidden="true"><span><i class="is-deficit"></i>Deficit</span><span><i class="is-debt"></i>Change in debt held by the public</span></div>
      <div class="debt-plot" tabindex="0" role="group" aria-describedby="debt-caption debt-readout"></div>
      <p class="debt-caption" id="debt-caption"></p>
      <p class="debt-readout" id="debt-readout" aria-live="polite"></p>
      <div class="debt-stock"><p class="debt-kicker">PRINCIPAL OUTSTANDING, SEPTEMBER 30, 2026</p><div class="debt-stock-bar" aria-hidden="true"><span class="is-public"></span><span class="is-intra"></span></div><div class="debt-stock-key" aria-hidden="true"><span><i class="is-public"></i>Held by the public</span><span><i class="is-intra"></i>Intragovernmental holdings</span></div><p class="debt-stock-note"></p></div>
      <table class="sr-only"><caption>Deficit and the change in principal debt held by the public, fiscal years 2018 to 2026. Debt principal is rounded to the nearest million in the source. Amounts are nominal.</caption><thead><tr><th scope="col">Fiscal year</th><th scope="col">Deficit</th><th scope="col">Change in principal held by the public</th></tr></thead><tbody></tbody></table>
      <p class="debt-source">Table 9 fiscal-year-to-date totals and Schedules of Federal Debt principal · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;

    const tableBody = stage.querySelector('tbody');
    for (const item of series) {
      const row = document.createElement('tr');
      row.innerHTML = '<th scope="row"></th><td></td><td></td>';
      const cells = row.querySelectorAll('th, td');
      cells[0].textContent = String(item.year);
      cells[1].textContent = money(item.deficit);
      cells[2].textContent = money(item.debtChange);
      tableBody.append(row);
    }
    stage.querySelector('.debt-caption').textContent = `From September 30, 2017 to September 30, 2026, principal held by the public rose by ${money(rise)}. The deficits from FY2018 through FY2026 add to ${money(deficitSum)}. In FY${roseMore.year}, debt held by the public rose by more than the deficit. In FY${roseLess.year}, the deficit was larger than the rise in debt.`;
    stage.querySelector('.debt-stock-note').textContent = `On September 30, 2026, principal held by the public was ${money(publicStock)}. Intragovernmental principal was ${money(intraStock)}. Intragovernmental holdings are debt owed to government accounts, including trust funds.`;
    const publicShare = 100 * publicStock / (publicStock + intraStock);
    const publicBar = stage.querySelector('.debt-stock-bar .is-public');
    const intraBar = stage.querySelector('.debt-stock-bar .is-intra');
    publicBar.style.width = `${publicShare}%`;
    publicBar.textContent = money(publicStock);
    intraBar.textContent = money(intraStock);

    const width = 720;
    const height = 320;
    const margin = { top: 28, right: 12, bottom: 32, left: 56 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const x = d3.scaleBand().domain(series.map(item => item.year)).range([0, innerWidth]).padding(0.28);
    const x1 = d3.scaleBand().domain(['deficit', 'debt']).range([0, x.bandwidth()]).padding(0.18);
    const y = d3.scaleLinear().domain([0, d3.max(series, item => Math.max(item.deficit, item.debtChange))]).nice().range([innerHeight, 0]);
    if (y.domain()[0] < 0) y.domain([0, y.domain()[1]]);
    const plot = stage.querySelector('.debt-plot');
    const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img').attr('aria-hidden', 'true');
    const chart = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    chart.append('g').attr('class', 'debt-axis y').call(d3.axisLeft(y).ticks(4).tickSize(-innerWidth).tickFormat(value => value === 0 ? '$0' : `$${Number((value / 1e12).toFixed(1))}T`)).call(group => group.select('.domain').remove());
    chart.append('g').attr('class', 'debt-axis x').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).tickFormat(d3.format('d')));
    chart.selectAll('.tick text').classed('is-marked', d => d === roseMore.year || d === roseLess.year);
    const groups = chart.selectAll('g.debt-year').data(series).join('g').attr('class', 'debt-year').attr('transform', item => `translate(${x(item.year)},0)`);
    groups.append('rect').attr('class', 'debt-bar is-deficit').attr('fill', '#e7a88a').attr('x', x1('deficit')).attr('width', x1.bandwidth())
      .attr('y', item => y(item.deficit)).attr('height', item => y(0) - y(item.deficit));
    groups.append('rect').attr('class', 'debt-bar is-debt').attr('fill', '#1c2d29').attr('x', x1('debt')).attr('width', x1.bandwidth())
      .attr('y', item => y(Math.max(0, item.debtChange))).attr('height', item => Math.abs(y(item.debtChange) - y(0)));
    for (const [item, label] of [[roseMore, 'Rose more'], [roseLess, 'Rose less']]) {
      const center = x(item.year) + x.bandwidth() / 2;
      const top = y(Math.max(item.deficit, item.debtChange));
      chart.append('line').attr('class', 'debt-annotation-line')
        .attr('x1',center).attr('x2',center).attr('y1',Math.max(12,top - 5)).attr('y2',top + 4);
      chart.append('text').attr('class', 'debt-mark').attr('fill', '#7a3424').attr('text-anchor', 'middle')
        .attr('x', center)
        .attr('y', Math.max(10, top - 9))
        .text(label);
    }
    const readout = stage.querySelector('.debt-readout');
    let hover = null;
    let pinned = null;
    function updateFocus() {
      const shown = hover ?? pinned;
      groups.classed('is-active', item => item.year === shown);
      const item = series.find(entry => entry.year === shown);
      readout.textContent = item
        ? `FY${item.year}. Deficit ${money(item.deficit)}. Debt held by the public ${item.debtChange >= 0 ? 'rose' : 'fell'} ${money(Math.abs(item.debtChange))}.`
        : 'Hover a year, or use the arrow keys. Escape clears the year.';
    }
    chart.selectAll('rect.debt-hit').data(series).join('rect')
      .attr('class', 'debt-hit')
      .attr('fill', 'transparent')
      .attr('x', item => x(item.year))
      .attr('width', x.bandwidth())
      .attr('y', 0)
      .attr('height', innerHeight)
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
    updateFocus();
  } catch (error) {
    console.error('Debt chart:', error);
    stage.innerHTML = '<p class="debt-message" role="alert">The debt chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

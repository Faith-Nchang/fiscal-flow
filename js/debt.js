// Privately held Treasury ownership, Treasury Bulletin OFS-2, end of June 2026.
// The nine groups sum to "Total Privately Held." They are not all of debt held by the public.
const OWNERS = [
  'Foreign And International',
  'Other Investors',
  'Mutual Funds',
  'Depository Institutions',
  'State And Local Governments',
  'Insurance Companies',
  'Pension Funds - Private',
  'Pension Funds - State And Local Governments',
  'U.S. Savings Bonds',
];
const SHORT = {
  'Foreign And International': 'Foreign',
  'Other Investors': 'Other investors',
  'Mutual Funds': 'Mutual funds',
  'Depository Institutions': 'Depository institutions',
  'State And Local Governments': 'State & local',
  'Insurance Companies': 'Insurers',
  'Pension Funds - Private': 'Private pensions',
  'Pension Funds - State And Local Governments': 'Public pensions',
  'U.S. Savings Bonds': 'Savings bonds',
};
const COLOR = {
  'Foreign And International': '#1c2d29',
  'Other Investors': '#355e4c',
  'Mutual Funds': '#2f6b52',
  'Depository Institutions': '#4f8a6a',
  'State And Local Governments': '#6e9a7c',
  'Insurance Companies': '#8d7a55',
  'Pension Funds - Private': '#5c6d64',
  'Pension Funds - State And Local Governments': '#7d9484',
  'U.S. Savings Bonds': '#b65b3e',
};

function prepareOwners(rows) {
  const end = '2026-06-30';
  const amounts = new Map();
  let total = null;
  for (const row of rows) {
    if (row['End of Month'] !== end) continue;
    const owner = row['Securities Owner'];
    const raw = row['Securities Amount (in Billions)'];
    if (owner === 'Total Privately Held') {
      if (total != null) throw new Error('Duplicate privately held total');
      total = Number(raw);
      continue;
    }
    if (!OWNERS.includes(owner)) continue;
    if (raw == null || raw === 'null' || raw === '' || !Number.isFinite(Number(raw)) || Number(raw) <= 0) throw new Error(`Missing ownership amount for ${owner}`);
    if (amounts.has(owner)) throw new Error(`Duplicate owner ${owner}`);
    amounts.set(owner, Number(raw));
  }
  if (amounts.size !== OWNERS.length || !Number.isFinite(total) || total <= 0) throw new Error('Incomplete ownership table for June 30, 2026');
  const sum = [...amounts.values()].reduce((totalAmount, value) => totalAmount + value, 0);
  if (Math.abs(sum - total) > 0.2) throw new Error(`Ownership groups do not reconcile to the privately held total (${sum} vs ${total})`);
  return {
    total,
    groups: OWNERS.map(owner => ({ owner, amount: amounts.get(owner) })).sort((a, b) => b.amount - a.amount),
  };
}

function publicPrincipal(rows) {
  const row = rows.find(item => item['Record Date'] === '2026-07-31' && item['Debt Holder Type'] === 'Held by the Public' && item['Security Class 1 Description'] === 'Balance as of June 30, 2026');
  const millions = Number(row?.['Principal Amount in Millions']);
  if (!Number.isFinite(millions) || millions <= 0) throw new Error('Missing June 30, 2026 debt held by the public');
  return millions / 1000;
}

const money = billions => `$${(billions / 1000).toFixed(2)}T`;

export async function initDebt() {
  const section = document.querySelector('#debt');
  const stage = section?.querySelector('.debt-stage');
  if (!stage) return;
  stage.innerHTML = '<p class="debt-message" role="status">Loading Treasury ownership data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const [ownershipRows, debtRows] = await Promise.all([
      d3.csv('data/TB_OFS2EstimatedOwnershipUSTreasurySecurities_20220101_20261231.csv'),
      d3.csv('data/SFD_SchedFedDebtMo_20161201_20261130.csv'),
    ]);
    const ownership = prepareOwners(ownershipRows);
    const heldByPublic = publicPrincipal(debtRows);
    section.querySelectorAll('[data-fill]').forEach(slot => {
      const key = slot.dataset.fill;
      slot.textContent = key === 'total' ? money(ownership.total) : key === 'public' ? money(heldByPublic) : money(ownership.groups.find(group => group.owner === key).amount);
    });

    const hubR = 40;
    const radius = d3.scaleSqrt().domain([0, d3.max(ownership.groups, group => group.amount)]).range([15, 38]);
    let orbit = 132;
    let placed = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      placed = ownership.groups.map((group, index) => {
        const angle = -Math.PI / 2 + (index * 2 * Math.PI) / ownership.groups.length;
        const r = radius(group.amount);
        return { ...group, angle, r, x: Math.cos(angle) * orbit, y: Math.sin(angle) * orbit, color: COLOR[group.owner] };
      });
      const crowded = placed.some((group, index) => {
        const next = placed[(index + 1) % placed.length];
        return Math.hypot(group.x - next.x, group.y - next.y) < group.r + next.r + 36 || Math.hypot(group.x, group.y) < group.r + hubR + 40;
      });
      if (!crowded) break;
      orbit += 18;
    }
    const pad = 48;
    let minX = -hubR;
    let maxX = hubR;
    let minY = -hubR;
    let maxY = hubR;
    for (const group of placed) {
      minX = Math.min(minX, group.x - group.r);
      maxX = Math.max(maxX, group.x + group.r);
      minY = Math.min(minY, group.y - group.r);
      maxY = Math.max(maxY, group.y + group.r);
      const label = Math.max(SHORT[group.owner].length, money(group.amount).length);
      const textW = label * 7.6;
      const anchorX = group.x + Math.cos(group.angle) * (group.r + 12);
      const anchorY = group.y + Math.sin(group.angle) * (group.r + 12);
      const nameDy = group.y > 20 ? 14 : -6;
      const left = group.x > 40 ? anchorX : group.x < -40 ? anchorX - textW : anchorX - textW / 2;
      const right = group.x > 40 ? anchorX + textW : group.x < -40 ? anchorX : anchorX + textW / 2;
      minX = Math.min(minX, left);
      maxX = Math.max(maxX, right);
      minY = Math.min(minY, anchorY + nameDy - 16);
      maxY = Math.max(maxY, anchorY + nameDy + 24);
    }
    const viewX = minX - pad;
    const viewY = minY - pad;
    const viewW = maxX - minX + pad * 2;
    const viewH = maxY - minY + pad * 2;
    const frameW = 800;
    const frameH = 470;
    const fit = Math.min(frameW / viewW, frameH / viewH);
    const offsetX = (frameW - viewW * fit) / 2;
    const offsetY = (frameH - viewH * fit) / 2;

    stage.innerHTML = `<div class="debt-head"><p class="debt-kicker">JUNE 30, 2026</p><p class="debt-index"></p></div>
      <p class="debt-focus" aria-live="polite"></p>
      <div class="debt-share"><p class="debt-share-label"><span class="debt-share-name"></span><span class="debt-share-rest"></span></p><div class="debt-share-bar" role="img"></div></div>
      <div class="debt-plot"></div>
      <div class="debt-controls" aria-label="Ownership story controls"><button type="button" data-debt-prev>← Previous</button><span class="debt-position" aria-live="polite"></span><button type="button" data-debt-next>Next →</button></div>
      <table class="sr-only"><caption>Estimated ownership of privately held Treasury securities, June 30, 2026. Amounts are shown in trillions of nominal dollars. Shares are of privately held securities, not of all debt held by the public.</caption><thead><tr><th scope="col">Group</th><th scope="col">Estimated holding</th><th scope="col">Share of privately held</th></tr></thead><tbody></tbody></table>
      <p class="debt-source">June 30, 2026 ownership estimates · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/treasury-bulletin/ofs-2-estimated-ownership-of-u-s-treasury-securities">U.S. Treasury ↗</a></p>`;
    const tableBody = stage.querySelector('tbody');
    for (const group of placed) {
      const row = document.createElement('tr');
      row.innerHTML = '<th scope="row"></th><td></td><td></td>';
      const cells = row.querySelectorAll('th, td');
      cells[0].textContent = SHORT[group.owner];
      cells[1].textContent = money(group.amount);
      cells[2].textContent = `${(group.amount / ownership.total * 100).toFixed(1)}%`;
      tableBody.append(row);
    }
    const share = stage.querySelector('.debt-share');
    const shareBar = share.querySelector('.debt-share-bar');
    for (const group of placed) {
      const segment = document.createElement('span');
      segment.className = 'debt-share-seg';
      segment.dataset.owner = group.owner;
      segment.style.width = `${group.amount / ownership.total * 100}%`;
      segment.style.background = group.color;
      shareBar.append(segment);
    }
    const focus = stage.querySelector('.debt-focus');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const svg = d3.select(stage.querySelector('.debt-plot')).append('svg')
      .attr('viewBox', `0 0 ${frameW} ${frameH}`)
      .attr('role', 'img')
      .attr('aria-hidden', 'true');
    const frame = svg.append('g').attr('transform', `translate(${offsetX},${offsetY}) scale(${fit}) translate(${-viewX},${-viewY})`);
    const world = frame.append('g').attr('class', 'debt-world');
    world.selectAll('line').data(placed).join('line')
      .attr('class', 'debt-link')
      .attr('stroke', '#8ea194')
      .attr('stroke-width', 1.5)
      .attr('x1', group => Math.cos(group.angle) * hubR)
      .attr('y1', group => Math.sin(group.angle) * hubR)
      .attr('x2', group => group.x - Math.cos(group.angle) * group.r)
      .attr('y2', group => group.y - Math.sin(group.angle) * group.r);
    world.append('circle').attr('class', 'debt-hub').attr('r', hubR).attr('fill', '#1c2d29');
    world.append('text').attr('class', 'debt-hub-label').attr('text-anchor', 'middle').attr('fill', '#f7f8f1')
      .append('tspan').attr('x', 0).attr('y', -4).text('Privately held');
    world.select('.debt-hub-label').append('tspan').attr('x', 0).attr('dy', 18).text(money(ownership.total));
    const nodes = world.selectAll('g.debt-node').data(placed).join('g').attr('class', 'debt-node').attr('transform', group => `translate(${group.x},${group.y})`);
    nodes.append('circle').attr('r', group => group.r).attr('fill', group => group.color);
    nodes.append('text').attr('class', 'debt-node-label').attr('fill', '#1c2d29').attr('text-anchor', group => group.x > 40 ? 'start' : group.x < -40 ? 'end' : 'middle')
      .attr('x', group => Math.cos(group.angle) * (group.r + 12))
      .attr('y', group => Math.sin(group.angle) * (group.r + 12))
      .each(function label(group) {
        const text = d3.select(this);
        text.append('tspan').attr('x', text.attr('x')).attr('dy', group.y > 20 ? 14 : -6).text(SHORT[group.owner]);
        text.append('tspan').attr('x', text.attr('x')).attr('dy', 14).text(money(group.amount));
      });

    const steps = [...section.querySelectorAll('.debt-step')];
    const slideTitle = stage.querySelector('.debt-index');
    const position = stage.querySelector('.debt-position');
    const previous = stage.querySelector('[data-debt-prev]');
    const next = stage.querySelector('[data-debt-next]');
    let current = null;
    let currentIndex = -1;
    let hold = false;
    let fromCode = false;
    let codeTimer = 0;
    function show(owner) {
      if (owner === current) return;
      current = owner;
      const group = placed.find(item => item.owner === owner) ?? null;
      const index = Math.max(0, steps.findIndex(step => (step.dataset.owner || '') === (owner || '')));
      currentIndex = index;
      steps.forEach(step => step.classList.toggle('is-current', step.dataset.owner === owner));
      slideTitle.textContent = steps[index]?.querySelector('span')?.textContent || '';
      position.textContent = `Scene ${index + 1} of ${steps.length}`;
      previous.disabled = index <= 0;
      next.disabled = index === steps.length - 1;
      const zoom = group ? Math.min(2.05, Math.max(1.65, 78 / group.r)) : 1;
      const duration = reduced ? 0 : 700;
      const wx = group ? (frameW / 2 - offsetX) / fit + viewX - zoom * group.x : 0;
      const wy = group ? (frameH / 2 - offsetY) / fit + viewY - zoom * group.y : 0;
      world.transition().duration(duration).ease(d3.easeCubicInOut)
        .attr('transform', group ? `translate(${wx},${wy}) scale(${zoom})` : 'translate(0,0)');
      nodes.classed('is-quiet', item => Boolean(group) && item.owner !== group.owner);
      world.selectAll('.debt-link').classed('is-quiet', item => Boolean(group) && item.owner !== group.owner);
      const shown = group ? (Math.round(group.amount / ownership.total * 1000) / 10).toFixed(1) : '';
      const rest = group ? ((1000 - Math.round(group.amount / ownership.total * 1000)) / 10).toFixed(1) : '';
      share.classList.toggle('is-on', Boolean(group));
      shareBar.querySelectorAll('.debt-share-seg').forEach(segment => segment.classList.toggle('is-active', segment.dataset.owner === owner));
      if (group) {
        share.querySelector('.debt-share-name').textContent = `${SHORT[group.owner]} ${shown}%`;
        share.querySelector('.debt-share-rest').textContent = `${rest}% other groups`;
        shareBar.setAttribute('aria-label', `${SHORT[group.owner]} accounts for ${shown} percent of privately held Treasury securities. The other groups hold ${rest} percent.`);
      }
      focus.classList.toggle('is-note', !group);
      focus.textContent = group
        ? `${SHORT[group.owner]}, ${money(group.amount)} of ${money(ownership.total)} privately held.`
        : `Circle size is the estimated holding. June 30, 2026 is the latest quarter with every group filled in. These nine groups are privately held securities.`;
    }
    function go(index, fromButton) {
      const step = steps[Math.max(0, Math.min(steps.length - 1, index))];
      if (fromButton) hold = true;
      show(step.dataset.owner || '');
      if (!fromButton || !window.matchMedia('(min-width: 901px)').matches) return;
      fromCode = true;
      step.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      window.clearTimeout(codeTimer);
      codeTimer = window.setTimeout(() => { fromCode = false; }, reduced ? 80 : 1500);
    }
    previous.addEventListener('click', () => go(currentIndex - 1, true));
    next.addEventListener('click', () => go(currentIndex + 1, true));
    window.addEventListener('scroll', () => {
      if (fromCode) {
        window.clearTimeout(codeTimer);
        codeTimer = window.setTimeout(() => { fromCode = false; }, reduced ? 80 : 200);
        return;
      }
      hold = false;
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      const visible = new Map();
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) visible.set(entry.target, entry);
        if (hold) return;
        const ranked = [...visible.values()].filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (ranked.length) show(ranked[0].target.dataset.owner || '');
      }, { rootMargin: '-25% 0px -50% 0px', threshold: [0.15, 0.4, 0.75] });
      steps.forEach(step => observer.observe(step));
    }
    show('');
  } catch (error) {
    console.error('Debt chart:', error);
    stage.innerHTML = '<p class="debt-message" role="alert">The ownership chart could not be loaded. Check your connection and serve this site through a local web server, then try again.</p>';
  }
}

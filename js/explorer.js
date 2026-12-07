import { prepareExplorer, getExplorerView, displayValue } from './explore-data.js';

const SOURCE = 'https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/';
const exact = n => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})}`;

export async function initExplorer() {
  const root = document.querySelector('#explorer');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const model = prepareExplorer(await d3.csv('data/MTS_fiscal_data.csv'));
    const state = {mode:'spending', first:'2.14', second:'2.12', source:'1.1', unit:'money', from:model.years[0], to:model.years.at(-1), selected:model.years.at(-1)};
    root.innerHTML = `<div class="explorer-modes" role="group" aria-label="Choose an investigation"><button type="button" data-mode="spending">Compare spending</button><button type="button" data-mode="revenue">Explore revenue</button><button type="button" data-mode="deficit">Investigate the deficit</button></div>
      <div class="explorer-workspace"><div class="explorer-controls"><div class="explorer-control-heading"><span>YOUR INVESTIGATION</span><p>Choose what to compare.</p></div>
        <label data-control="first">First spending function<select id="explore-first"></select></label><label data-control="second">Second spending function<select id="explore-second"></select></label><label data-control="source">Revenue source<select id="explore-source"></select></label>
        <div class="explorer-years"><label>From FY<select id="explore-from"></select></label><label>To FY<select id="explore-to"></select></label></div>
        <label data-control="unit">Measure<select id="explore-unit"><option value="money">Nominal dollars</option><option value="share">Share of total</option></select></label>
        <label data-control="selected">Inspect fiscal year<select id="explore-selected"></select></label>
        <div class="explorer-shortcut"><span>TRY A QUESTION</span><button type="button" data-shortcut></button></div></div>
        <div class="explorer-stage"><div class="explorer-stage-top"><span>ACTUAL TREASURY DATA</span><span class="explorer-period"></span></div><h3 class="explorer-title"></h3><p class="explorer-unit"></p><p class="explorer-insight" aria-live="polite"></p><p class="explorer-bar-hint" hidden>Hover, focus, or select a bar to see its budget. Press Escape to close.</p><p class="explorer-scroll-hint">Swipe across the chart to see every year →</p><div class="explorer-scroll" tabindex="0" role="region" aria-label="Chart; scroll horizontally if needed"><div class="explorer-plot"></div></div><div class="explorer-tooltip" id="explorer-tooltip" role="tooltip" hidden></div><p class="explorer-source"></p><details class="explorer-table"><summary>View data table</summary><div class="explorer-table-scroll"><table><caption></caption><thead></thead><tbody></tbody></table></div></details></div></div>`;
    const select = id => root.querySelector(`#explore-${id}`);
    const tooltip = root.querySelector('.explorer-tooltip');
    let pinnedYear = null;
    function hideTooltip() {
      tooltip.hidden = true;
      root.querySelectorAll('.explorer-bar[aria-describedby]').forEach(bar => bar.removeAttribute('aria-describedby'));
      select('selected').removeAttribute('aria-describedby');
    }
    function showTooltip(year, anchor) {
      const item = model.series.find(row => row.year === year);
      if (!item || !anchor) return;
      const label = item.balance < 0 ? 'Deficit' : item.balance > 0 ? 'Surplus' : 'Balanced';
      tooltip.replaceChildren();
      const title = document.createElement('strong'); title.textContent = `FY${year} budget`;
      const list = document.createElement('dl');
      for (const [name, value] of [['Receipts', displayValue(item.receipts,'money')], ['Net outlays', displayValue(item.outlays,'money')], [label, displayValue(Math.abs(item.balance),'money')]]) {
        const row = document.createElement('div'), term = document.createElement('dt'), detail = document.createElement('dd');
        term.textContent = name; detail.textContent = value; row.append(term, detail); list.append(row);
      }
      tooltip.append(title, list); tooltip.hidden = false;
      root.querySelectorAll('.explorer-bar[aria-describedby]').forEach(bar => bar.removeAttribute('aria-describedby'));
      anchor.setAttribute('aria-describedby', 'explorer-tooltip');
      if (document.activeElement === select('selected')) select('selected').setAttribute('aria-describedby', 'explorer-tooltip');
      const box = anchor.getBoundingClientRect(), tip = tooltip.getBoundingClientRect();
      const left = Math.max(12, Math.min(window.innerWidth - tip.width - 12, box.left + box.width / 2 - tip.width / 2));
      const top = box.top - tip.height - 10 >= 12 ? box.top - tip.height - 10 : Math.min(window.innerHeight - tip.height - 12, box.bottom + 10);
      tooltip.style.left = `${left}px`; tooltip.style.top = `${Math.max(12, top)}px`;
    }
    function fill(node, entries, selected) {
      node.replaceChildren(...entries.map(entry => { const option=document.createElement('option'); option.value=String(entry.code ?? entry); option.textContent=entry.name ?? `FY${entry}`; option.selected=String(option.value)===String(selected); return option; }));
    }
    const modes = {spending:'When did net interest overtake national defense?', revenue:'How did individual income taxes change as a share of revenue?', deficit:'Which year had the largest deficit?'};
    function render() {
      const view = getExplorerView(model, state), selected = view.years.find(row => row.year === state.selected) || view.years.at(-1);
      state.selected = selected.year;
      root.querySelectorAll('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
      for (const field of ['first','second','source','unit','selected']) root.querySelector(`[data-control="${field}"]`).hidden = field === 'first' || field === 'second' ? state.mode !== 'spending' : field === 'source' ? state.mode !== 'revenue' : field === 'unit' ? state.mode === 'deficit' : state.mode !== 'deficit';
      fill(select('first'), model.spending, state.first); fill(select('second'), model.spending, state.second); fill(select('source'), model.revenue, state.source);
      select('second').querySelectorAll('option').forEach(option => option.disabled = option.value === state.first);
      select('first').querySelectorAll('option').forEach(option => option.disabled = option.value === state.second);
      fill(select('from'), model.years, state.from); fill(select('to'), model.years, state.to); fill(select('selected'), view.years.map(row=>row.year), state.selected);
      select('unit').value = state.unit;
      select('unit').options[1].textContent = state.mode === 'spending' ? 'Share of net outlays' : 'Share of total receipts';
      root.querySelector('[data-shortcut]').textContent = modes[state.mode];
      root.querySelector('.explorer-period').textContent = `FY${state.from}–FY${state.to}`;
      root.querySelector('.explorer-title').textContent = state.mode === 'spending' ? `${view.names[0]} and ${view.names[1]}` : state.mode === 'revenue' ? view.names[0] : 'The federal budget balance';
      root.querySelector('.explorer-unit').textContent = state.mode === 'deficit' ? 'Receipts minus net outlays · nominal dollars' : state.unit === 'money' ? 'Nominal dollars' : state.mode === 'spending' ? 'Percentage of net outlays' : 'Percentage of total receipts';
      root.querySelector('.explorer-insight').textContent = view.note;
      root.querySelector('.explorer-bar-hint').hidden = state.mode !== 'deficit';
      hideTooltip();
      root.querySelector('.explorer-source').innerHTML = `FY${state.from}–FY${state.to} · September fiscal-year-to-date totals · <a href="${SOURCE}">U.S. Treasury, Monthly Treasury Statement Table 9 ↗</a>`;
      const table = root.querySelector('table');
      table.querySelector('caption').textContent = state.mode === 'deficit' ? 'Annual totals and budget balance, nominal dollars.' : `${state.unit === 'share' ? 'Shares are rounded to four decimal places.' : 'Amounts are nominal dollars.'}`;
      const heads = state.mode === 'deficit' ? ['Fiscal year','Receipts','Net outlays','Balance (receipts − outlays)'] : ['Fiscal year', ...view.names];
      table.querySelector('thead').replaceChildren(); const tr = document.createElement('tr'); heads.forEach(text => {const th=document.createElement('th');th.scope='col';th.textContent=text;tr.append(th);});table.querySelector('thead').append(tr);
      const tbody = table.querySelector('tbody'); tbody.replaceChildren();
      view.years.forEach((year, i) => { const row=document.createElement('tr'), heading=document.createElement('th'); heading.scope='row';heading.textContent=`FY${year.year}`;row.append(heading); const values=state.mode === 'deficit' ? [year.receipts,year.outlays,year.balance] : view.points[i].values; values.forEach(value=>{const cell=document.createElement('td');cell.textContent=state.mode !== 'deficit' && state.unit === 'share' ? `${value.toFixed(4)}%` : exact(value);row.append(cell);});tbody.append(row); });
      draw(view);
    }
    function draw(view) {
      const plotRoot = d3.select(root.querySelector('.explorer-plot')); plotRoot.selectAll('*').remove();
      const width=760, height=400, margin={top:42,right:170,bottom:48,left:75}, w=width-margin.left-margin.right, h=height-margin.top-margin.bottom;
      const svg=plotRoot.append('svg').attr('viewBox',`0 0 ${width} ${height}`).attr('role','group').attr('aria-label',`${root.querySelector('.explorer-title').textContent}. ${view.note}`);
      const g=svg.append('g').attr('transform',`translate(${margin.left},${margin.top})`);
      const values=view.points.flatMap(p=>p.values), low=Math.min(0,...values), high=Math.max(0,...values);
      const y=d3.scaleLinear().domain(low===high ? [-1,1] : [low,high]).nice().range([h,0]);
      const barWidth=state.mode === 'deficit' ? Math.min(35, w / Math.max(1, view.points.length) * 0.65) : 0;
      const xInset=barWidth ? barWidth / 2 + 10 : 0;
      const x=d3.scaleLinear().domain(state.from === state.to ? [state.from-1,state.to+1] : [state.from,state.to]).range([xInset, w - xInset]);
      const axisFormat = v => view.unit === 'share' ? `${Number(v.toFixed(1))}%` : displayValue(v,'money');
      g.append('g').attr('class','explorer-axis').call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(axisFormat)).call(group=>group.select('.domain').remove());
      g.append('g').attr('class','explorer-axis explorer-x-axis').attr('transform',`translate(0,${h})`).call(d3.axisBottom(x).tickValues(view.years.map(r=>r.year)).tickFormat(d3.format('d')).tickSizeOuter(0));
      if (state.mode === 'deficit') {
        g.append('line').attr('class','explorer-zero').attr('x2',w).attr('y1',y(0)).attr('y2',y(0));
        const bars=g.selectAll('.explorer-bar').data(view.points).join('rect').attr('class',d=>`explorer-bar ${d.values[0]<0?'is-deficit':'is-surplus'} ${d.year===state.selected?'is-selected':''}`).attr('x',d=>x(d.year)-barWidth/2).attr('width',barWidth).attr('y',d=>Math.min(y(0),y(d.values[0]))).attr('height',d=>Math.max(2,Math.abs(y(d.values[0])-y(0)))).attr('tabindex',0).attr('role','button').attr('aria-label',d=>`FY${d.year}, ${d.values[0]<0?'deficit':d.values[0]>0?'surplus':'balanced'} ${displayValue(Math.abs(d.values[0]),'money')}. Select for details.`).attr('aria-pressed',d=>String(d.year===state.selected));
        function choose(event, point) {
          if(event.type==='keydown' && !['Enter',' '].includes(event.key)) return;
          if(event.type==='keydown') event.preventDefault();
          state.selected=point.year; pinnedYear=point.year; select('selected').value=String(point.year);
          bars.classed('is-selected',d=>d.year===point.year).attr('aria-pressed',d=>String(d.year===point.year));
          showTooltip(point.year,event.currentTarget);
        }
        bars.attr('data-year',d=>d.year).on('click keydown',choose)
          .on('pointerenter focus',(event,point)=>showTooltip(point.year,event.currentTarget))
          .on('pointerleave blur',()=>{if(pinnedYear===null) hideTooltip(); else {const bar=root.querySelector(`.explorer-bar[data-year="${pinnedYear}"]`); if(bar) showTooltip(pinnedYear,bar); else hideTooltip();}});
      } else {
        const colors=['#245f4b','#a54d35'];
        view.names.forEach((name,i)=>{
          if(view.points.length>1) g.append('path').datum(view.points).attr('class','explorer-line').attr('stroke',colors[i]).attr('d',d3.line().x(p=>x(p.year)).y(p=>y(p.values[i])));
          g.selectAll(`.explorer-point-${i}`).data(view.points).join('circle').attr('class',`explorer-point explorer-point-${i}`).attr('fill',colors[i]).attr('cx',p=>x(p.year)).attr('cy',p=>y(p.values[i])).attr('r',view.points.length===1?6:3.5);
          const last=view.points.at(-1), realY=y(last.values[i]);
          const labelY=view.names.length===2 && Math.abs(y(last.values[0])-y(last.values[1]))<65 ? Math.max(12,Math.min(h-55,realY+(i===0?-35:35))) : Math.max(12,Math.min(h-55,realY));
          const labelX=view.points.length===1 ? x(last.year)+18 : w+12;
          g.append('line').attr('class','explorer-label-leader').attr('stroke',colors[i]).attr('x1',x(last.year)+4).attr('x2',labelX-4).attr('y1',realY).attr('y2',labelY);
          const text=g.append('text').attr('class','explorer-direct-label').attr('fill',colors[i]).attr('x',labelX).attr('y',labelY-3);
          const lines=[]; for(const word of name.split(' ')) { if(!lines.length || `${lines.at(-1)} ${word}`.length>22) lines.push(word); else lines[lines.length-1]+=` ${word}`; }
          lines.forEach((line,index)=>text.append('tspan').attr('x',labelX).attr('dy',index?13:0).text(line)); text.append('tspan').attr('x',labelX).attr('dy',14).text(displayValue(last.values[i],view.unit));
          if(state.mode==='revenue' && view.points.length>1) {const first=view.points[0];g.append('text').attr('class','explorer-start-label').attr('x',x(first.year)+6).attr('y',Math.max(14,y(first.values[0])-10)).text(`FY${first.year} ${displayValue(first.values[0],view.unit)}`);}
        });
      }
      const a=view.annotation, ax=x(a.year), ay=y(a.value);
      g.append('circle').attr('class','explorer-annotation-ring').attr('cx',ax).attr('cy',ay).attr('r',9);
      const nx=Math.max(40,Math.min(w-70,ax+(ax>w*.65?-42:42))), ny=Math.max(18,Math.min(h-12,ay+(ay<45?28:-25)));
      g.append('line').attr('class','explorer-annotation-connector').attr('x1',ax).attr('y1',ay).attr('x2',nx).attr('y2',ny);
      g.append('text').attr('class','explorer-annotation-label').attr('x',nx).attr('y',ny-4).attr('text-anchor',nx<ax?'end':'start').text(`FY${a.year}`);
    }
    root.addEventListener('change',event=>{
      const id=event.target.id.replace('explore-',''), value=event.target.value;
      if (!['first','second','source','unit','from','to','selected'].includes(id)) return;
      state[id]=['from','to','selected'].includes(id)?Number(value):value;
      if(id==='from' && state.from>state.to) state.to=state.from;
      if(id==='to' && state.to<state.from) state.from=state.to;
      pinnedYear = id === 'selected' ? state.selected : null;
      render();
      if (pinnedYear !== null) showTooltip(pinnedYear,root.querySelector(`.explorer-bar[data-year="${pinnedYear}"]`));
    });
    root.addEventListener('click',event=>{
      const mode=event.target.closest('[data-mode]'); if(mode) {state.mode=mode.dataset.mode;pinnedYear=null;render();return;}
      if(event.target.closest('[data-shortcut]')) {
        state.from=model.years[0];state.to=model.years.at(-1);
        if(state.mode==='spending'){state.first='2.18';state.second='2.1';state.unit='money';}
        if(state.mode==='revenue'){state.source='1.1';state.unit='share';}
        if(state.mode==='deficit') state.selected=model.series.reduce((a,b)=>a.balance<b.balance?a:b).year;
        render();
      }
    });
    root.addEventListener('keydown',event=>{if(event.key==='Escape'){pinnedYear=null;hideTooltip();}});
    root.querySelector('.explorer-scroll').addEventListener('scroll',()=>{if(pinnedYear!==null) {const bar=root.querySelector(`.explorer-bar[data-year="${pinnedYear}"]`); if(bar) showTooltip(pinnedYear,bar);} else hideTooltip();});
    window.addEventListener('scroll',()=>{if(!tooltip.hidden){const bar=root.querySelector(`.explorer-bar[aria-describedby]`); if(bar) showTooltip(Number(bar.dataset.year),bar);}}, {passive:true});
    render();
  } catch(error) { console.error('Data explorer:',error);root.innerHTML='<p role="alert">The explorer could not load the validated Treasury data. Check your connection and reload the page.</p>'; }
}

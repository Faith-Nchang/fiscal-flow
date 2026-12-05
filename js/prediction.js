import { GROUPS, prepareSpending } from './spending-data.js';
import { getPredictions, setPredictions, onPredictionsChange } from './prediction-state.js';

const OPTIONS = ['2.1', '2.14', '2.12', '2.11', '2.18', '2.10'];
const LABELS = { '2.1':'National Defense', '2.14':'Social Security', '2.12':'Medicare', '2.11':'Health', '2.18':'Net Interest', '2.10':'Education, Training, Employment, and Social Services' };
const dollars = n => `${n < 0 ? '−' : ''}$${Math.abs(n).toFixed(1)}`;
const money = n => `${n < 0 ? '−' : ''}$${(Math.abs(n) / 1e9).toFixed(1)} billion`;
const fresh = () => ({ choice: null, allocation: GROUPS.map(() => 0), comparison: null, gap: null });

export async function initPrediction() {
  const section = document.querySelector('#prediction');
  const panel = section?.querySelector('.prediction-space');
  if (!panel) return;
  panel.classList.add('prediction-interactive');
  panel.innerHTML = '<p role="status">Loading the Treasury data…</p>';
  try {
    const d3 = await import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm');
    const data = prepareSpending(await d3.csv('data/MTS_fiscal_data.csv'));
    let answer = fresh(), step = 0;
    const callback = document.createElement('span');
    callback.className = 'prediction-callback';
    document.querySelector('#deficit .deficit-note')?.append(callback);
    const updateCallback = value => {
      callback.textContent = value ? `You estimated $${value.gap} spent per $100 collected. In FY2026, the actual amount was ${dollars(data.per100)}.` : `In FY2026, the government spent ${dollars(data.per100)} for every $100 collected.`;
    };
    onPredictionsChange(updateCallback);
    updateCallback(getPredictions());
    const allocationSum = () => answer.allocation.reduce((sum, n) => sum + n, 0);
    function canContinue() {
      if (step === 0) return answer.choice !== null;
      if (step === 1) return allocationSum() === 100;
      if (step === 2) return answer.comparison !== null;
      return answer.gap !== null;
    }
    function options(codes, field) {
      return `<fieldset class="prediction-options"><legend class="sr-only">Choose one option</legend>${codes.map(code => `<label class="prediction-option"><input type="radio" name="${field}" value="${code}" ${answer[field] === code ? 'checked' : ''}><span>${LABELS[code]}</span></label>`).join('')}</fieldset>`;
    }
    function allocationMarkup() {
      return `<p class="allocation-balance">Remaining <strong id="allocation-remaining">$${100-allocationSum()}</strong></p><div class="allocation-stack" aria-hidden="true">${GROUPS.map((g,i) => `<span style="background:${g.color};width:${answer.allocation[i]}%"></span>`).join('')}</div><div class="allocation-inputs">${GROUPS.map((g,i) => `<label class="allocation-row"><span><i style="background:${g.color}" aria-hidden="true"></i>${g.name}</span><span class="allocation-number">$<input type="number" inputmode="numeric" min="0" max="100" step="1" data-index="${i}" value="${answer.allocation[i]}" aria-label="${g.name} allocation in dollars"></span></label>`).join('')}</div><p class="allocation-note">Estimates are whole dollars. “Other” includes all remaining net spending, including offsets.</p>`;
    }
    function renderQuestion() {
      section.classList.remove('showing-reveal');
      const content = [
        `<h3>Of all the functions the federal government funds, which one receives the most?</h3><p>Select the function you believe accounted for the largest share of federal spending in FY2026.</p>${options(OPTIONS,'choice')}`,
        `<h3>How do you think every $100 of federal spending is distributed?</h3><p>Estimate where the government’s net spending actually goes—not how you would prefer to spend it. Allocate all $100.</p>${allocationMarkup()}`,
        `<h3>Which do you think the federal government spent more on in FY2026?</h3><p>Net interest is the government’s interest spending, net of interest it receives.</p>${options(['2.1','2.18'],'comparison')}`,
        `<h3>For every $100 the federal government collected in FY2026, how much do you think it spent?</h3><p>Move the slider to make your estimate. $100 marks the amount collected.</p><div class="gap-estimate"><output id="gap-output">$${answer.gap ?? 100}</output><label for="gap-range">Estimated spending per $100 collected</label><div class="gap-slider"><span class="gap-reference" aria-hidden="true"></span><input id="gap-range" type="range" min="0" max="200" step="1" value="${answer.gap ?? 100}"></div><div class="gap-labels"><span>$0</span><span>$100 collected</span><span>$200</span></div><button type="button" class="prediction-link" data-action="confirm-gap">${answer.gap === null ? 'Use this estimate' : 'Estimate selected'}</button></div>`
      ];
      panel.innerHTML = `<div class="prediction-top"><span>YOUR PREDICTIONS</span><span>0${step+1} / 04</span></div><div class="prediction-progress" aria-hidden="true"><span style="width:${(step+1)*25}%"></span></div><div class="prediction-question"><p class="prediction-kicker">QUESTION 0${step+1}</p>${content[step]}</div><p class="prediction-error" role="status"></p><div class="prediction-actions"><button type="button" class="prediction-link" data-action="previous" ${step===0?'disabled':''}>← Previous</button><button type="button" class="prediction-primary" data-action="next" ${canContinue()?'':'disabled'}>${step===3?'Reveal the Reality':'Next →'}</button></div><button type="button" class="prediction-skip" data-action="skip">Skip predictions and see the data →</button>`;
    }
    function syncAllocation() {
      panel.querySelector('#allocation-remaining').textContent = `$${100-allocationSum()}`;
      panel.querySelectorAll('.allocation-stack span').forEach((node,i) => node.style.width = `${answer.allocation[i]}%`);
      panel.querySelector('[data-action="next"]').disabled = !canContinue();
    }
    function barChart(container, rows, options = {}) {
      let min = Math.min(0, d3.min(rows, d => d.value)), max = Math.max(0, d3.max(rows, d => d.value));
      if (options.diverging) { const extent = Math.max(Math.abs(min), Math.abs(max)) || 1; min = -extent; max = extent; }
      const scale = d3.scaleLinear().domain(min === max ? [0,1] : [min,max]).range([0,100]);
      const chart = d3.select(container).append('div').attr('class', options.diverging ? 'reveal-bars diverging-chart' : 'reveal-bars');
      const axis = chart.append('div').attr('class', options.diverging ? 'reveal-scale diverging-scale' : 'reveal-scale').attr('aria-hidden','true');
      if (options.diverging) {
        axis.append('span').attr('class','diverging-min-label').text(options.format(min));
        axis.append('span').attr('class','diverging-zero-label').style('left', `${scale(0)}%`).text('$0');
        axis.append('span').attr('class','diverging-max-label').text(options.format(max));
      } else axis.html(`<span>${options.format(min)}</span><span>${options.format((min + max)/2)}</span><span>${options.format(max)}</span>`);
      const row = chart.selectAll('.reveal-row').data(rows).join('div').attr('class','reveal-row');
      const labels = row.append('div').attr('class','reveal-label');
      labels.append('span').text(d => d.name);
      labels.append('strong').classed('sr-only', Boolean(options.diverging)).text(d => options.format(d.value) + (d.share !== undefined ? ` · ${d.share.toFixed(1)}%` : ''));
      const track = row.append('div').attr('class','reveal-track').attr('aria-hidden','true');
      track.append('span').attr('class','reveal-zero').style('left', `${scale(0)}%`);
      const bars = track.append('span').attr('class', d => `reveal-bar ${d.className || ''}`).style('left', d => `${Math.min(scale(0),scale(d.value))}%`).style('width','0%');
      if (options.diverging) {
        track.append('span').attr('class', d => `diverging-value ${d.value < 0 ? 'is-negative' : scale(d.value) > 78 ? 'is-end' : 'is-positive'}`)
          .style('left', d => `${scale(d.value)}%`)
          .text(d => options.format(d.value));
      }
      if (options.diverging || matchMedia('(prefers-reduced-motion: reduce)').matches) bars.style('width',d => `${Math.abs(scale(d.value)-scale(0))}%`);
      else bars.transition().duration(650).style('width',d => `${Math.abs(scale(d.value)-scale(0))}%`);
      if (options.subtext) row.append('p').attr('class','reveal-subtext').text(options.subtext);
    }
    function renderReveal(personalized) {
      const ranked = [...data.functions].sort((a,b) => b.amount-a.amount);
      const largest = ranked[0];
      const predicted = personalized ? data.functions.find(f => f.code === answer.choice) : null;
      const rankText = predicted ? predicted.code === largest.code ? `You chose ${largest.name}, the largest function in FY2026.` : `You chose ${predicted.name}. ${largest.name} was larger by ${money(largest.amount-predicted.amount)}.` : `${largest.name} was the largest spending function in FY2026.`;
      const groups = data.groups.map((g,i) => ({ ...g, actual:100*g.amount/data.total, guess:personalized ? answer.allocation[i] : null }));
      const worst = personalized ? groups.reduce((a,b) => Math.abs(b.guess-b.actual)>Math.abs(a.guess-a.actual)?b:a) : null;
      const defense = data.functions.find(f=>f.code==='2.1'), interest = data.functions.find(f=>f.code==='2.18');
      const winner = defense.amount > interest.amount ? defense : interest;
      section.classList.add('showing-reveal');
      panel.innerHTML = `<div class="prediction-top"><span>THE REVEAL</span><span>FY 2026</span></div><div class="reveal-intro"><p class="prediction-kicker">FROM EXPECTATION TO EVIDENCE</p><h3>Let’s look at the whole picture.</h3><p>The numbers below are derived from Treasury’s annual net outlays.</p></div><section class="reveal-section"><p class="prediction-kicker">01 / SPENDING PRIORITIES</p><h4>Where the money actually goes</h4><p>${rankText} Amounts are nominal; negative functions are offsets.</p><div id="reveal-ranking"></div><div class="reveal-legend"><span><i class="legend-largest"></i>Largest actual</span>${predicted && predicted.code !== largest.code ? '<span><i class="legend-predicted"></i>Your prediction</span>' : ''}<span><i class="legend-other"></i>Other functions</span></div></section><section class="reveal-section"><p class="prediction-kicker">02 / EVERY $100</p><h4>${personalized?'Perception versus reality':'The spending mix'}</h4><p>${personalized ? `Your largest difference was ${worst.name}: you estimated ${dollars(worst.guess)}; the data shows ${dollars(worst.actual)} per $100 of net spending.` : 'Actual dollars per $100 of net spending, including offsets in the residual group.'}</p><div id="reveal-allocation"></div><p class="reveal-footnote">“All other” is the residual after the five named functions. Negative offsets are included; amounts may not sum exactly when rounded.</p></section><section class="reveal-section"><p class="prediction-kicker">03 / THE HIDDEN EXPENSE</p><h4>Defense and net interest</h4><p>${winner.name} exceeded ${winner.code==='2.1'?'Net Interest':'National Defense'} by ${money(Math.abs(defense.amount-interest.amount))} in FY2026.${personalized ? ` You predicted ${LABELS[answer.comparison]}.` : ''} Net interest is interest paid on federal debt, net of interest received.</p><div id="reveal-interest"></div></section><div class="reveal-end"><p>Now that you know where the money goes, let’s follow how it gets there.</p><a href="#flow" class="prediction-primary">Follow the money →</a><button type="button" class="prediction-link" data-action="restart">Start over</button></div><p class="reveal-source">Source: <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury, Monthly Treasury Statement Table 9 ↗</a></p>`;
      const insight = document.createElement('div');
      const allocationSection = panel.querySelector('#reveal-allocation').closest('.reveal-section');
      const allocationQuestion = document.createElement('p');
      allocationQuestion.className = 'reveal-question-context';
      allocationQuestion.textContent = personalized ? 'We asked: How do you think every $100 of federal spending is distributed?' : 'How is every $100 of federal spending distributed?';
      allocationSection.querySelector('h4').after(allocationQuestion);
      insight.className = 'reveal-key-insight';
      insight.innerHTML = `<span class="insight-label">LARGEST SPENDING FUNCTION</span><strong>${(100*largest.amount/data.total).toFixed(1)}<small>%</small></strong><span>${largest.name}’s share of net outlays</span>`;
      panel.querySelector('.reveal-intro').append(insight);
      panel.querySelector('#reveal-ranking').setAttribute('aria-label','Spending functions ranked by nominal net outlays; negative values are offsets');
      panel.querySelector('#reveal-allocation').setAttribute('aria-label','Predicted and actual dollars per one hundred dollars of net spending');
      const positive = ranked.filter(f => f.amount >= 0);
      const topFive = positive.slice(0, 5);
      const topCodes = new Set(topFive.map(f => f.code));
      const spotlight = predicted && !topCodes.has(predicted.code) && predicted.amount >= 0 ? [...topFive, predicted] : topFive;
      const ranking = panel.querySelector('#reveal-ranking');
      const rankingLegend = panel.querySelector('.reveal-section .reveal-legend');
      const intro = document.createElement('p');
      intro.className = 'ranking-caption';
      intro.textContent = `Five largest functions${spotlight.length > 5 ? ', plus your prediction' : ''} · FY2026 nominal dollars · share of net outlays`;
      ranking.append(intro);
      const asBar = f => ({name: `${f.name}${f.code===largest.code ? ' · largest' : f.code===predicted?.code ? ' · your prediction' : ''}`, value:f.amount, share:100*f.amount/data.total, className:f.code===largest.code?'largest':f.code===predicted?.code?'predicted':''});
      barChart(ranking, spotlight.map(asBar), {format:money});
      ranking.querySelector('.reveal-bars').prepend(rankingLegend);
      const details = document.createElement('details');
      details.className = 'ranking-details';
      const summary = document.createElement('summary');
      summary.textContent = 'View all functions and offsets';
      details.append(summary);
      const heading = document.createElement('h5'); heading.textContent = 'All functions, including offsets'; details.append(heading);
      const explanation = document.createElement('p'); explanation.textContent = 'Bars to the right of zero add to net outlays. Negative bars to the left are net offsets, including receipts or recoveries that reduce the reported total.'; details.append(explanation);
      const legend = document.createElement('div'); legend.className = 'offset-legend';
      legend.innerHTML = '<span><i class="offset-swatch"></i>Negative net outlay</span><span><i class="positive-swatch"></i>Positive net outlay</span>';
      details.append(legend);
      const fullChart = document.createElement('div'); fullChart.setAttribute('role','group'); fullChart.setAttribute('aria-label','All spending functions; negative values reduce net outlays'); details.append(fullChart);
      barChart(fullChart, ranked.map(f => ({...asBar(f), name: `${f.name}${f.amount < 0 ? ' · offset' : f.code===largest.code ? ' · largest' : f.code===predicted?.code ? ' · your prediction' : ''}`, className: f.amount < 0 ? 'offset' : 'positive'})), {format:money, diverging:true});
      ranking.append(details);
      const allocationChart = panel.querySelector('#reveal-allocation');
      const mixLegend = document.createElement('div'); mixLegend.className = 'mix-legend';
      mixLegend.innerHTML = `${personalized ? '<span><i class="mix-swatch prediction-swatch"></i>Your prediction</span>' : ''}<span><i class="mix-swatch actual-swatch"></i>Actual net outlays</span>`;
      allocationChart.append(mixLegend);
      if (personalized) { const note = document.createElement('p'); note.className = 'mix-difference-note'; note.textContent = 'Δ shows prediction minus actual, in dollars per $100 of net spending.'; allocationChart.append(note); }
      const scroll = d3.select(allocationChart).append('div').attr('class','mix-scroll').attr('role','region').attr('aria-label','Spending mix chart; scroll horizontally on small screens').attr('tabindex','0');
      const svg = scroll.append('svg').attr('class','mix-chart').attr('viewBox','0 0 780 390').attr('aria-hidden','true');
      const margin = {top:32,right:20,bottom:96,left:62}, width = 780-margin.left-margin.right, height = 390-margin.top-margin.bottom;
      const yMin = Math.min(0, d3.min(groups,g=>g.actual));
      const yMax = Math.max(1, d3.max(groups,g=>Math.max(g.actual, personalized ? g.guess : 0)));
      const y = d3.scaleLinear().domain([yMin,yMax]).nice().range([height,0]);
      const x = d3.scaleBand().domain(groups.map(g=>g.code)).range([0,width]).padding(.25);
      const series = personalized ? ['guess','actual'] : ['actual'];
      const inner = d3.scaleBand().domain(series).range([0,x.bandwidth()]).padding(.13);
      const plot = svg.append('g').attr('transform',`translate(${margin.left},${margin.top})`);
      plot.append('g').attr('class','mix-y-axis').call(d3.axisLeft(y).ticks(5).tickSize(-width).tickFormat(v=>`$${v}`)).call(g=>g.select('.domain').remove());
      plot.append('line').attr('class','mix-zero').attr('x2',width).attr('y1',y(0)).attr('y2',y(0));
      const columns = plot.selectAll('.mix-group').data(groups).join('g').attr('class','mix-group').attr('transform',g=>`translate(${x(g.code)},0)`);
      columns.selectAll('rect').data(g=>series.map(key=>({key,value:g[key]}))).join('rect')
        .attr('class',d=>`mix-bar mix-${d.key}`).attr('x',d=>inner(d.key)).attr('width',inner.bandwidth())
        .attr('y',d=>Math.min(y(d.value),y(0))).attr('height',d=>Math.abs(y(d.value)-y(0)));
      columns.selectAll('.mix-value').data(g=>series.map(key=>({key,value:g[key]}))).join('text').attr('class','mix-value')
        .attr('x',d=>inner(d.key)+inner.bandwidth()/2).attr('y',d=>d.value < 0 ? y(d.value)+15 : y(d.value)-7).attr('text-anchor','middle').text(d=>dollars(d.value));
      const shortNames = {'2.14':['Social','Security'],'2.1':['National','Defense'],'2.12':['Medicare'],'2.11':['Health'],'2.18':['Net','Interest'],other:['All Other','Net Spending']};
      const labels = columns.append('text').attr('class','mix-category').attr('text-anchor','middle').attr('x',x.bandwidth()/2).attr('y',height+22);
      labels.selectAll('tspan').data(g=>shortNames[g.code].map((line,i)=>({line,i}))).join('tspan').attr('x',x.bandwidth()/2).attr('dy',d=>d.i ? 14 : 0).text(d=>d.line);
      if (personalized) columns.append('text').attr('class','mix-difference').attr('text-anchor','middle').attr('x',x.bandwidth()/2).attr('y',height+55).text(g=>`Δ ${dollars(g.guess-g.actual)}`);
      const table = document.createElement('table'); table.className='sr-only';
      table.innerHTML = `<caption>Amounts per $100 of net outlays${personalized ? '; difference is prediction minus actual' : ''}</caption><thead><tr><th scope="col">Function</th>${personalized ? '<th scope="col">Prediction</th>' : ''}<th scope="col">Actual</th>${personalized ? '<th scope="col">Difference</th>' : ''}</tr></thead><tbody></tbody>`;
      for (const group of groups) {
        const row = document.createElement('tr');
        row.innerHTML = `<th scope="row"></th>${personalized ? '<td></td>' : ''}<td></td>${personalized ? '<td></td>' : ''}`;
        row.querySelector('th').textContent = group.name;
        const values = personalized ? [group.guess,group.actual,group.guess-group.actual] : [group.actual];
        row.querySelectorAll('td').forEach((cell,i)=>{cell.textContent=dollars(values[i]);});
        table.querySelector('tbody').append(row);
      }
      allocationChart.append(table);
      barChart(panel.querySelector('#reveal-interest'), [defense,interest].map(f=>({name:f.name,value:f.amount,className:'largest'})), {format:money});
    }
    panel.addEventListener('change', event => {
      const input = event.target;
      if (input.name === 'choice' || input.name === 'comparison') { answer[input.name]=input.value; panel.querySelector('[data-action="next"]').disabled=false; }
    });
    panel.addEventListener('input', event => {
      const input = event.target;
      if (input.matches('[data-index]')) {
        const i=Number(input.dataset.index), n=Number(input.value), previous=answer.allocation[i];
        if (!Number.isInteger(n) || n<0 || n>100 || allocationSum()-previous+n>100 || input.value.trim()==='') {
          input.value=previous; panel.querySelector('.prediction-error').textContent='Enter whole dollars without exceeding the $100 total.';
        } else { answer.allocation[i]=n; panel.querySelector('.prediction-error').textContent=''; }
        syncAllocation();
      }
      if (input.id==='gap-range') { answer.gap=Number(input.value); panel.querySelector('#gap-output').textContent=`$${answer.gap}`; panel.querySelector('[data-action="next"]').disabled=false; panel.querySelector('[data-action="confirm-gap"]').textContent='Estimate selected'; }
    });
    panel.addEventListener('click', event => {
      const action=event.target.closest('[data-action]')?.dataset.action;
      if (!action) return;
      if(action==='confirm-gap') { answer.gap=Number(panel.querySelector('#gap-range').value); panel.querySelector('[data-action="next"]').disabled=false; event.target.textContent='Estimate selected'; }
      let changed = false;
      if(action==='previous' && step>0) { step--; renderQuestion(); changed = true; }
      if(action==='next' && canContinue()) { if(step<3) { step++; renderQuestion(); } else { setPredictions(answer); renderReveal(true); } changed = true; }
      if(action==='skip') { setPredictions(null); renderReveal(false); changed = true; }
      if(action==='restart') { answer=fresh(); step=0; setPredictions(null); renderQuestion(); changed = true; }
      if (changed) { const heading=panel.querySelector('h3'); heading?.setAttribute('tabindex','-1'); heading?.focus({preventScroll:true}); }
    });
    renderQuestion();
  } catch(error) {
    console.error('Spending prediction:',error);
    panel.innerHTML='<p role="alert">This experience could not load validated Treasury data. Check your connection and reload the page. You can still continue the story.</p><a class="inline-link" href="#flow">Continue to Follow the Money →</a>';
  }
}

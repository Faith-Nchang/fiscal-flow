import { buildFundingModel } from './sankey-data.js';
import { getPredictions } from './prediction-state.js';

const STEPS = [
  'Many sources contribute to receipts. The largest source is highlighted.',
  'Receipts combine in an aggregate pool. The pool does not assign any source to a program.',
  'The positive spending functions fan out from the pool. Adjustments are introduced next.',
  'The gap and accounting adjustments complete the bridge between receipts and net outlays.'
];
const money = n => `${n < 0 ? '−' : ''}$${Math.abs(n)>=1e12 ? (Math.abs(n)/1e12).toFixed(2)+'T' : (Math.abs(n)/1e9).toFixed(1)+'B'}`;

export async function initFlow() {
  const section=document.querySelector('#flow'), stage=section?.querySelector('.sankey-stage');
  if (!stage) return;
  stage.innerHTML='<p role="status">Loading the Treasury funding picture…</p>';
  try {
    const [d3, sankeyLib] = await Promise.all([import('https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm'),import('https://cdn.jsdelivr.net/npm/d3-sankey@0.12.3/+esm')]);
    const model=buildFundingModel(await d3.csv('data/MTS_fiscal_data.csv'));
    stage.innerHTML=`<div class="sankey-head"><div><p class="sankey-kicker">THE FUNDING PICTURE · FY2026</p><h3>Many streams, one budget</h3></div><span>02 / FLOW</span></div>
      <p class="sankey-guidance">Hover, focus, or select a node for details. Press Escape to close. The center shows an accounting bridge, not a pool of receipts alone.</p><p class="sankey-bridge-note">Center height: ${money(model.incoming)} in positive-width flows, including net receipts ${money(model.receipts)}, the gap ${money(model.gap)}, and offset adjustments ${money(model.offset)}. Offsets are not funding.</p>
      <div class="sankey-controls" role="group" aria-label="Choose a narrative step">${['Sources','Pool','Destinations','The gap'].map((name,i)=>`<button type="button" data-flow-step="${i}" aria-pressed="${i===0}"><span>0${i+1}</span> ${name}</button>`).join('')}</div>
      <div class="sankey-mobile-story"></div><p class="sankey-annotation" aria-live="polite"></p><div class="sankey-graphic"></div>
      <div class="sankey-detail" aria-live="polite"><p>Select a node to explore its amount and share.</p></div>
      <div class="sankey-tooltip" id="sankey-tooltip" role="tooltip" hidden></div>
      <details class="sankey-mobile-list"><summary>Explore sources and destinations</summary><div></div></details>
      <details class="sankey-accounting"><summary>How the accounting bridge balances</summary><div></div></details>
      <p class="sankey-source">FY2026 September fiscal-year-to-date totals · nominal dollars · <a href="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/">U.S. Treasury ↗</a></p>`;
    const graph=sankeyLib.sankey().nodeId(d=>d.id).nodeWidth(15).nodePadding(14).nodeAlign(sankeyLib.sankeyJustify).nodeSort(null).extent([[235,55],[725,615]])({nodes:model.nodes.map(d=>({...d})),links:model.links.map(d=>({...d}))});
    const largest=model.positiveSources.reduce((a,b)=>a.value>b.value?a:b);
    const svg=d3.select(stage.querySelector('.sankey-graphic')).append('svg').attr('viewBox','0 0 960 675').attr('role','group').attr('aria-label','Aggregate funding flows for fiscal year 2026. Select a node for details.');
    svg.append('text').attr('class','sankey-column-heading').attr('x',30).attr('y',26).text('RECEIPTS');
    svg.append('text').attr('class','sankey-column-heading').attr('x',480).attr('y',26).attr('text-anchor','middle').text('ACCOUNTING BRIDGE');
    svg.append('text').attr('class','sankey-column-heading').attr('x',745).attr('y',26).text('SPENDING');
    const link=svg.append('g').attr('class','sankey-links').selectAll('path').data(graph.links).join('path')
      .attr('class',d=>`sankey-link is-${d.kind}`).attr('d',sankeyLib.sankeyLinkHorizontal()).attr('fill','none').attr('stroke-width',d=>d.width);
    const nodes=svg.append('g').selectAll('g.sankey-node').data(graph.nodes).join('g').attr('class',d=>`sankey-node is-${d.kind}`).attr('role','button').attr('tabindex',0)
      .attr('aria-label',d=>d.kind==='pool'?`Accounting bridge, ${money(model.incoming)} of positive-width flows, including ${money(model.receipts)} net receipts and accounting adjustments`:`${d.name}, ${money(d.value)}`);
    nodes.append('rect').attr('x',d=>d.x0).attr('y',d=>d.y0).attr('width',d=>d.x1-d.x0).attr('height',d=>Math.max(1,d.y1-d.y0));
    const labelNodes=graph.nodes.filter(d=>d.kind!=='pool');
    for(const left of [true,false]) {
      const items=labelNodes.filter(d=>(d.x0<400)===left).sort((a,b)=>a.y0-b.y0);
      const yMin=75,yMax=604, spacing=items.length>1?Math.min(52,(yMax-yMin)/(items.length-1)):0;
      items.forEach((d,i)=>d.labelY=yMin+i*spacing);
    }
    nodes.filter(d=>d.kind!=='pool').append('line').attr('class','sankey-leader')
      .attr('x1',d=>d.x0<400?d.x0-5:d.x1+5).attr('y1',d=>(d.y0+d.y1)/2)
      .attr('x2',d=>d.x0<400?215:745).attr('y2',d=>d.labelY-4);
    nodes.filter(d=>d.kind!=='pool').append('text').attr('class','sankey-node-label')
      .attr('x',d=>d.x0<400?210:750).attr('y',d=>d.labelY).attr('text-anchor',d=>d.x0<400?'end':'start')
      .text(d=>d.name);
    const pool=nodes.filter(d=>d.kind==='pool');
    pool.append('rect').attr('class','sankey-pool-outline').attr('x',d=>d.x0-5).attr('y',d=>d.y0-5).attr('width',25).attr('height',d=>d.y1-d.y0+10);
    const detail=stage.querySelector('.sankey-detail'), annotation=stage.querySelector('.sankey-annotation');
    const tooltip=stage.querySelector('#sankey-tooltip');
    let step=0, selected=null, hovered=null, tooltipAnchor=null;
    const isVisible=d=>d.kind==='receipt'||d.kind==='pool'||(d.kind==='spending'&&step>=2)||(!['receipt','pool','spending'].includes(d.kind)&&step===3);
    function describe(d) {
      const denominator=d.kind==='receipt'?model.receipts:d.kind==='spending'?model.total:null;
      let text=d.kind==='pool'?`Bridge height: ${money(model.incoming)} in positive-width flows. Net receipts are ${money(model.receipts)}; the bridge also includes the funding gap and offset adjustments. It does not trace sources to destinations.`:`${d.name}: ${money(d.value)}${denominator?` · ${(100*d.value/denominator).toFixed(1)}% of ${d.kind==='receipt'?'net receipts':'net outlays'}`:''}.`;
      if(d.kind==='gap') text+=' This is the difference between net outlays and receipts, not a direct measure of borrowing.';
      if(d.kind==='offset') text+=' Negative spending functions reduce net outlays; this is an accounting adjustment, not new financing.';
      if(d.kind==='adjustment') text+=' Negative receipt components reduce net receipts.';
      if(d.components?.length>1) text+=` Includes ${d.components.map(c=>`${c.name}: ${money(c.value ?? c.amount)}`).join('; ')}.`;
      return text;
    }
    function showTooltip(d, anchor) {
      if (!d || !anchor || !isVisible(d)) return;
      tooltipAnchor=anchor;
      tooltip.replaceChildren();
      const kicker=document.createElement('span'); kicker.className='sankey-tooltip-kicker'; kicker.textContent='FY2026 · FEDERAL FUNDING';
      const title=document.createElement('strong'); title.textContent=d.name;
      const amount=document.createElement('p'); amount.className='sankey-tooltip-amount';
      const value=d.kind==='pool'?model.incoming:d.value;
      amount.textContent=`${money(value)}${d.kind==='pool'?' · bridge flows':''}`;
      const caption=document.createElement('p'); caption.className='sankey-tooltip-caption'; caption.textContent=describe(d);
      tooltip.append(kicker,title,amount,caption);
      tooltip.hidden=false;
      const bounds=anchor.getBoundingClientRect();
      const left=bounds.left+bounds.width/2-tooltip.offsetWidth/2;
      tooltip.style.left=`${Math.max(12,Math.min(window.innerWidth-tooltip.offsetWidth-12,left))}px`;
      const above=bounds.top-tooltip.offsetHeight-10;
      tooltip.style.top=`${above>=12?above:Math.min(bounds.bottom+10,Math.max(12,window.innerHeight-tooltip.offsetHeight-12))}px`;
      nodes.attr('aria-describedby',node=>node.id===d.id?'sankey-tooltip':null);
      stage.querySelectorAll('.sankey-mobile-list button').forEach(button=>{if(button.dataset.node===d.id) button.setAttribute('aria-describedby','sankey-tooltip'); else button.removeAttribute('aria-describedby');});
    }
    function hideTooltip() {
      tooltip.hidden=true; tooltipAnchor=null;
      nodes.attr('aria-describedby',null);
      stage.querySelectorAll('.sankey-mobile-list button').forEach(button=>button.removeAttribute('aria-describedby'));
    }
    function paint() {
      const active=selected||hovered;
      nodes.classed('is-hidden',d=>!isVisible(d)).classed('is-muted',d=>Boolean(active)&&d.id!==active&&d.kind!=='pool').classed('is-active',d=>d.id===active)
        .classed('is-narrative',d=>!active&&((step===0&&d.id===largest.id)||(step===1&&d.kind==='pool')))
        .attr('tabindex',d=>isVisible(d)?0:-1).attr('aria-hidden',d=>isVisible(d)?null:'true').attr('aria-pressed',d=>String(d.id===selected));
      link.classed('is-hidden',d=>!isVisible(d.source)||!isVisible(d.target)).classed('is-muted',d=>Boolean(active)&&d.source.id!==active&&d.target.id!==active);
      link.classed('is-narrative',d=>!active&&step===0&&d.source.id===largest.id);
      stage.querySelectorAll('.sankey-mobile-list button').forEach(button=>{const node=graph.nodes.find(d=>d.id===button.dataset.node);button.hidden=!isVisible(node);button.setAttribute('aria-pressed',String(selected===node.id));});
      stage.querySelectorAll('[data-flow-step]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.flowStep)===step)));
      section.querySelectorAll('.sankey-step').forEach((el,i)=>el.classList.toggle('is-current',i===step));
      const prediction=getPredictions();
      const a=[`${largest.name} is the largest source: ${money(largest.value)}, ${(100*largest.value/model.receipts).toFixed(1)}% of receipts.`, `Net receipts: ${money(model.receipts)}. The pooled view shows aggregate amounts.`, `Net outlays: ${money(model.total)}. These bands show positive functions; offsets appear in the next step.${prediction?.choice ? ' Compare this with the function you selected earlier.' : ''}`, `Net outlays exceed receipts by ${money(model.gap)}. Spending offsets are accounting adjustments, not funding.`];
      annotation.textContent=a[step];
      detail.textContent=active?describe(graph.nodes.find(d=>d.id===active)):STEPS[step];
    }
    function choose(d,anchor) { selected=selected===d.id?null:d.id; paint(); if(selected) showTooltip(d,anchor); else hideTooltip(); }
    nodes.on('mouseenter focus',(event,d)=>{hovered=d.id;paint();if(!selected) showTooltip(d,event.currentTarget.querySelector('rect'));}).on('mouseleave blur',()=>{hovered=null;paint();if(!selected) hideTooltip();})
      .on('click',(event,d)=>choose(d,event.currentTarget.querySelector('rect'))).on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(d,event.currentTarget.querySelector('rect'));} if(event.key==='Escape'){selected=null;hovered=null;hideTooltip();paint();}});
    const mobile=stage.querySelector('.sankey-mobile-list div');
    for(const node of graph.nodes.filter(d=>d.kind!=='pool')) {
      const button=document.createElement('button'); button.type='button'; button.dataset.node=node.id;
      button.textContent=`${node.name} · ${money(node.value)}`;
      button.addEventListener('focus',()=>{hovered=node.id;paint();if(!selected) showTooltip(node,button);});
      button.addEventListener('blur',()=>{hovered=null;paint();if(!selected) hideTooltip();});
      button.addEventListener('click',()=>choose(node,button)); mobile.append(button);
    }
    const accounting=stage.querySelector('.sankey-accounting div');
    const p=document.createElement('p');
    p.textContent=`Net receipts ${money(model.receipts)} ${model.gap>=0?'+ funding gap':'− surplus'} ${money(Math.abs(model.gap))} = net outlays ${money(model.total)}. Positive spending functions total ${money(model.total+model.offset)}; spending offsets of ${money(model.offset)} reduce that to net outlays. Offsets enter the graphical bridge only to balance positive-width bands; they are not cash or new financing.`;
    accounting.append(p);
    if(model.negativeReceipts.length) {const q=document.createElement('p'); q.textContent=`Negative receipt components also reduce net receipts: ${model.negativeReceipts.map(c=>`${c.name} ${money(c.value)}`).join('; ')}.`;accounting.append(q);}
    const steps=[...section.querySelectorAll('.sankey-step')];
    section.classList.add('sankey-enhanced');
    let manual=false, manualTimer;
    function updateStory() { stage.querySelector('.sankey-mobile-story').replaceChildren(...[...steps[step].children].map(child=>child.cloneNode(true))); }
    function setStep(n) { if(n===step)return; step=n;selected=null;hovered=null;hideTooltip();paint();updateStory(); }
    stage.querySelector('.sankey-controls').addEventListener('click',event=>{
      const button=event.target.closest('[data-flow-step]'); if(!button)return;
      const next=Number(button.dataset.flowStep); setStep(next);
      if(window.matchMedia('(min-width: 901px)').matches) {
        manual=true; clearTimeout(manualTimer);
        steps[next].scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
        manualTimer=setTimeout(()=>{manual=false;},1000);
      }
    });
    stage.addEventListener('keydown',event=>{if(event.key==='Escape'){selected=null;hovered=null;hideTooltip();paint();}});
    window.addEventListener('resize',()=>{const active=selected||hovered;if(active&&tooltipAnchor)showTooltip(graph.nodes.find(d=>d.id===active),tooltipAnchor);});
    window.addEventListener('scroll',()=>{const active=selected||hovered;if(active&&tooltipAnchor)showTooltip(graph.nodes.find(d=>d.id===active),tooltipAnchor);},{passive:true});
    document.addEventListener('pointerdown',event=>{if(selected&&!event.target.closest('.sankey-node, .sankey-mobile-list button')){selected=null;hovered=null;hideTooltip();paint();}});
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>{if(manual||window.matchMedia('(max-width: 900px)').matches)return;const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio);if(visible.length)setStep(Number(visible[0].target.dataset.step));},{rootMargin:'-25% 0px -55% 0px',threshold:[0,.15,.4]});
      steps.forEach(el=>observer.observe(el));
    }
    updateStory(); paint();
  } catch(error) {
    console.error('Funding flow:',error);
    stage.innerHTML='<p role="alert">The funding flow could not be loaded or reconciled. Check your connection and reload the page.</p>';
  }
}

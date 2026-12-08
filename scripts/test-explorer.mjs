import assert from 'node:assert/strict';
import fs from 'node:fs';
import { prepareExplorer, getExplorerView } from '../js/explore-data.js';
import { positionExplorerLabels, wrapExplorerLabel } from '../js/explorer-layout.js';
const lines=fs.readFileSync(new URL('../data/MTS_fiscal_data.csv',import.meta.url),'utf8').trim().split(/\r?\n/);
const parse=line=>[...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replaceAll('""','"'));
const headers=parse(lines.shift()), rows=lines.map(line=>Object.fromEntries(parse(line).map((v,i)=>[headers[i],v])));
const model=prepareExplorer(rows);
assert.deepEqual(model.years,Array.from({length:11},(_,i)=>2016+i));
const base={mode:'spending',from:2022,to:2026,first:'2.14',second:'2.12',source:'1.1',unit:'money'};
const view=getExplorerView(model,base);
assert.equal(view.points.length,5);
assert.equal(view.points[0].values[0],model.series.find(r=>r.year===2022).spending['2.14']);
assert.match(view.note,/Social Security/);
assert.equal(getExplorerView(model,{...base,from:2025,to:2025}).points.length,1);
const share=getExplorerView(model,{...base,unit:'share'}), row=model.series.find(r=>r.year===2022);
assert.ok(Math.abs(share.points[0].values[0]-row.spending['2.14']/row.outlays*100)<1e-10);
const custom=getExplorerView(model,{...base,first:'2.18',second:'2.1',from:2016,to:2026});
assert.match(custom.note,/reversal|led|equal/);
assert.throws(()=>getExplorerView(model,{...base,first:'2.14',second:'2.14'}));
const revenue=getExplorerView(model,{...base,mode:'revenue',unit:'share'});
assert.equal(revenue.years[0].year,2022);
assert.ok(Math.abs(revenue.points[0].values[0]-row.revenue['1.1']/row.receipts*100)<1e-10);
assert.match(revenue.note,/percentage points|unchanged/);
const deficit=getExplorerView(model,{...base,mode:'deficit'});
assert.equal(deficit.points[0].values[0],row.receipts-row.outlays);
assert.ok(deficit.annotation.value===Math.min(...deficit.points.map(p=>p.values[0])));
const surplusModel={...model,series:[{year:2020,receipts:150,outlays:100,balance:50},{year:2021,receipts:125,outlays:100,balance:25}]};
assert.match(getExplorerView(surplusModel,{...base,mode:'deficit',from:2020,to:2021}).note,/no deficit.*smallest surplus/i);
assert.throws(()=>prepareExplorer([]));
for (const first of model.spending) for (const second of model.spending) {
  if(first.code===second.code) continue;
  for(const positions of [[0,0],[150,150],[310,310],[0,310],[310,0]]) {
    const labels=positionExplorerLabels([first,second].map((item,index)=>({index,lines:wrapExplorerLabel(item.name),pointY:positions[index]})),310);
    for(const label of labels) { assert.ok(label.top>=0 && label.top+label.height<=310); assert.equal(label.lines.join(' '), [first,second][label.index].name); }
    const sorted=[...labels].sort((a,b)=>a.top-b.top);
    assert.ok(sorted[0].top+sorted[0].height<=sorted[1].top);
  }
}
console.log('PASS: annual selections, comparisons, shares, single years, range preservation and balances');

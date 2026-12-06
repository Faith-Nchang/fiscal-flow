import { prepareSpending } from './spending-data.js';

const RECEIPTS = [
  {id:'income', name:'Individual income taxes', codes:['1.1']},
  {id:'social', name:'Social insurance & retirement', codes:['1.3.1','1.3.2','1.3.3']},
  {id:'corporate', name:'Corporate income taxes', codes:['1.2']},
  {id:'customs', name:'Customs duties', codes:['1.6']},
  {id:'excise', name:'Excise taxes', codes:['1.4']},
  {id:'misc', name:'Miscellaneous receipts', codes:['1.7']},
  {id:'estate', name:'Estate & gift taxes', codes:['1.5']},
];
const MAIN = ['2.14','2.12','2.11','2.1','2.18','2.13','2.15','2.10'];
const NAMES = {'2.14':'Social Security','2.12':'Medicare','2.11':'Health','2.1':'National defense','2.18':'Net interest','2.13':'Income security','2.15':'Veterans benefits','2.10':'Education & social services'};
const FIELD = 'Current FYTD Receipt or Outlay Amount';

// Build an accounting bridge, not a tracing of particular dollars. Negative
// components become separate adjustments; no link ever has a negative value.
export function buildFundingModel(rows) {
  const spending = prepareSpending(rows);
  const snapshot = rows.filter(row => row['Record Date'] === '2026-09-30');
  const values = new Map();
  for (const row of snapshot.filter(row => row['Data Type Code'] === 'D' && row['Sequence Number Code'].startsWith('1.'))) {
    const code = row['Sequence Number Code'], raw = row[FIELD];
    if (values.has(code) || !/^-?\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error(`Invalid receipt ${code}`);
    values.set(code, {name:row['Classification Description'], value:Number(raw)});
  }
  const required = RECEIPTS.flatMap(g => g.codes);
  if (values.size !== required.length || required.some(code => !values.has(code))) throw new Error('Missing or unexpected receipt category');
  const receiptSum = [...values.values()].reduce((sum, item) => sum + item.value, 0);
  if (Math.abs(receiptSum-spending.receipts) > .1) throw new Error('Receipt components do not reconcile');
  const sources = RECEIPTS.map(group => ({...group, components:group.codes.map(code => ({...values.get(code),code}))}));
  const positiveSources = sources.map(group => ({...group, value:group.components.reduce((s,c)=>s+Math.max(0,c.value),0)})).filter(group=>group.value>0);
  const negativeReceipts = sources.flatMap(group => group.components.filter(c=>c.value<0));
  const positive = spending.functions.filter(f=>f.amount>0);
  const negative = spending.functions.filter(f=>f.amount<0);
  const main = MAIN.map(code=>positive.find(f=>f.code===code)).filter(Boolean).map(f=>({id:f.code,name:NAMES[f.code],value:f.amount,components:[f]}));
  const other = positive.filter(f=>!MAIN.includes(f.code));
  if(other.length) main.push({id:'other',name:'Other functions',value:other.reduce((s,f)=>s+f.amount,0),components:other});
  const offset = -negative.reduce((s,f)=>s+f.amount,0);
  const negativeReceipt = -negativeReceipts.reduce((s,c)=>s+c.value,0);
  const gap = spending.total-spending.receipts;
  const nodes = [{id:'pool',name:'Pooled federal funding',kind:'pool'}, ...positiveSources.map(g=>({...g,kind:'receipt'})), ...main.map(g=>({...g,kind:'spending'}))];
  const links = [...positiveSources.map(g=>({source:g.id,target:'pool',value:g.value,kind:'receipt'})), ...main.map(g=>({source:'pool',target:g.id,value:g.value,kind:'spending'}))];
  function add(id,name,kind,value,incoming,components=[]) {
    if(value <= 0) return;
    nodes.push({id,name,kind,value,components});
    links.push({source:incoming?id:'pool',target:incoming?'pool':id,value,kind});
  }
  add('gap','Funding gap','gap',Math.max(0,gap),true);
  add('surplus','Surplus','surplus',Math.max(0,-gap),false);
  add('offsets','Spending offsets','offset',offset,true,negative);
  add('receipt-offsets','Negative receipts','adjustment',negativeReceipt,false,negativeReceipts);
  const incoming=links.filter(l=>l.target==='pool').reduce((s,l)=>s+l.value,0), outgoing=links.filter(l=>l.source==='pool').reduce((s,l)=>s+l.value,0);
  if (links.some(l=>!Number.isFinite(l.value)||l.value<=0) || Math.abs(incoming-outgoing)>.1) throw new Error('Funding bridge does not reconcile');
  return {...spending, sources, positiveSources, negative, negativeReceipts, offset, gap, incoming, outgoing,nodes,links};
}

// Shared, in-memory state for the current page session. Consumers may subscribe
// and read a defensive copy; no predictions are stored or sent elsewhere.
let submitted = null;
const listeners = new Set();
export function getPredictions() { return submitted ? structuredClone(submitted) : null; }
export function setPredictions(value) { submitted = value ? structuredClone(value) : null; listeners.forEach(fn => fn(getPredictions())); }
export function onPredictionsChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

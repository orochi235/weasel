/** Median across rounds of each figure in <pass>/<node>/runs.jsonl, per label: `node digest.mjs teitou-2/teitou`. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const runs = readFileSync(join(import.meta.dirname, process.argv[2], 'runs.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const by = new Map();
for (const { result } of runs) {
  const rows = by.get(result.label) ?? new Map();
  by.set(result.label, rows);
  for (const group of ['microNsPerCall', 'editMsPerBatch']) {
    for (const [k, v] of Object.entries(result[group])) rows.set(`${group}.${k}`, [...(rows.get(`${group}.${k}`) ?? []), v]);
  }
}
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
const labels = [...by.keys()];
const figures = [...by.get(labels[0]).keys()];
console.log(['figure', ...labels].join('\t'));
for (const f of figures) console.log([f, ...labels.map((l) => median(by.get(l).get(f)).toFixed(f.startsWith('micro') ? 1 : 3))].join('\t'));

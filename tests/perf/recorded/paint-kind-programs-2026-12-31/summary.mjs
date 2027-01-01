/** `node summary.mjs <runs.jsonl>`: the median of each side's run medians, and each side against `before`. */
import { readFileSync } from 'node:fs';

const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const cases = new Map();
for (const r of rows) {
  const { name } = r;
  if (!cases.has(name)) cases.set(name, {});
  (cases.get(name)[r.label] ??= []).push(median(r.ms));
}
console.log(rows[0].machine.host, rows[0].machine.cpu);
for (const [name, sides] of cases) {
  const base = median(sides.before);
  const parts = Object.entries(sides).map(([label, ms]) =>
    `${label} ${median(ms).toFixed(4)} ms (${Math.min(...ms).toFixed(3)}-${Math.max(...ms).toFixed(3)}, ${((median(ms) / base - 1) * 100).toFixed(1)}%)`);
  console.log(`${name.padEnd(38)} ${parts.join('  ')}`);
}

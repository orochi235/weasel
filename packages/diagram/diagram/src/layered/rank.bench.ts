/**
 * Network simplex ranking at the sizes a generated dependency diagram reaches. Run on the fleet:
 * `onto do --kind bench -- npm run bench:rank`. Prints one JSON line per run as it finishes, then a
 * line per case with the median.
 */
import { graphOf, type GraphCluster, type GraphEdge, type GraphNode } from '../graph';
import { simplexRanks } from './rank';

/** A tree is already optimal after the longest-path start; a DAG with cross edges pivots; clusters add arcs. */
const CASES = [
  { size: 200, extra: 0.3, clustered: false },
  { size: 2000, extra: 0.3, clustered: true },
  { size: 2000, extra: 0, clustered: false },
  { size: 20000, extra: 0, clustered: false },
];
const RUNS = 5;
/** A case stops taking runs once they add up to this, so a slow ranking still reports. */
const BUDGET_MS = 30_000;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function graphFor(size: number, extra: number, clustered: boolean): ReturnType<typeof graphOf> {
  const rand = seeded(size);
  const nodes: GraphNode[] = Array.from({ length: size }, (_, i) => ({ id: `n${i}`, bounds: { x: 0, y: 0, width: 60, height: 30 }, pinned: false }));
  const edges: GraphEdge[] = [];
  for (let i = 1; i < size; i++) {
    edges.push({ id: `t${i}`, from: `n${Math.floor(rand() * i)}`, to: `n${i}` });
    if (rand() < extra) edges.push({ id: `x${i}`, from: `n${Math.floor(rand() * i)}`, to: `n${i}` });
  }
  const clusters: GraphCluster[] = !clustered ? [] : Array.from({ length: Math.ceil(size / 10) }, (_, c) => ({
    id: `g${c}`,
    members: nodes.slice(c * 10, c * 10 + 10).map((n) => n.id),
    inset: { top: 12, right: 12, bottom: 12, left: 12 },
  }));
  return graphOf(nodes, edges, clusters);
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const NONE = new Set<string>();

CASES.forEach(({ size, extra, clustered }, at) => {
  const name = `rank-${size}${extra > 0 ? '-dag' : '-tree'}${clustered ? '-clustered' : ''}`;
  const graph = graphFor(size, extra, clustered);
  const w0 = performance.now();
  simplexRanks(graph, NONE);
  const warm = performance.now() - w0;
  const times: number[] = warm > BUDGET_MS / RUNS ? [warm] : [];
  if (times.length > 0) process.stdout.write(`${JSON.stringify({ case: name, run: 0, ms: warm, cold: true })}\n`);
  for (let run = times.length; run < RUNS && times.reduce((s, t) => s + t, 0) < BUDGET_MS; run++) {
    const t0 = performance.now();
    simplexRanks(graph, NONE);
    const ms = performance.now() - t0;
    times.push(ms);
    process.stdout.write(`${JSON.stringify({ case: name, run, ms })}\n`);
  }
  process.stdout.write(`${at + 1}/${CASES.length} ${name.padEnd(26)}  median ${median(times).toFixed(2).padStart(9)} ms  min ${Math.min(...times).toFixed(2).padStart(9)} ms\n`);
  process.stdout.write(`onto: progress ${at + 1}/${CASES.length}\n`);
});

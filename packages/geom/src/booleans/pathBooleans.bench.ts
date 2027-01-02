/**
 * What the path booleans cost: simple pairs, paths of many contours, dense
 * curves, the clipper's fallback, divides, and the knife. Two copies of geom's
 * source are timed in one process, sample by sample in turn, so a machine's
 * drift lands on both. `scripts/bench-geom-booleans.sh <base sha>` checks the
 * base out beside this one and runs it; on the fleet:
 * `onto do --kind bench --solo -- bash scripts/bench-geom-booleans.sh <base sha>`.
 * Prints one JSON line per case: raw milliseconds per call for each copy.
 */
import { cpus, hostname, loadavg } from 'node:os';
import { pathToFileURL } from 'node:url';
import type { Path, PolygonPath } from '../path';
import type * as Ops from './ops';
import type * as Split from './splitBySegment';
import { circle, rect, rng, shape } from './curveShapes.fixtures';
import { DIGITS, glyphCell } from './glyphCell.fixture';
import { PATH_C, PATH_L, PATH_M, PATH_Z } from '../commands';

type Geom = Omit<typeof Ops, 'pathFaceArrangement'> & typeof Split & {
  pathFaceArrangement?: typeof Ops.pathFaceArrangement;
};

const SAMPLES = 15;
const SAMPLE_MS = 60;

const joined = (paths: readonly PolygonPath[]): PolygonPath => ({
  kind: 'polygon', fillRule: 'nonzero',
  commands: Uint8Array.from(paths.flatMap((p) => [...p.commands])),
  coords: Float32Array.from(paths.flatMap((p) => [...p.coords])),
});

/** A ring of `n` cubics rippling around a circle of radius `r`. */
function ripple(cx: number, cy: number, r: number, n: number): PolygonPath {
  const at = (i: number, k: number) => {
    const a = (i / n) * Math.PI * 2, d = r * (1 + k);
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  };
  const xs = at(0, 0);
  for (let i = 0; i < n; i++) xs.push(...at(i + 1 / 3, i % 2 ? 0.03 : -0.03), ...at(i + 2 / 3, i % 2 ? 0.03 : -0.03), ...at(i + 1, 0));
  return { kind: 'polygon', fillRule: 'nonzero', commands: Uint8Array.from([PATH_M, ...new Array<number>(n).fill(PATH_C), PATH_Z]), coords: Float32Array.from(xs) };
}

const dots = (nx: number, ny: number, r: number): PolygonPath =>
  joined(Array.from({ length: nx * ny }, (_, i) => circle(10 * (i % nx), 10 * Math.floor(i / nx), r)));

function straight(n: number, cx: number): PolygonPath {
  const xs = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, d = i % 2 ? 100 : 90;
    return [cx + Math.cos(a) * d, Math.sin(a) * d];
  }).flat();
  return { kind: 'polygon', fillRule: 'nonzero', commands: Uint8Array.from([PATH_M, ...new Array<number>(n - 1).fill(PATH_L), PATH_Z]), coords: Float32Array.from(xs) };
}

const random = (seed: number, n: number): Path[] => { const r = rng(seed); return Array.from({ length: n }, () => shape(r)); };
const pairs = Array.from({ length: 20 }, (_, i) => random(i + 1, 2));
const grid = dots(16, 16, 4), offset = joined([ripple(75, 75, 60, 40)]);
const dense = [ripple(0, 0, 100, 300), ripple(40, 10, 100, 300)];
const huge = [ripple(0, 0, 100, 2500), ripple(40, 10, 100, 2500)];
const twelve = random(99, 12), row = Array.from({ length: 40 }, (_, i) => circle(i * 6, 0, 10));
const digits = glyphCell(DIGITS);

interface BenchCase {
  run: (g: Geom) => unknown;
  requires: keyof Geom;
}

const CASES: Record<string, ((g: Geom) => unknown) | BenchCase> = {
  'union, two circles': (g) => g.pathUnion(circle(0, 0, 10), circle(12, 3, 8)),
  'all four ops, 20 random pairs': (g) => {
    for (const [a, b] of pairs) { g.pathUnion(a, b); g.pathIntersect(a, b); g.pathSubtract(a, b); g.pathExclude(a, b); }
  },
  'subtract, 256 circles less a ripple': (g) => g.pathSubtract(grid, offset),
  'union, two rings of 300 cubics': (g) => g.pathUnion(...dense),
  'union, straight 600-gons (clipper)': (g) => g.pathUnion(straight(600, 0), straight(600, 30)),
  'union, two rings of 2500 cubics (clipper)': (g) => g.pathUnion(...huge),
  'trim, 40 circles': (g) => g.pathTrim(...row),
  'divide, 12 random shapes': (g) => g.pathDividePieces(...twelve),
  'face arrangement, 10 glyphs': {
    run: (g) => g.pathFaceArrangement?.(digits),
    requires: 'pathFaceArrangement',
  },
  'divide, 256 circles and a rect': (g) => g.pathDividePieces(grid, rect(5, 5, 80, 80)),
  'knife, 256 circles': (g) => g.splitPathBySegment(grid, { x: -20, y: 31 }, { x: 200, y: 62 }),
};

const load = async (dir: string): Promise<Geom> => ({
  ...await import(pathToFileURL(`${dir}/booleans/ops.ts`).href), ...await import(pathToFileURL(`${dir}/booleans/splitBySegment.ts`).href),
});

const [base, here] = await Promise.all(process.argv.slice(2, 4).map(load));
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1]!;
process.stdout.write(`${JSON.stringify({ host: hostname(), cpu: cpus()[0]?.model, load: loadavg(), node: process.version, at: new Date().toISOString() })}\n`);
for (const [name, entry] of Object.entries(CASES)) {
  if (typeof entry !== 'function' && (typeof base?.[entry.requires] !== 'function' || typeof here?.[entry.requires] !== 'function')) {
    process.stdout.write(`${JSON.stringify({ name, skipped: `missing ${entry.requires}` })}\n`);
    continue;
  }
  const run = typeof entry === 'function' ? entry : entry.run;
  const time = (g: Geom, calls: number) => {
    const t0 = performance.now();
    for (let i = 0; i < calls; i++) run(g);
    return (performance.now() - t0) / calls;
  };
  time(base!, 2); time(here!, 2);
  const calls = Math.max(1, Math.round(SAMPLE_MS / Math.max(time(base!, 3), 1e-3)));
  const ms: Record<'base' | 'here', number[]> = { base: [], here: [] };
  for (let s = 0; s < SAMPLES; s++) {
    if (s % 2) { ms.here.push(time(here!, calls)); ms.base.push(time(base!, calls)); }
    else { ms.base.push(time(base!, calls)); ms.here.push(time(here!, calls)); }
  }
  const b = median(ms.base), h = median(ms.here);
  process.stdout.write(`${JSON.stringify({ name, calls, base: b, here: h, ratio: h / b, ms })}\n`);
}

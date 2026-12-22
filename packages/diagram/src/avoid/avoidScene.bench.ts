/**
 * Avoid routing on a large document that is mostly not a diagram: what each
 * edit and drag frame pays to read the scene. Run on the fleet:
 * `onto do --kind bench -in weasel -- npm run bench:avoid-scene`, which runs it
 * as one vitest test (`tests/perf/vitest.scene-bench.config.ts`). Prints one
 * line per case, the same diagram alone beside it as the floor.
 */
import { it } from 'vitest';
import { createScene, type RectPose, type Scene } from '@weasel-js/core';
import { DIAGRAM_PASS_ORDER } from '../passOrder';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import { installAvoidRouting } from './install';

type BenchScene = Scene<unknown, 'main', RectPose>;

const SHAPES = 40;
const CONNECTORS = 40;
const PLAIN = 50_000;
const COLS = 8;
const PITCH = 180;
const ROUNDS = 60;

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

/** `plain` nodes outside the diagram, then the diagram. */
function build(plain: number): BenchScene {
  const nodes: unknown[] = [];
  for (let k = 0; k < plain; k++) {
    nodes.push({ id: `p${k}`, kind: 'mark', layer: 'main', pose: { x: (k % 250) * 20, y: 5000 + Math.floor(k / 250) * 20, width: 10, height: 10 }, data: {} });
  }
  for (let k = 0; k < SHAPES; k++) {
    nodes.push({ id: `s${k}`, kind: 'mark', layer: 'main', pose: { x: (k % COLS) * PITCH, y: Math.floor(k / COLS) * PITCH, width: 60, height: 40 }, data: { diagram: {} } });
  }
  for (let k = 0; k < CONNECTORS; k++) {
    nodes.push({
      id: `e${k}`, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, router: 'avoid' } },
      dependsOn: [`s${k % SHAPES}`, `s${(k + COLS + 1) % SHAPES}`], derivePath: EDGE_DERIVE_PATH,
    });
  }
  return createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: nodes as never });
}

/** The median milliseconds of each case on a diagram beside `plain` other nodes. */
function measure(plain: number): Record<string, number> {
  const scene = build(plain);
  const routing = installAvoidRouting(scene);
  let t0 = 0;
  let took = 0;
  scene.addEditPass(() => { t0 = performance.now(); return null; }, { order: DIAGRAM_PASS_ORDER.avoid - 0.5 });
  scene.addEditPass(() => { took = performance.now() - t0; return null; }, { order: DIAGRAM_PASS_ORDER.avoid + 0.5 });
  const rounds = (edit: (k: number) => void): number => {
    const times: number[] = [];
    for (let k = 0; k < ROUNDS; k++) {
      edit(k);
      if (k >= 10) times.push(took);
    }
    return median(times);
  };
  const pose = (id: string) => scene.get(id as never)!.pose;
  const nudge = (id: string, k: number) => scene.setPose(id as never, { ...pose(id), x: pose(id).x + (k % 2 === 0 ? 3 : -3) });
  const out: Record<string, number> = {};
  out['move a shape'] = rounds((k) => nudge('s9', k));
  if (plain > 0) {
    out['move a plain node'] = rounds((k) => nudge('p7', k));
    out['data of a plain node'] = rounds((k) => scene.update('p7' as never, { data: { k } } as never));
  }
  out['add a plain node'] = rounds((k) => scene.add({ id: `n${k}`, kind: 'mark', layer: 'main', pose: { x: 0, y: -500, width: 10, height: 10 }, data: {} } as never));
  const frames: number[] = [];
  routing.follower.begin?.();
  const at = pose('s9');
  for (let k = 0; k < ROUNDS; k++) {
    const frame = new Map([['s9', { ...at, x: at.x + k * 3 }]]);
    const start = performance.now();
    routing.follower.preview(frame, new Map());
    if (k >= 10) frames.push(performance.now() - start);
  }
  out['drag frame'] = median(frames);
  routing.dispose();
  return out;
}

it('reads a large scene for routing', () => {
  const floor = measure(0);
  const large = measure(PLAIN);
  for (const [name, ms] of Object.entries(large)) {
    const alone = floor[name];
    process.stdout.write(`avoid-scene  ${name.padEnd(22)} ${PLAIN} others ${ms.toFixed(3).padStart(8)} ms   alone ${alone === undefined ? '      -' : alone.toFixed(3).padStart(8)} ms\n`);
  }
}, 600_000);

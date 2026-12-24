/**
 * What `outline: { follow: 'shape' }` costs the selection overlay per frame, by how many stroked
 * paths are selected. Run as one vitest test:
 * `npx vitest run --config tests/perf/vitest.scene-bench.config.ts --reporter=default packages/editing/src/chrome/shapeOutline.bench.ts`.
 * Prints one JSON line per round; set `SHAPE_OUTLINE_BENCH_OUT` to also append them to that file, and
 * `SHAPE_OUTLINE_BENCH_LABEL` to name the runs, `SHAPE_OUTLINE_BENCH_COUNTS` (`1,10,50`), `_ROUNDS` (3) and `_FRAMES` (10) to change the run.
 *
 * - `cold`: a fresh layer's first draw, every edge built.
 * - `warm`: a redraw with nothing changed.
 * - `zoom`: a redraw at a new view scale.
 * - `drag`: a redraw with every selected path previewed one step further along a move.
 * - `resize`: a redraw with every selected path previewed one step wider.
 * - `commit`: a redraw after the move lands in the scene.
 *
 * `open` and `closed` paths are their nodes' poses, their outline grown on the GPU. `boxed` ones are closed, drawn in a
 * box pose, with a dashed outline, which traces every edge.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { expect, it } from 'vitest';
import { boundsOfPath, pathFromD, transformPath, type Path } from '@weasel-js/geom';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import { createSelectionOverlayLayer } from './overlay';

const COUNTS = (process.env.SHAPE_OUTLINE_BENCH_COUNTS ?? '1,10,50').split(',').map(Number);
const SEGMENTS = 200;
const ROUNDS = Number(process.env.SHAPE_OUTLINE_BENCH_ROUNDS ?? 3);
const FRAMES = Number(process.env.SHAPE_OUTLINE_BENCH_FRAMES ?? 10);
const DIMS = { width: 1600, height: 1200, dpr: 1 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const RED = { kind: 'solid', color: '#f00' } as const;

/** A wavy curve of `SEGMENTS` cubics, closed or open. */
function wave(ox: number, oy: number, closed: boolean): Path {
  let d = `M ${ox} ${oy}`;
  for (let i = 0; i < SEGMENTS; i++) {
    const x = ox + (i + 1) * 3;
    const y = oy + (i % 2 ? 12 : -12);
    d += ` C ${x - 2} ${y} ${x - 1} ${y} ${x} ${oy + (i % 3) * 4}`;
  }
  if (closed) d += ` L ${ox + SEGMENTS * 3} ${oy + 60} L ${ox} ${oy + 60} Z`;
  return pathFromD(d);
}

type Case = 'open' | 'closed' | 'boxed';
const CASES: readonly Case[] = ['open', 'closed', 'boxed'];

function sceneOf(n: number, kind: Case) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = `p${i}`;
    ids.push(id);
    const path = wave((i % 5) * 700, Math.floor(i / 5) * 100, kind !== 'open');
    const { x, y, width, height } = boundsOfPath(path);
    scene.add({
      id: asNodeId(id), kind: 'mark', layer: 'main',
      data: { stroke: { paint: RED, width: 6, join: 'round', cap: 'round' }, ...(kind === 'boxed' ? { path } : {}) },
      pose: kind === 'boxed' ? { x, y, width, height } : path,
    } as never);
  }
  return { scene, ids };
}

/** `pose` moved `dx` right and grown `dw` wider. */
function carried(pose: RectPose | Path, dx: number, dw: number): RectPose | Path {
  if (!('kind' in pose)) return { ...pose, x: pose.x + dx, width: pose.width + dw };
  const { x, width } = boundsOfPath(pose);
  const sx = (width + dw) / width;
  return transformPath(pose, [sx, 0, 0, 1, x + dx - sx * x, 0]);
}

const time = (f: () => void): number => {
  const t = performance.now();
  f();
  return performance.now() - t;
};

it('times the shape-following selection outline by selection size', () => {
  const out = process.env.SHAPE_OUTLINE_BENCH_OUT;
  const machine = { host: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg() };
  const total = COUNTS.length * CASES.length * ROUNDS;
  let k = 0;
  for (const kind of CASES) {
    for (const n of COUNTS) {
      for (let r = 0; r < ROUNDS; r++) {
        const { scene, ids } = sceneOf(n, kind);
        const pose = (id: string) => scene.get(asNodeId(id))!.pose as unknown as RectPose | Path;
        let dx = 0;
        let dw = 0;
        let moving = false;
        const memo = new Map<string, RectPose | Path>();
        const previewed = (id: string) => {
          if (!moving) return null;
          const key = `${id}@${dx},${dw}`;
          let p = memo.get(key);
          if (!p) { p = carried(pose(id), dx, dw); memo.set(key, p); }
          return p;
        };
        const shown = (id: string) => previewed(id) ?? pose(id);
        const envelope = {
          getEffectivePose: shown,
          getPreviewSources: () => [{ previewPose: (id: string) => previewed(id) }],
        };
        const layer = createSelectionOverlayLayer<RectPose | Path>({
          getSelection: () => ids.map(asNodeId),
          // Where the chrome reads each node's box, as a canvas's chrome state does: the pose shown this frame.
          getPose: shown,
          scene: scene as never,
          outline: { paint: RED, width: 2, follow: 'shape', ...(kind === 'boxed' ? { dash: [4, 2] } : {}) },
        });
        const cold = time(() => layer.draw(envelope, VIEW, DIMS));
        let warm = 0;
        for (let f = 0; f < FRAMES; f++) warm += time(() => layer.draw(envelope, VIEW, DIMS));
        let zoom = 0;
        for (let f = 0; f < FRAMES; f++) {
          const s = 1 + (f + 1) * 0.1;
          zoom += time(() => layer.draw(envelope, { x: 0, y: 0, scale: { x: s, y: s } }, DIMS));
        }
        moving = true;
        let drag = 0;
        for (let f = 0; f < FRAMES; f++) {
          dx = f + 1;
          drag += time(() => layer.draw(envelope, VIEW, DIMS));
        }
        let resize = 0;
        for (let f = 0; f < FRAMES; f++) {
          dw = f + 1;
          resize += time(() => layer.draw(envelope, VIEW, DIMS));
        }
        moving = false;
        for (const id of ids) scene.setPose(asNodeId(id), carried(pose(id), dx, 0) as never);
        const commit = time(() => layer.draw(envelope, VIEW, DIMS));
        const cmds = layer.draw(envelope, VIEW, DIMS);
        expect(cmds.length).toBeGreaterThan(0);
        const ms = { cold, warm: warm / FRAMES, zoom: zoom / FRAMES, drag: drag / FRAMES, resize: resize / FRAMES, commit };
        const line = JSON.stringify({
          ...(process.env.SHAPE_OUTLINE_BENCH_LABEL ? { label: process.env.SHAPE_OUTLINE_BENCH_LABEL } : {}),
          date: new Date().toISOString(), machine, kind, selected: n, segments: SEGMENTS, round: r, ms,
        });
        process.stdout.write(`${++k}/${total} ${line}\n`);
        if (out) appendFileSync(out, `${line}\n`);
      }
    }
  }
}, 600_000);

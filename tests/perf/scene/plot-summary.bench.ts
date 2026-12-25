/**
 * A dense plot's summary rung: the cost of naming the children it keeps (`Rung.keeps`) on a repeat frame, on the first
 * frame, and after one mark's data is written, the cost of that write, and the cost after the plot is moved with and
 * without a node elsewhere that derives from a mark, at 1k, 10k and 40k marks. Run on the fleet:
 * `onto do --kind bench --node <node> -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts
 * tests/perf/scene/plot-summary.bench.ts`. Prints one JSON line per case after `plot-summary:`; with `BENCH_OUT` set it
 * also writes them there. Reads `scene.childrenVersion` where the tree has it, as the render walk does, so the same file
 * measures a tree from before it.
 */
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { it } from 'vitest';
import { asNodeId, buildSceneViewCommands, createLodState, createScene, defaultDrawOne, findNodeShape, type RectPose } from '@weasel-js/core';
import { plotSpecs, registerPlotShape, type PlotSceneData } from '@weasel-js/plot';

const measure = (text: string, font: { fontSize: number }) => ({ width: text.length * font.fontSize * 0.6, height: font.fontSize * 1.2 });
const SIZE = { width: 1000, height: 400 };
const COUNTS = [1000, 10000, 40000];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
};

function build(n: number) {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const data = { kind: 'xychart', title: 'Load', x: { kind: 'range', min: 0, max: n }, series: [{ kind: 'bar', name: 'a', values: Array.from({ length: n }, (_, i) => 50 + 40 * Math.sin(i / 200)) }] };
  for (const spec of plotSpecs(data as never, { box: { x: 0, y: 0, ...SIZE }, measure: measure as never })) scene.add(spec as never);
  return scene;
}

type Built = ReturnType<typeof build>;

/** One call of the root's `keeps`, given what the render walk gives it. */
function keepOnce(scene: Built): number {
  const t0 = performance.now();
  const root = scene.get(asNodeId('plot'))!;
  const version = (scene as { childrenVersion?: (id: string) => number }).childrenVersion?.('plot');
  const rung = findNodeShape(root as never)!.ladder!.rungs[0]!;
  rung.keeps!(root as never, scene.childrenOf(asNodeId('plot')), {
    get: ((id: string) => scene.get(asNodeId(id))) as never, selected: [], ...(version === undefined ? {} : { childrenVersion: version }),
  } as never);
  return performance.now() - t0;
}

/** One whole frame of the view at summary zoom. */
function frame(scene: Built, state: ReturnType<typeof createLodState>): number {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const t0 = performance.now();
  buildSceneViewCommands(scene, view, defaultDrawOne as never, undefined, undefined, undefined, undefined, undefined, 1, view, { state });
  return performance.now() - t0;
}

it('plot summary keeps', () => {
  const dispose = registerPlotShape({ measure: measure as never });
  let sha = 'unknown';
  try { sha = execSync('git rev-parse HEAD').toString().trim(); } catch { /* not a checkout */ }
  const rows: object[] = [];
  for (const n of COUNTS) {
    const builds = n >= 40000 ? 5 : n >= 10000 ? 10 : 20;
    const first: number[] = [];
    const repeat: number[] = [];
    const write: number[] = [];
    const afterWrite: number[] = [];
    const moved: number[] = [];
    const movedDerived: number[] = [];
    const firstFrame: number[] = [];
    const repeatFrame: number[] = [];
    for (let b = 0; b < builds; b++) {
      const scene = build(n);
      first.push(keepOnce(scene));
      for (let k = 0; k < 200; k++) repeat.push(keepOnce(scene));
      // The edit path: one mark's data written, and the keeps that follows it.
      const marks = scene.childrenOf(asNodeId('plot')).filter((id) => id.includes('bar:'));
      for (let k = 0; k < 20; k++) {
        const id = marks[(k * 7919) % marks.length]!;
        const node = scene.get(id)!;
        const t0 = performance.now();
        scene.update(id, { data: { ...(node.data as object), benchTick: b * 100 + k } as PlotSceneData });
        write.push(performance.now() - t0);
        afterWrite.push(keepOnce(scene));
      }
      for (const into of [moved, movedDerived]) {
        if (into === movedDerived) scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {}, dependsOn: [marks[0]!] } as never);
        keepOnce(scene);
        for (let k = 1; k <= 20; k++) {
          scene.setPose(asNodeId('plot'), { x: k, y: 0, ...SIZE });
          into.push(keepOnce(scene));
        }
      }
      const fresh = build(n);
      const state = createLodState();
      firstFrame.push(frame(fresh, state));
      for (let k = 0; k < 50; k++) repeatFrame.push(frame(fresh, state));
    }
    const row = {
      sha, n, builds, children: build(n).childrenOf(asNodeId('plot')).length,
      keepsFirstMs: median(first), keepsRepeatMs: median(repeat), writeMs: median(write), keepsAfterWriteMs: median(afterWrite),
      keepsAfterMoveMs: median(moved), keepsAfterMoveDerivedMs: median(movedDerived),
      frameFirstMs: median(firstFrame), frameRepeatMs: median(repeatFrame),
      raw: { first, repeat: repeat.slice(0, 50), write, afterWrite, moved, movedDerived, firstFrame, repeatFrame: repeatFrame.slice(0, 50) },
    };
    rows.push(row);
    const { raw: _raw, ...shown } = row;
    console.log(`plot-summary: ${JSON.stringify(shown)}`);
    console.log(`plot-summary-raw: ${JSON.stringify(row)}`);
  }
  if (process.env.BENCH_OUT) writeFileSync(process.env.BENCH_OUT, JSON.stringify(rows, null, 2));
  dispose();
}, 600_000);

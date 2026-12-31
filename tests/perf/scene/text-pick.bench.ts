/**
 * What picking costs over text, whose pick boxes have to hold the lines that run out of each text box, and over rects,
 * which have none. Each kind is picked in a scene never drawn, whose texts have no layout yet, and in one the renderer
 * has drawn once, against a context that only records. `hits` is what the last of each case answered, summed: more on
 * the side that finds overflowing glyphs.
 *
 *   onto do --kind bench --solo --out pick-ab -- node tests/perf/ab.mjs --base <sha> --packages core,text,text-tools,editing,renderer --out pick-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/text-pick.bench.ts
 *
 * `PICK_ONLY`, a pattern, picks cases.
 */
import { it, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { dirname } from 'node:path';
import { buildSceneViewCommands, createScene, defaultDrawOne, registerNodeShape, type Scene } from '@weasel-js/core';
import { registerFont } from '@weasel-js/font';
import type { NodeId } from '@weasel-js/routing';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { TEXT_PAINTER } from '@weasel-js/text-tools';
import { hitTestLassoPolygon, hitTestRect } from 'canvas/deps/hitTestArea';
import { pickWalk, scenePickSource } from 'canvas/picking/pickWalk';
import { scenePointQuery } from 'canvas/SceneCanvas/scenePointQuery';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { benchFontJson } from '../bench/fixtures';

type Pose = { x: number; y: number; width: number; height: number };
type Doc = Scene<Record<string, unknown>, 'main', Pose>;
interface Kind { data(i: number): object; w: number; h: number; n: number; pitch: [number, number] }

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results/text-pick.json';
const ONLY = new RegExp(process.env.PICK_ONLY ?? '');
const records: { case: string; unit: 'ms'; times: number[]; hits: number }[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

const PROSE = 'The quick brown fox jumps over the lazy dog, then naps. Pack my box with five dozen liquor jugs; how vexingly quick daft zebras jump. ';
const label = { w: 50, h: 20, n: 10_000, pitch: [60, 60] as [number, number] };
const KINDS: Record<string, Kind> = {
  rects: { ...label, data: () => ({ shape: 'rect', fill: { paint: { kind: 'solid', color: '#336699' } } }) },
  'labels that fit': { ...label, data: (i) => ({ text: `Label ${i}`, style: { fontFamily: 'inter', fontSize: 8 } }) },
  'labels that overflow': { ...label, data: (i) => ({ text: `Label ${i} on lines that run on`, style: { fontFamily: 'inter', fontSize: 12 } }) },
  // Paragraphs packed edge to edge, so a bound looser than the text reaches over its neighbors.
  'dense paragraphs that fit': { w: 200, h: 100, n: 4000, pitch: [204, 104], data: (i) => ({ text: `${i} ${PROSE}`, style: { fontFamily: 'inter', fontSize: 10, wrap: true } }) },
};

const side = (k: Kind) => Math.ceil(Math.sqrt(k.n));

function docOf(k: Kind, drawn: boolean): Doc {
  const cols = side(k);
  const specs = Array.from({ length: k.n }, (_, i) => ({
    // As a document read from a file holds it: its strings whole, not joined up from the parts this made them of.
    id: `n${i}` as NodeId, kind: 'mark', layer: 'main', data: JSON.parse(JSON.stringify(k.data(i))) as object,
    pose: { x: (i % cols) * k.pitch[0], y: Math.floor(i / cols) * k.pitch[1], width: k.w, height: k.h },
  }));
  const scene = createScene({ systemLayers: [{ id: 'main' }], initial: specs as never }) as unknown as Doc;
  if (drawn) {
    const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 1000, height: 1000, dpr: 1 });
    r.render(buildSceneViewCommands(scene, { x: 0, y: 0, scale: { x: 1, y: 1 } }, defaultDrawOne, undefined, undefined, undefined, undefined, undefined, 1));
    r.dispose();
  }
  return scene;
}

/** A point a few units into the box of the `i`th node asked about. */
function at(k: Kind, i: number): [number, number] {
  const n = (i * 7919) % k.n, cols = side(k);
  return [(n % cols) * k.pitch[0] + 5, Math.floor(n / cols) * k.pitch[1] + 6];
}

function click(scene: Doc, k: Kind, i: number, indexed = true): number {
  const q = scenePointQuery<Pose>(AUTO_POSE_DESCRIPTOR, true, 4)(...at(k, i), { x: 1, y: 1 });
  return pickWalk(scenePickSource(scene, indexed ? { index: { descriptor: AUTO_POSE_DESCRIPTOR } } : {}), q).length;
}

/** With `cold`, each sample has a scene of its own, and starts from a heap just collected: the scene's making, and a
 *  frame's drawing, would otherwise be collected inside some of them. */
function timed(name: string, rounds: number, setup: (i: number) => (() => number), cold = false): void {
  if (!ONLY.test(name)) return;
  const times: number[] = [];
  let hits = 0;
  for (let i = 0; i < rounds; i++) {
    const run = setup(i);
    if (cold) (globalThis as { gc?: () => void }).gc?.();
    const t0 = performance.now();
    hits += run();
    times.push(performance.now() - t0);
  }
  records.push({ case: name, unit: 'ms', times, hits });
  console.log(`${name.padEnd(70)} median ${median(times).toFixed(4).padStart(9)} ms  hits ${hits}`);
}

it('picks over text', async () => {
  const atlas = benchFontJson();
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(url.endsWith('.json')
    ? { ok: true, json: () => Promise.resolve(atlas) }
    : { ok: true, blob: () => Promise.resolve(new Blob([new Uint8Array(4)], { type: 'image/png' })) }));
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 512, height: 256, close: () => {} }));
  await registerFont('inter', {}, '/fonts/inter.json', '/fonts/inter.png');
  registerNodeShape(TEXT_PAINTER);
  for (const [name, k] of Object.entries(KINDS)) {
    for (const drawn of [false, true]) {
      const of = `${name}, ${drawn ? 'drawn once' : 'never drawn'}`;
      // Warms the code before the first case that is timed cold.
      click(docOf(k, false), k, 1, false);
      timed(`${of}: the first pick`, 16, (i) => { const s = docOf(k, drawn); return () => click(s, k, i); }, true);
      timed(`${of}: the pick that builds the index`, 16, (i) => {
        const s = docOf(k, drawn);
        click(s, k, i);
        return () => click(s, k, i + 1);
      }, true);
      const s = docOf(k, drawn);
      click(s, k, 0);
      click(s, k, 0);
      // Each lands somewhere new, so what it reaches for the first time is paid for here.
      timed(`${of}: a pick somewhere new`, 1000, (i) => () => click(s, k, i + 1));
      timed(`${of}: a pick somewhere picked before`, 1000, (i) => () => click(s, k, i + 1));
      timed(`${of}: the pick after moving a node`, 200, (i) => {
        const id = `n${(i * 31) % k.n}` as NodeId;
        s.setPose(id, { ...s.get(id)!.pose, x: s.get(id)!.pose.x + 1 });
        return () => click(s, k, i + 1);
      });
      timed(`${of}: a pick with no index`, 40, (i) => () => click(s, k, i + 1, false));
      const region = (i: number) => { const [x, y] = at(k, i); return { x, y, width: 3 * k.pitch[0], height: 3 * k.pitch[1] }; };
      timed(`${of}: a marquee over nine`, 400, (i) => () => hitTestRect(s as never, region(i + 1)).length);
      timed(`${of}: a lasso over nine`, 400, (i) => () => {
        const { x, y, width: w, height: h } = region(i + 1);
        return hitTestLassoPolygon(s as never, [{ x, y }, { x: x + w, y: y + h / 3 }, { x: x + w * 0.8, y: y + h }, { x: x + w / 5, y: y + h * 0.9 }], 'intersect').length;
      });
    }
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ machine: { host: hostname(), cpu: cpus()[0]?.model, node: process.version, loadavg: loadavg() }, records }));
}, 900_000);

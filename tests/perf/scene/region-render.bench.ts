/**
 * What a region render costs on the CPU: planning one page and all ten of a 50,500-node document, the PDF of those
 * pages, documents wholly on the page, where culling can only add cost, and canvas frames of text, whose commands the
 * cull bounds by their glyphs. With each case goes how many commands it drew with.
 *
 * Run on the fleet, both sides of a change in one job (`tests/perf/ab.mjs`):
 *   onto do --kind bench --solo --out region-ab -- node tests/perf/ab.mjs --base <sha> --packages core,renderer --out region-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/region-render.bench.ts
 *
 * It writes its raw times as JSON to `$WEASEL_PERF_OUT`, and reads only what the merge-base before region culling had.
 */
import { it, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { dirname } from 'node:path';
import { buildSceneViewCommands, createScene, planPixelRender, type Scene } from '@weasel-js/core';
import { registerFont } from '@weasel-js/font';
import type { NodeId } from '@weasel-js/routing';
import { exportRegionsPdf } from '@weasel-js/pdf/export';
import { viewToMat3 } from '@weasel-js/geom';
import { cullDrawCommands, WeaselRenderer, type DrawCommand } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { benchFontJson, plainRun } from '../bench/fixtures';

type Pose = { x: number; y: number; width: number; height: number };
type Doc = Scene<Record<string, unknown>, 'main', Pose>;

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results/region-render.json';
const FILL = { paint: { kind: 'solid', color: '#336699' } };
/** Chapter 36's page: 50 groups of 100 boxes on each. */
const PAGE = { width: 4816, height: 1816 };
const GAP = 100;

const records: { case: string; unit: 'ms'; times: number[]; commands: number }[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

const leaves = (cmds: readonly DrawCommand[]): number =>
  cmds.reduce((n, c) => n + (c.kind === 'group' ? leaves(c.children) : 1), 0);

async function timed(name: string, count: number, setup: () => (() => unknown), warmup = 0): Promise<void> {
  const times: number[] = [];
  let answer: unknown;
  for (let i = 0; i < count + warmup; i++) {
    const run = setup();
    const t0 = performance.now();
    answer = await run();
    if (i >= warmup) times.push(performance.now() - t0);
  }
  const commands = Array.isArray(answer) ? leaves(answer as DrawCommand[]) : Number(answer);
  records.push({ case: name, unit: 'ms', times, commands });
  console.log(`${name.padEnd(52)} median ${median(times).toFixed(3).padStart(10)} ms  n=${times.length}  ${commands}`);
}

function pagesDoc(pages: number): Doc {
  const specs: object[] = [];
  let n = 0;
  for (let p = 0; p < pages; p++) for (let g = 0; g < 50; g++) {
    const parent = `g${n++}` as NodeId;
    const x = p * (PAGE.width + GAP) + (g % 10) * 480, y = Math.floor(g / 10) * 360;
    specs.push({ id: parent, kind: 'group', layer: 'main', pose: { x, y, width: 470, height: 350 }, data: {} });
    for (let i = 0; i < 100; i++) {
      specs.push({
        id: `n${n++}` as NodeId, kind: 'mark', layer: 'main', parent,
        pose: { x: (i % 10) * 46, y: Math.floor(i / 10) * 34, width: 40, height: 28 }, data: { shape: 'rect', fill: FILL },
      });
    }
  }
  return createScene({ systemLayers: [{ id: 'main' }], initial: specs as never }) as unknown as Doc;
}

function flatDoc(n: number): Doc {
  const side = Math.ceil(Math.sqrt(n));
  const specs = Array.from({ length: n }, (_, i) => ({
    id: `m${i}` as NodeId, kind: 'mark', layer: 'main',
    pose: { x: (i % side) * 10, y: Math.floor(i / side) * 10, width: 6, height: 6 }, data: { shape: 'rect', fill: FILL },
  }));
  return createScene({ systemLayers: [{ id: 'main' }], initial: specs as never }) as unknown as Doc;
}

const region = (p: number) => ({ x: p * (PAGE.width + GAP), y: 0, ...PAGE });
const plan = (scene: Doc, p: number) => planPixelRender({ scene, sourceRect: region(p), scale: { x: 0.75, y: 0.75 } }).commands;

async function documents(): Promise<void> {
  await timed('50,500 nodes: one page, a document just opened', 12, () => { const s = pagesDoc(10); return () => plan(s, 4); }, 2);
  const kept = pagesDoc(10);
  await timed('50,500 nodes: one page, again', 40, () => () => plan(kept, 4), 5);
  await timed('50,500 nodes: ten pages, a document just opened', 8, () => {
    const s = pagesDoc(10);
    return () => Array.from({ length: 10 }, (_, p) => plan(s, p)).flat();
  }, 1);
  await timed('50,500 nodes: the ten-page PDF, commands as bytes', 3, () => {
    const s = pagesDoc(10);
    return async () => (await exportRegionsPdf(s as never, Array.from({ length: 10 }, (_, p) => region(p)), { compress: false })).size;
  });
  await timed('1000 nodes, all on the page: the PDF, as bytes', 30, () => {
    const s = flatDoc(1000);
    return async () => (await exportRegionsPdf(s as never, [{ x: 0, y: 0, width: 320, height: 320 }], { compress: false })).size;
  }, 5);
  for (const n of [100, 400, 1000, 10_000]) {
    const s = flatDoc(n);
    const side = Math.ceil(Math.sqrt(n)) * 10;
    const all = { scene: s, sourceRect: { x: 0, y: 0, width: side, height: side }, scale: { x: 1, y: 1 } };
    await timed(`${n} nodes, all on the page`, n > 1000 ? 60 : 300, () => () => planPixelRender(all).commands, 50);
  }
}

/** Culled canvas frames of `n` rects with `share` of them labels, all in view: built, then built and drawn against a
 *  context that only records. */
async function canvas(n: number, share: number): Promise<void> {
  const s = flatDoc(n);
  const side = Math.ceil(Math.sqrt(n)) * 10;
  const held = new Map<string, DrawCommand[]>();
  const drawOne = (node: { id: string }, pose: Pose): DrawCommand[] => {
    let cmds = held.get(node.id);
    if (!cmds) {
      const text = Number(node.id.slice(1)) % 100 < share * 100;
      held.set(node.id, cmds = [(text
        ? { kind: 'text', x: pose.x, y: pose.y, runs: [plainRun('Label text', 2)], style: {}, align: 'left' }
        : { kind: 'path', path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height }, fill: FILL }) as unknown as DrawCommand]);
    }
    return cmds;
  };
  const build = () => buildSceneViewCommands(s, { x: 0, y: 0, scale: { x: 1, y: 1 } }, drawOne as never, undefined, undefined, undefined, undefined, { width: side, height: side, dpr: 1 }, 1);
  const kind = share === 0 ? 'no text' : share === 1 ? 'all text' : `${share * 100}% text`;
  await timed(`canvas frame, ${n} nodes in view, ${kind}: built`, 300, () => build, 50);
  const renderer = new WeaselRenderer({ gl: createGLRecorder().gl, width: side, height: side, dpr: 1 });
  await timed(`canvas frame, ${n} nodes in view, ${kind}: built and drawn`, 80, () => () => { const cmds = build(); renderer.render(cmds); return cmds; }, 15);
  const flat = [...held.values()].flat();
  const view = viewToMat3({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  await timed(`cullDrawCommands alone, ${n} commands in view, ${kind}`, 300, () => () => cullDrawCommands(flat, view, { x: 0, y: 0, width: side, height: side }, 1), 50);
}

/** Canvas frames of `n` labels, each painted once and kept as `kit:text` keeps its commands, `on` of them in view. */
async function labels(n: number, on: number): Promise<void> {
  const s = flatDoc(n);
  const side = Math.ceil(Math.sqrt(n)) * 10;
  const part = Math.sqrt(on / n) * side;
  const held = new Map<string, DrawCommand[]>();
  const drawOne = (node: { id: string }, pose: Pose): DrawCommand[] => {
    let cmds = held.get(node.id);
    if (!cmds) held.set(node.id, cmds = [{ kind: 'text', x: pose.x, y: pose.y, runs: [plainRun('Label text', 2)], style: {}, align: 'left' } as unknown as DrawCommand]);
    return cmds;
  };
  const cull = { width: part, height: part, dpr: 1 };
  await timed(`a canvas frame, ${on} of ${n} labels in view`, 200, () => () => buildSceneViewCommands(
    s, { x: 0, y: 0, scale: { x: 1, y: 1 } }, drawOne as never, undefined, undefined, undefined, undefined, cull, 1,
  ), 30);
  // The same frame drawn, against a context that only records: what the renderer spends on the CPU, no GPU.
  const renderer = new WeaselRenderer({ gl: createGLRecorder().gl, width: 1000, height: 1000, dpr: 1 });
  await timed(`the same frame, drawn (${on} of ${n})`, 60, () => () => {
    const cmds = buildSceneViewCommands(s, { x: 0, y: 0, scale: { x: 1, y: 1 } }, drawOne as never, undefined, undefined, undefined, undefined, cull, 1);
    renderer.render(cmds);
    return cmds;
  }, 10);
}

it('region renders', async () => {
  const atlas = benchFontJson();
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(url.endsWith('.json')
    ? { ok: true, json: () => Promise.resolve(atlas) }
    : { ok: true, blob: () => Promise.resolve(new Blob([new Uint8Array(4)], { type: 'image/png' })) }));
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 512, height: 256, close: () => {} }));
  await registerFont('inter', {}, '/fonts/inter.json', '/fonts/inter.png');
  await documents();
  for (const share of [0, 0.2, 1]) await canvas(1000, share);
  await labels(1000, 1000);
  await labels(10_000, 100);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ machine: { host: hostname(), cpu: cpus()[0]?.model, node: process.version, loadavg: loadavg() }, records }));
}, 1_800_000);

#!/usr/bin/env node
// Dragging children out of, into and within a laid-out container: milliseconds per move and per release, and kilobytes
// allocated per move, driven through the handle `moveAction.invoker.start` returns. Every variant gets its own process
// each round and the order rotates, so a shared machine's load falls on all of them alike. Name one ref twice to read
// the run's own noise. One JSON line per process goes to --out; keep the rows in scripts/bench-move-drop.runs.jsonl.
//
//   node scripts/bench-move-drop.mjs --variants before=<ref>,again=<ref>,after=tree --out scripts/bench-move-drop.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { cli } from './lib/help.mjs';
import { packagePathsAt } from './lib/package-dirs.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time the move action over laid-out containers, for this tree and at any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'tree=tree', description: 'what to time: a label and a git ref, or `tree` for the working tree' },
    rounds: { type: 'string', placeholder: '<n>', default: '8', description: 'processes per variant' },
    only: { type: 'string', placeholder: '<regex>', default: '', description: 'time only the figures whose name matches, such as `^1000 envelope: out`' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/move-drop.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this module and print its row (internal)' },
  },
});

const root = join(import.meta.dirname, '..');
const PITCH = 10;
const WIDTH = 100;
const FAR = 100_000;
/** How long one figure's moves run, warm-up left out, and the least and most moves it takes. */
const BUDGET_MS = 60;
const LEAST = 6;
const MOST = 400;
const RELEASES = 5;

// `kids` children in the source and the destination, each a mark, an envelope of 10 marks (its members are stored beside
// it, so what moves it rewrites each) or a frame of 10 (its members ride it), inside `nest` growing tile grids.
const SCENES = [
  ...[10, 100, 1000].flatMap((kids) => ['mark', 'envelope'].map((kind) => ({ kids, kind, nest: 0 }))),
  { kids: 100, kind: 'frame', nest: 0 },
  ...[1, 4].flatMap((nest) => ['mark', 'envelope'].map((kind) => ({ kids: 100, kind, nest }))),
].map((s) => ({ ...s, name: `${s.kids} ${s.kind}${s.nest ? ` in ${s.nest}` : ''}` }));

const quantile = (xs, q) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))];
const box = (x, y, width, height) => ({ x, y, width, height });
const MODS = { alt: false, ctrl: false, meta: false, shift: false };

/** A column of children `PITCH` apart that opens up at the pointer and closes up behind what leaves, giving back its room. */
function column({ ops }) {
  const slot = (c, i, pose) => ({ ...pose, x: c.bounds.x, y: c.bounds.y + i * PITCH });
  const sorted = (children) => [...children].sort((a, b) => a.pose.y - b.pose.y);
  const packed = (c, children) => new Map(sorted(children).map((k, i) => [k.id, slot(c, i, k.pose)]));
  const opened = (c, children, at) => new Map(sorted(children).map((k, i) => [k.id, slot(c, i < at ? i : i + 1, k.pose)]));
  return {
    snap: { pickTarget: (targets) => targets[0] ?? null },
    childPoses: packed,
    getDropTargets(c, children, { members: [d] }) {
      const at = Math.max(0, Math.min(children.length, Math.floor((d.probe.y - c.bounds.y) / PITCH)));
      return [{ pose: slot(c, at, d.pose), origin: { x: c.bounds.x, y: c.bounds.y + at * PITCH }, meta: at }];
    },
    reflowPoses: (c, children, _drop, target) => opened(c, children, target.meta),
    commitDrop(c, children, { members: [d] }, target) {
      const to = opened(c, children, target.meta);
      return [
        ...children.filter((k) => to.get(k.id).y !== k.pose.y).map((k) => ops.setPose({ id: k.id, from: k.pose, to: to.get(k.id), label: 'Drop' })),
        ops.setPose({ id: d.id, from: d.originPose, to: target.pose, label: 'Drop' }),
      ];
    },
    arrive: () => undefined,
    depart: (c, children) => ({ poses: packed(c, children), bounds: { ...c.bounds, height: children.length * PITCH } }),
    releaseDrop: () => null,
  };
}

function laidOutScene(kit, { kids, kind, nest }) {
  const { createScene, unionOfChildren, tileGrid } = kit;
  const scene = createScene({ systemLayers: [{ id: 'main' }] });
  const add = (node) => scene.add({ layer: 'main', data: {}, ...node });
  const height = kids * PITCH;
  let holder = null;
  for (let i = 0; i < nest; i++) {
    const outer = add({ kind: 'group', parent: holder, pose: box(0, 0, WIDTH, height * 2 ** (nest - i)) });
    if (holder !== null) add({ kind: 'mark', parent: holder, pose: box(0, height * 2 ** (nest - i), WIDTH, height * 2 ** (nest - i)) });
    holder = outer;
  }
  const outers = [];
  for (let at = holder; at !== null; at = scene.get(at).parent) outers.push(at);
  const fill = (parent) => Array.from({ length: kids }, (_, i) => {
    const pose = box(0, i * PITCH, WIDTH, PITCH);
    if (kind === 'mark') return add({ kind: 'mark', parent, pose });
    const derived = kind === 'envelope';
    const child = add({ kind: 'group', parent, pose, ...(derived ? { dependsOn: 'children', derivePose: unionOfChildren } : {}) });
    for (let j = 0; j < 10; j++) add({ kind: 'mark', parent: child, pose: box(j * PITCH, derived ? i * PITCH : 0, PITCH, PITCH) });
    return child;
  });
  const src = add({ kind: 'group', parent: holder, pose: box(0, 0, WIDTH, height) });
  if (holder !== null) add({ kind: 'mark', parent: holder, pose: box(0, height, WIDTH, height) });
  const dst = add({ kind: 'group', parent: null, pose: box(300, 0, WIDTH, height) });
  const children = fill(src);
  fill(dst);
  const layout = column(kit);
  scene.setLayout(src, layout);
  scene.setLayout(dst, layout);
  for (const id of outers) scene.setLayout(id, tileGrid({ cols: 1, rows: 1, overflow: 'grow' }));
  return { scene, src, dst, dragged: children[kids >> 1] };
}

/** A drag of `ids` from `from`, whose moves go to a point. */
function dragOf({ moveAction }, scene, ids, from, { deps = {}, behaviors } = {}) {
  const base = { world: from, screen: { x: 0, y: 0 }, modifiers: MODS, deps: { operands: { get: () => ids, set: () => {} }, scene, ...deps } };
  const at = (to) => ({ ...base, world: to, drag: { start: from, current: to, delta: { x: to.x - from.x, y: to.y - from.y } } });
  const handle = moveAction.invoker.start(base, behaviors && { behaviors, params: {} });
  if (!handle?.onMove) throw new Error('the drag did not start');
  return { move: (to) => handle.onMove(at(to)), end: (to, how = 'commit') => handle.onEnd(at(to), how) };
}

/** Milliseconds and kilobytes per move, alternating between two points, and milliseconds per release. */
function timed(begin, [a, b], landed, undo) {
  const drag = begin();
  const one = (i) => {
    const from = performance.now();
    drag.move(i & 1 ? b : a);
    return performance.now() - from;
  };
  let warm = 0;
  for (let i = 0; i < 4 || (warm < BUDGET_MS / 2 && i < MOST); i++) warm += one(i);
  const taken = [];
  let spent = 0;
  while (taken.length < LEAST || (spent < BUDGET_MS && taken.length < MOST)) {
    const ms = one(taken.length);
    taken.push(ms);
    spent += ms;
  }
  globalThis.gc();
  const held = process.memoryUsage().heapUsed;
  for (let i = 0; i < 4; i++) one(i);
  const kb = (process.memoryUsage().heapUsed - held) / 4 / 1024;
  drag.end(a, 'cancel');
  const ends = [];
  for (let i = 0; i < RELEASES + 1; i++) {
    const again = begin();
    again.move(b);
    again.move(a);
    const from = performance.now();
    again.end(a);
    if (i > 0) ends.push(performance.now() - from);
    landed();
    undo();
  }
  return { move: quantile(taken, 0.5), release: quantile(ends, 0.5), kb };
}

async function measure(module) {
  const kit = await import(pathToFileURL(module).href);
  const only = new RegExp(values.only);
  const row = {};
  const note = (name, { move, release, kb }) => {
    row[`${name} move`] = Number(move.toFixed(4));
    row[`${name} release`] = Number(release.toFixed(4));
    row[`${name} KB`] = Number(kb.toFixed(1));
  };
  for (const spec of SCENES) {
    if (!['into', 'out', 'reorder', 'remove'].some((drag) => only.test(`${spec.name}: ${drag}`))) continue;
    const { scene, src, dst, dragged } = laidOutScene(kit, spec);
    const world = (id) => kit.scenePoseFrame(scene).world(id);
    const [start, home, dest] = [dragged, src, dst].map(world);
    const from = { x: start.x + WIDTH / 2, y: start.y + PITCH / 2 };
    const layout = { getLayout: (id) => scene.layoutOf(id) };
    const begin = () => dragOf(kit, scene, [dragged], from, { deps: { layout } });
    const over = (b, f) => ({ x: b.x + WIDTH / 2, y: b.y + b.height * f });
    const parentIs = (parent) => () => {
      if (scene.get(dragged).parent !== parent) throw new Error(`${spec.name}: the drop landed in ${scene.get(dragged).parent}`);
    };
    const undo = () => {
      scene.undo();
      const back = world(dragged);
      if (scene.get(dragged).parent !== src || back.y !== start.y) throw new Error(`${spec.name}: undo left the child at ${back.y}`);
    };
    const drag = (name, points, lands) => {
      if (only.test(`${spec.name}: ${name}`)) note(`${spec.name}: ${name}`, timed(begin, points, parentIs(lands), undo));
    };
    // Over the destination the first pair of points takes different slots, and the second stays in one.
    drag('into', [over(dest, 0.31), over(dest, 0.72)], dst);
    drag('into one slot', [over(dest, 0.5), { ...over(dest, 0.5), x: dest.x + 20 }], dst);
    drag('out', [{ x: FAR, y: FAR }, { x: FAR, y: FAR + 40 }], null);
    drag('reorder', [over(home, 0.21), over(home, 0.82)], src);
    if (!only.test(`${spec.name}: remove`)) continue;
    // An edit that is no drag, which the lane's layout pass also runs under.
    const edits = [];
    for (let i = 0; i < RELEASES + 1; i++) {
      const t = performance.now();
      scene.remove(dragged);
      if (i > 0) edits.push(performance.now() - t);
      undo();
    }
    row[`${spec.name}: remove`] = Number(quantile(edits, 0.5).toFixed(4));
  }
  for (const members of [10, 1000]) {
    const name = `turned envelope of ${members}`;
    if (!only.test(name)) continue;
    const scene = kit.createScene({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 1, 1), dependsOn: 'children', derivePose: kit.unionOfChildren });
    const ids = Array.from({ length: members }, (_, i) =>
      scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: box((i % 10) * PITCH, Math.floor(i / 10) * PITCH, PITCH, PITCH) }));
    const pose = kit.scenePoseFrame(scene).world(group);
    const turning = { onMove: (_ctx, t) => ({ poses: new Map([[group, { ...pose, x: pose.x + t.dx, y: pose.y + t.dy, rotation: t.dx > 250 ? 0.5 : 0.25 }]]) }) };
    const stored = scene.get(ids[0]).pose;
    note(name, timed(
      () => dragOf(kit, scene, [group], { x: 5, y: 5 }, { behaviors: [turning] }), [{ x: 205, y: 5 }, { x: 305, y: 5 }],
      () => { if (scene.get(ids[0]).pose.x === stored.x) throw new Error(`${name}: the drop moved nothing`); },
      () => scene.undo(),
    ));
  }
  return row;
}

/** The move action and the scene it runs over, as `ref` has them, bundled at `path`. */
async function bundle(ref, path) {
  let from = root;
  if (ref !== 'tree') {
    from = `${path}.src`;
    rmSync(from, { recursive: true, force: true });
    mkdirSync(from, { recursive: true });
    const tar = execFileSync('git', ['archive', ref, 'tsconfig.base.json', ...[...packagePathsAt(ref).values()].flatMap((path) => [`${path}/src`, `${path}/package.json`])], { cwd: root, maxBuffer: 2 ** 30 });
    execFileSync('tar', ['-x', '-C', from], { input: tar });
  }
  await build({
    stdin: {
      contents: `
        export { moveAction } from './packages/editing/src/actions/move/action';
        export { tileGrid } from './packages/guides/src/layout/strategies/tileGrid';
        export { createScene, scenePoseFrame, unionOfChildren } from '@weasel-js/core/engine';
        export * as ops from '@weasel-js/core/ops';`,
      resolveDir: from, loader: 'ts',
    },
    outfile: path, bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'error',
    tsconfig: join(from, 'tsconfig.base.json'), nodePaths: [join(root, 'node_modules')],
    loader: { '.css': 'empty', '.svg': 'text', '.wgsl': 'text', '.glsl': 'text', '.woff2': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
}

if (values.child) {
  console.log(JSON.stringify(await measure(values.child)));
} else {
  const out = join(root, values.out);
  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(join(root, '.bench'), { recursive: true });
  const variants = await Promise.all(values.variants.split(',').map(async (v, i) => {
    const [label, ref] = v.split('=');
    const path = join(root, '.bench', `move-drop-${i}.mjs`);
    await bundle(ref, path);
    return { label, ref, path, rows: [] };
  }));
  const rounds = Number(values.rounds);
  const run = new Date().toISOString();
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < variants.length; i++) {
      const v = variants[(i + round) % variants.length];
      const row = JSON.parse(execFileSync(
        process.execPath, ['--expose-gc', '--max-semi-space-size=256', import.meta.filename, '--child', v.path, '--only', values.only],
        { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 26 },
      ));
      v.rows.push(row);
      appendFileSync(out, `${JSON.stringify({ run, node: hostname().split('.')[0], runtime: process.version, round, label: v.label, ref: v.ref, ...row })}\n`);
    }
    console.log(`onto: progress ${round + 1}/${rounds} rounds`);
  }
  for (const key of Object.keys(variants[0].rows[0])) {
    const cell = (v) => {
      const xs = v.rows.map((r) => r[key]);
      return `${v.label} ${quantile(xs, 0.5)} (${quantile(xs, 0.25)}–${quantile(xs, 0.75)})`;
    };
    console.log(`${key.padEnd(36)}${variants.map((v) => cell(v).padEnd(36)).join('')}`);
  }
}

/**
 * One process's timing of scene recording's value comparison: `sameValue` alone on a pose and on nested data, and
 * whole recorded edits that ask it, a `scene.batch` of `setPose` or `update({ data })` over 300 nodes. Written
 * against only what every measured commit has; run from the repo root under that commit's
 * tests/perf/bench/node-hooks.mjs. Prints one JSON record. Batch medians, not a mean: GC pauses land in a few batches.
 */
import { createScene } from 'core/scene/scene';
import { asNodeId } from 'core/scene/types';
import { sameValue } from 'core/scene/sameValue';

const BATCHES = Number(process.env.BATCHES ?? 40);
const CALLS = 100_000;
const NODES = 300;

/** Median of `BATCHES` timed runs of `body`, after `warm` untimed ones, in ms. */
function median(body, warm) {
  for (let i = 0; i < warm; i++) body(i);
  const per = [];
  for (let b = 0; b < BATCHES; b++) {
    const t0 = process.hrtime.bigint();
    body(b);
    per.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  per.sort((a, b) => a - b);
  return per[per.length >> 1];
}

const pose = (x) => ({ x, y: 20, width: 30, height: 40 });
const payload = (leaf) => ({
  name: 'shape', fill: { color: '#336699', opacity: 1 }, stroke: { color: '#000', width: 2, dash: [4, 2] },
  points: Array.from({ length: 8 }, (_, i) => ({ x: i * 10, y: i === 7 ? leaf : i * 5 })),
  meta: { tags: ['a', 'b'], locked: false },
});

let sink = 0;
/** ns per `sameValue(a, b)`. */
const micro = (a, b) => (median(() => { for (let i = 0; i < CALLS; i++) if (sameValue(a, b)) sink++; }, 5) * 1e6) / CALLS;

const P = pose(10);
const D = payload(35);
const result = {
  label: process.env.LABEL ?? null,
  microNsPerCall: {
    sameRef: micro(P, P),
    equalPose: micro(P, pose(10)),
    movedPose: micro(P, pose(11)),
    nestedData: micro(D, payload(35)),
  },
  editMsPerBatch: {},
};

function scene() {
  const s = createScene({ systemLayers: [{ id: 'main' }], historyLimit: 2 });
  const ids = [];
  for (let i = 0; i < NODES; i++) {
    ids.push(s.add({ id: asNodeId(`n${i}`), kind: 'mark', layer: 'main', pose: pose(0), data: payload(0) }));
  }
  s.history.clear();
  return { s, ids };
}

/** ms per `scene.batch` writing each of 300 nodes with `write(scene, id, b)`. */
function edit(write) {
  const { s, ids } = scene();
  return median((b) => s.batch('Edit', () => { for (const id of ids) write(s, id, b); }), 20);
}

result.editMsPerBatch = {
  setPoseMoved: edit((s, id, b) => s.setPose(id, pose(b + 1))),
  setPoseEqual: edit((s, id) => s.setPose(id, pose(0))),
  setDataNested: edit((s, id, b) => s.update(id, { data: payload(b + 1) })),
  setDataEqual: edit((s, id) => s.update(id, { data: payload(0) })),
};
result.sink = sink;
console.log(JSON.stringify(result));

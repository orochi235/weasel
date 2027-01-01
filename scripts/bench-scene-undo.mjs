#!/usr/bin/env node
// A scene's edits and their replay: microseconds per bare edit, batch, undo, redo, save and restore, over node edits,
// adds, removals and layer edits, and the heap an edit's entry keeps. Each variant's core and history are taken whole
// from its ref, every other package from this tree. Every variant gets its own process each round and the order rotates, so a shared
// node's load falls on all of them alike. Name one ref twice to read the run's own noise. One JSON line per process
// goes to --out; keep the rows in scripts/bench-scene-undo.runs.jsonl.
//
//   node scripts/bench-scene-undo.mjs --variants before=<ref>,again=<ref>,after=<ref> --out scripts/bench-scene-undo.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundleCore } from './lib/bench-core.mjs';
import { cli } from './lib/help.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time a scene\'s edits, undo, redo, save and restore, with core and history taken from any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'head=HEAD', description: 'what to time: a label and a git ref' },
    rounds: { type: 'string', placeholder: '<n>', default: '15', description: 'processes per variant' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/scene-undo.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this bundle and print its row (internal)' },
  },
});

const root = join(import.meta.dirname, '..');
const quantile = (xs, q) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)];

const NODES = 1000;
const EDITS = 1000;
const REPS = 15;
const WARM = 5;
const pose = (x) => ({ x, y: 0, width: 10, height: 10 });

async function measure(bundle) {
  const { createScene } = await import(pathToFileURL(bundle).href);
  const open = (coalesceWindowMs = 0) => createScene({
    coalesceWindowMs,
    systemLayers: [{ id: 'default' }],
    initial: Array.from({ length: NODES }, (_, i) => ({ id: `n${i}`, kind: 'mark', layer: 'default', pose: pose(0), data: {} })),
  });
  const row = {};
  /** Median µs per edit of `run`, which does `units` of them on what `setup` answers. */
  const time = (name, units, setup, run) => {
    const taken = [];
    for (let rep = -WARM; rep < REPS; rep++) {
      const on = setup();
      const from = performance.now();
      run(on);
      if (rep >= 0) taken.push((performance.now() - from) * 1000 / units);
    }
    row[name] = Number(quantile(taken, 0.5).toFixed(4));
  };
  const undoAll = (s) => { while (s.undo()); };
  const redoAll = (s) => { while (s.redo()); };
  const cases = {
    pose: (s) => { for (let i = 0; i < EDITS; i++) s.setPose(`n${i % NODES}`, pose(i + 1)); },
    'pose, 100 a batch': (s) => {
      for (let b = 0; b < EDITS / 100; b++) s.batch('move', () => { for (let i = 0; i < 100; i++) s.setPose(`n${i}`, pose(b + 1)); });
    },
    add: (s) => { for (let i = 0; i < EDITS; i++) s.add({ id: `m${i}`, kind: 'mark', layer: 'default', pose: pose(i), data: {} }); },
    remove: (s) => { for (let i = NODES - 1; i >= 0; i--) s.remove(`n${i}`); },
    'layer name': (s) => { for (let i = 0; i < EDITS; i++) s.renameLayer('L', `L${i}`); },
  };
  for (const [name, edit] of Object.entries(cases)) {
    const fresh = () => {
      const s = open();
      s.untracked(() => s.addLayer({ id: 'L', name: 'L' }));
      return s;
    };
    const edited = () => { const s = fresh(); edit(s); return s; };
    time(`edit: ${name}`, EDITS, fresh, edit);
    time(`undo: ${name}`, EDITS, edited, undoAll);
    time(`redo: ${name}`, EDITS, () => { const s = edited(); undoAll(s); return s; }, redoAll);
  }
  time('edit: pose, coalescing', EDITS, () => open(60_000), (s) => {
    for (let i = 0; i < EDITS; i++) s.setPose('n0', pose(i + 1));
    if (s.history.undoDepth() !== 1) throw new Error('the drag did not coalesce');
  });
  time('edit: pose, untracked', EDITS, () => open(), (s) => s.untracked(() => cases.pose(s)));
  const held = open();
  cases.pose(held);
  const saved = JSON.parse(JSON.stringify(held.serializeHistory()));
  const doc = held.toJSON();
  time('save: pose', EDITS, () => held, (s) => s.serializeHistory());
  time('restore: pose', EDITS, () => { const s = open(); s.loadState(doc); return s; }, (s) => s.restoreHistory(saved));
  // One untracked add with a history open makes every save look for replaced nodes.
  held.untracked(() => held.add({ id: 'late', kind: 'mark', layer: 'default', pose: pose(0), data: {} }));
  time('save: pose, after an untracked add', EDITS, () => held, (s) => s.serializeHistory());

  const s = open();
  const heap = () => { for (let i = 0; i < 4; i++) globalThis.gc(); return process.memoryUsage().heapUsed; };
  const before = heap();
  for (let i = 0; i < 10; i++) cases.pose(s);
  row['heap bytes per pose edit'] = Math.round((heap() - before) / (10 * EDITS));
  if (!s.canUndo()) throw new Error('the history was dropped');
  return row;
}

const ENTRY = (core) => `export { createScene } from ${JSON.stringify(join(core, 'scene/scene'))};`;

if (values.child) {
  console.log(JSON.stringify(await measure(values.child)));
  process.exit(0);
} else {
  const out = join(root, values.out);
  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(join(root, '.bench'), { recursive: true });
  const variants = await Promise.all(values.variants.split(',').map(async (v, i) => {
    const [label, ref] = v.split('=');
    const path = join(root, '.bench', `scene-undo-${i}.mjs`);
    await bundleCore({ root, ref, name: `scene-undo-${i}`, entry: ENTRY, outfile: path, beside: ['history'] });
    return { label, ref, path, rows: [] };
  }));
  const rounds = Number(values.rounds);
  const run = new Date().toISOString();
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < variants.length; i++) {
      const v = variants[(i + round) % variants.length];
      const row = JSON.parse(execFileSync(process.execPath, ['--expose-gc', import.meta.filename, '--child', v.path], { cwd: root, encoding: 'utf8' }));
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
    console.log(`${key.padEnd(38)}${variants.map((v) => cell(v).padEnd(34)).join('')}`);
  }
}

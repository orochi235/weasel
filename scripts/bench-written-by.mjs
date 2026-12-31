#!/usr/bin/env node
// `writtenBy`, which predicts what a batch of ops leaves the scene and runs per frame of a transform preview: ms per
// prediction and per committed batch, over a flat scene and over containers with and without a declared layout. Each
// variant's core is taken whole from its ref, every other package from this tree. Every variant gets its own process
// each round and the order rotates, so a shared node's load falls on all of them alike. Name one ref twice to read
// the run's own noise. One JSON line per process goes to --out; keep the rows in scripts/bench-written-by.runs.jsonl.
//
//   node scripts/bench-written-by.mjs --variants before=<ref>,again=<ref>,after=<ref> --out scripts/bench-written-by.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cli } from './lib/help.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time predicting and committing batches of pose writes, with core taken from any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'head=HEAD', description: 'what to time: a label and a git ref' },
    rounds: { type: 'string', placeholder: '<n>', default: '15', description: 'processes per variant' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/written-by.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this bundle and print its row (internal)' },
  },
});

const root = join(import.meta.dirname, '..');
const quantile = (xs, q) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)];

/** Each scene's containers, their children, whether they arrange them, and how many nodes a batch poses. */
const CASES = {
  'flat 1 of 1000': { groups: 0, leaves: 1000, moved: 1 },
  'flat 100 of 1000': { groups: 0, leaves: 1000, moved: 100 },
  'flat 1 of 10000': { groups: 0, leaves: 10_000, moved: 1 },
  'grouped 100 of 1000': { groups: 20, leaves: 1000, moved: 100 },
  'layout 1 of 10': { groups: 1, leaves: 10, moved: 1, layout: true },
  'layout 1 of 1000': { groups: 20, leaves: 1000, moved: 1, layout: true },
  'layout 100 of 1000': { groups: 20, leaves: 1000, moved: 100, layout: true },
};

async function measure(bundle) {
  const { createScene, createSetPoseOp, sceneMutators, writtenBy } = await import(pathToFileURL(bundle).href);
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const row = {
    snap: { pickTarget: () => null }, getDropTargets: () => [], reflowPoses: () => new Map(), commitDrop: () => [],
    childPoses: ({ bounds }, children) =>
      new Map(children.map((c, i) => [c.id, { x: bounds.x + i * 10, y: bounds.y, width: 10, height: bounds.height }])),
  };
  const result = {};
  for (const [name, { groups, leaves, moved, layout }] of Object.entries(CASES)) {
    const initial = Array.from({ length: groups }, (_, i) => (
      { id: `g${i}`, kind: 'group', layer: 'default', pose, data: {}, ...(layout ? { layout: row } : {}) }));
    for (let i = 0; i < leaves; i++) {
      initial.push({ id: `n${i}`, kind: 'mark', layer: 'default', pose, data: {}, ...(groups ? { parent: `g${i % groups}` } : {}) });
    }
    const scene = createScene({ systemLayers: [{ id: 'default' }], registry: { layout: { row } }, initial });
    const step = Math.floor(leaves / moved);
    let turn = 0;
    const batch = () => {
      turn++;
      return Array.from({ length: moved }, (_, i) => {
        const id = `n${i * step}`;
        return createSetPoseOp({ id, from: scene.get(id).pose, to: { ...pose, x: turn % 97, height: 10 + turn % 7 } });
      });
    };
    const time = (run) => {
      const taken = [];
      const until = performance.now() + 350;
      for (let i = 0; i < 40 || performance.now() < until; i++) {
        const ops = batch();
        const from = performance.now();
        run(ops);
        taken.push(performance.now() - from);
      }
      return Number(quantile(taken.slice(taken.length >> 2), 0.5).toFixed(5));
    };
    result[`predict ${name}`] = time((ops) => { if (!writtenBy(scene, ops)) throw new Error(`${name}: not predicted`); });
    const adapter = sceneMutators(scene);
    result[`commit ${name}`] = time((ops) => scene.applyBatch(ops, 'move', adapter));
  }
  return result;
}

/** Core's modules under test from `ref`, bundled with the other packages' source in this tree. */
async function bundle(ref, i, outfile) {
  const { build } = await import('esbuild');
  const source = join(root, 'packages/core', `.bench-written-by-${i}`);
  rmSync(source, { recursive: true, force: true });
  mkdirSync(source, { recursive: true });
  const packages = {
    name: 'packages-from-source',
    setup(b) {
      b.onResolve({ filter: /^@weasel-js\// }, ({ path }) => {
        const [, name, ...sub] = path.split('/');
        const src = name === 'core' ? join(source, 'packages/core/src') : join(root, 'packages', name, 'src');
        const at = join(src, ...sub);
        const found = [join(at, 'index.ts'), join(at, 'index.tsx'), `${at}.ts`, `${at}.tsx`].find(existsSync);
        return found ? { path: found } : undefined;
      });
    },
  };
  try {
    const archive = execFileSync('git', ['archive', ref, 'packages/core/src'], { cwd: root, maxBuffer: 1 << 30 });
    execFileSync('tar', ['-x', '-C', source], { input: archive });
    const core = join(source, 'packages/core/src/core');
    await build({
      stdin: {
        contents: `
          export { createScene } from ${JSON.stringify(join(core, 'scene/scene'))};
          export { sceneMutators } from ${JSON.stringify(join(core, 'scene/sceneMutators'))};
          export { createSetPoseOp } from ${JSON.stringify(join(core, 'ops/setPose'))};
          export { writtenBy } from ${JSON.stringify(join(core, 'ops/writtenBy'))};`,
        resolveDir: root, loader: 'ts',
      },
      outfile, bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'error',
      loader: { '.css': 'empty' },
      define: { 'process.env.NODE_ENV': '"production"' },
      banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
      plugins: [packages],
    });
  } finally {
    rmSync(source, { recursive: true, force: true });
  }
}

if (values.child) {
  console.log(JSON.stringify(await measure(values.child)));
  process.exit(0);
} else {
  const out = join(root, values.out);
  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(join(root, '.bench'), { recursive: true });
  const variants = [];
  for (const [i, v] of values.variants.split(',').entries()) {
    const [label, ref] = v.split('=');
    const path = join(root, '.bench', `written-by-${i}.mjs`);
    await bundle(ref, i, path);
    variants.push({ label, ref, path, rows: [] });
  }
  const rounds = Number(values.rounds);
  const run = new Date().toISOString();
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < variants.length; i++) {
      const v = variants[(i + round) % variants.length];
      const row = JSON.parse(execFileSync(process.execPath, [import.meta.filename, '--child', v.path], { cwd: root, encoding: 'utf8' }));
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
    console.log(`${key.padEnd(30)}${variants.map((v) => cell(v).padEnd(38)).join('')}`);
  }
}

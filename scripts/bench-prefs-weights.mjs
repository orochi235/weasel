#!/usr/bin/env node
// What layers and parents cost a prefs store: a weighted read, ns per call, and opening a store of 200 leaves and one
// `set` in it, µs each, over one plain set of records; and where the ref has them, the same with options that follow
// parents four deep, and with four layers. Also what a form bound to one layer asks of 300 split leaves, ms. Each
// ref's packages are exported and bundled from source. Every variant gets its own process each round and the order
// rotates, so a shared node's load falls on all of them alike. Name one ref twice to read the run's own noise. One JSON
// line per process goes to --out; keep the rows in scripts/bench-prefs-weights.runs.jsonl.
//
//   node scripts/bench-prefs-weights.mjs --variants before=<ref>,again=<ref>,after=<ref> --out scripts/bench-prefs-weights.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { cli } from './lib/help.mjs';
import { packagePathsAt } from './lib/package-dirs.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time a prefs store with one and four layers, and with parents, at any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'head=HEAD', description: 'what to time: a label and a git ref' },
    rounds: { type: 'string', placeholder: '<n>', default: '15', description: 'processes per variant' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/prefs-weights.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this module and print its row (internal)' },
  },
});

const REPS = 5;
const root = join(import.meta.dirname, '..');
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

let kept = 0;
/** Median ns per call of `op`, over `REPS` timings of `times` calls each, the first two left out as warm-up. */
function nsPer(times, op) {
  const taken = [];
  for (let rep = -2; rep < REPS; rep++) {
    const from = process.hrtime.bigint();
    for (let i = 0; i < times; i++) if (op(i) !== undefined) kept++;
    if (rep >= 0) taken.push(Number(process.hrtime.bigint() - from) / times);
  }
  return median(taken);
}

const number = (scopes) => ({ kind: 'number', name: 'N', description: '', default: 1, ...(scopes ? { scopes } : {}) });
const parents = { d: 'c', c: 'b', b: 'a' };

async function measure(module) {
  const { openPrefsSync, createMemoryAdapter, prefLayerRows } = await import(pathToFileURL(module).href);
  const hasLayers = prefLayerRows !== undefined;
  const mode = { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] };
  const split = [{ selector: 'mode' }, { selector: 'where' }];
  const scoped = { name: 'S', admits: ['where'], children: { mode, n: number(split) } };
  const held = { $by: 'mode', $in: { light: 6 }, $else: { $by: 'where', $in: { a: 2, z: 5 }, $else: 3 } };
  const many = { name: 'S', children: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`n${i}`, number()])) };
  const storageOf = (records) => {
    const storage = createMemoryAdapter();
    for (const [key, value] of Object.entries(records)) void storage.set(`p.${key}`, value);
    return storage;
  };
  const one = (schema, records, more) => openPrefsSync(schema, { storage: storageOf(records), prefix: 'p.', ...more });
  const four = (schema, records, mine = {}) => openPrefsSync(schema, { writes: 'l1', layers: Array.from({ length: 4 }, (_, i) =>
    (i === 1 ? { name: 'l1', storage: storageOf(mine), prefix: 'p.' } : { name: `l${i}`, values: i === 3 ? records : {} })) });
  const weighted = (store, option) => {
    const weights = { mode: { dark: 0.25, light: 0.75 }, where: { [option]: 0.5, z: 0.5 } };
    return nsPer(200_000, () => store.get('n', { weights }));
  };
  const opened = (open) => nsPer(200, () => open()) / 1000;
  const written = (store) => nsPer(500, (i) => { store.set(`n${i % 200}`, i); return store.get(`n${i % 200}`); }) / 1000;
  const records = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`n${i}`, i]));

  const row = { weighted: weighted(one(scoped, { n: held }), 'a'), open200: opened(() => one(many, records)), set200: written(one(many, records)) };
  if (hasLayers) {
    row.weightedParents = weighted(one(scoped, { n: held }, { lineage: { where: (id) => parents[id] } }), 'd');
    row.weightedLayers = weighted(four(scoped, { n: held }), 'a');
    row.open200Layers = opened(() => four(many, records));
    row.set200Layers = written(four(many, records));
    const splits = { name: 'S', admits: ['where'], children: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`n${i}`, number([{ selector: 'where' }])])) };
    const store = four(splits, {}, Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`n${i}`, { $by: 'where', $in: { a: i } }])));
    row.rows300Ms = nsPer(5, () => prefLayerRows(store, 'l1', { selector: 'where', option: 'a' })) / 1e6;
  }
  if (kept === 0) throw new Error('bench-prefs-weights: nothing was read');
  return Object.fromEntries(Object.entries(row).map(([name, taken]) => [name, Number(taken.toFixed(2))]));
}

/** `prefs` and every weasel package it depends on at `ref`, directly or not. */
function packagesAt(ref) {
  const paths = packagePathsAt(ref, root);
  const found = new Set(['prefs']);
  for (const pkg of found) {
    const { dependencies, devDependencies } = JSON.parse(execFileSync('git', ['show', `${ref}:${paths.get(pkg)}/package.json`], { cwd: root, encoding: 'utf8' }));
    for (const dep of Object.keys({ ...dependencies, ...devDependencies })) if (dep.startsWith('@weasel-js/')) found.add(dep.slice('@weasel-js/'.length));
  }
  return new Map([...found].map((pkg) => [pkg, paths.get(pkg)]));
}

/** Bundles `ref`'s prefs, reading every weasel package from that ref's own source. */
async function bundleOf(ref, name) {
  const tree = join(root, '.bench', `prefs-weights-${name}`);
  rmSync(tree, { recursive: true, force: true });
  mkdirSync(tree, { recursive: true });
  const at = packagesAt(ref);
  execFileSync('tar', ['-x', '-C', tree], { input: execFileSync('git', ['archive', ref, ...[...at.values()].map((path) => `${path}/src`)], { cwd: root, maxBuffer: 2 ** 30 }) });
  const fromTree = {
    name: 'from-tree',
    setup(b) {
      b.onResolve({ filter: /^@weasel-js\// }, ({ path }) => {
        const [, pkg, ...sub] = path.split('/');
        const stem = join(tree, at.get(pkg), 'src', sub.join('/') || 'index');
        const file = [`${stem}.ts`, `${stem}.tsx`, `${stem}/index.ts`].find(existsSync);
        if (!file) throw new Error(`bench-prefs-weights: ${path} has no ${stem}.ts at ${ref}`);
        return { path: file, sideEffects: false };
      });
    },
  };
  const path = join(tree, 'bundle.mjs');
  await build({
    stdin: { contents: "export * from '@weasel-js/prefs'; export { createMemoryAdapter } from '@weasel-js/storage';", resolveDir: root },
    bundle: true, format: 'esm', target: 'es2022', platform: 'node', plugins: [fromTree], logLevel: 'error', nodePaths: [join(root, 'node_modules')], outfile: path,
  });
  return { path };
}

if (values.child) {
  console.log(JSON.stringify(await measure(values.child)));
} else {
  const out = join(root, values.out);
  mkdirSync(dirname(out), { recursive: true });
  const variants = await Promise.all(values.variants.split(',').map(async (v, i) => {
    const [label, ref] = v.split('=');
    return { label, ref, ...(await bundleOf(ref, i)), rows: [] };
  }));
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
  const spread = (xs) => { const s = [...xs].sort((a, b) => a - b); return `${s[s.length >> 2]}–${s[(s.length * 3) >> 2]}`; };
  for (const key of new Set(variants.flatMap(({ rows }) => Object.keys(rows[0])))) {
    const told = variants.filter(({ rows }) => key in rows[0]).map((v) => `${v.label} ${median(v.rows.map((r) => r[key]))} (${spread(v.rows.map((r) => r[key]))})`.padEnd(38));
    console.log(`${key.padEnd(18)}${told.join('')}`);
  }
}

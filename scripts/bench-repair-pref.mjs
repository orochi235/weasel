#!/usr/bin/env node
// `repairPrefValue`, which runs on every read of a pref: ns per call for each kind of leaf, and the minified size of a
// bundle holding it. Each ref's packages are exported and bundled from source, as an app's build would. Every variant
// gets its own process each round and the order rotates, so a shared node's load falls on all of them alike. Name one
// ref twice to read the run's own noise. One JSON line per process goes to --out; keep the rows in
// scripts/bench-repair-pref.runs.jsonl.
//
//   node scripts/bench-repair-pref.mjs --variants before=<ref>,again=<ref>,after=<ref> --out scripts/bench-repair-pref.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { cli } from './lib/help.mjs';
import { packagePathsAt } from './lib/package-dirs.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time repairPrefValue for each kind of leaf at any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'head=HEAD', description: 'what to time: a label and a git ref' },
    rounds: { type: 'string', placeholder: '<n>', default: '15', description: 'processes per variant' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/repair-pref.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this module and print its row (internal)' },
  },
});

const REPS = 9;
const CALLS = 200_000;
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
  return Number(median(taken).toFixed(2));
}

async function measure(module) {
  const { pref, repairPrefValue } = await import(pathToFileURL(module).href);
  const colors = ['#112233', '#abcdef', '#ff8800', '#00ff7f'];
  const paint = { fill: 'solid', color: '#112233' };
  const number = pref.number('Size', 4, { min: 0, max: 10 });
  const color = pref.color('Ink', '#000000');
  const fields = { x: number, y: number, on: pref.boolean('On', true), ink: color, name: pref.string('Name', '') };
  const cases = {
    number: [number, (i) => i % 10],
    numberClamped: [number, (i) => 11 + (i % 10)],
    boolean: [pref.boolean('On', true), (i) => (i & 1) === 0],
    string: [pref.string('Name', ''), (i) => colors[i & 3]],
    enum: [pref.enum('Mode', 'a', ['a', 'b', 'c']), (i) => (i & 1 ? 'b' : 'c')],
    color: [color, (i) => colors[i & 3]],
    colorRefused: [color, () => 'nope'],
    paint: [{ kind: 'paint', name: 'Fill', description: '', default: null }, () => paint],
    custom: [{ kind: 'app-dial', name: 'Dial', description: '', default: 0 }, (i) => i],
    object: [{ kind: 'object', name: 'Box', description: '', default: {}, children: fields }, (i) => ({ x: i % 10, y: 2, on: true, ink: colors[i & 3], name: 'b' })],
    list100: [{ kind: 'list', name: 'Stops', description: '', default: [], item: color }, () => hundred],
  };
  const hundred = Array.from({ length: 100 }, (_, i) => colors[i & 3]);
  const row = {};
  for (const [name, [leaf, at]] of Object.entries(cases)) {
    row[name] = nsPer(name === 'list100' ? CALLS / 100 : name === 'object' ? CALLS / 5 : CALLS, (i) => repairPrefValue(leaf, at(i)));
  }
  if (kept === 0) throw new Error('bench-repair-pref: nothing was read');
  return row;
}

/** The packages prefs-schema is built from at `ref`: itself and every weasel package it depends on, directly or not. */
function packagesAt(ref) {
  const paths = packagePathsAt(ref, root);
  const found = new Set(['prefs-schema']);
  for (const pkg of found) {
    const { dependencies, devDependencies } = JSON.parse(execFileSync('git', ['show', `${ref}:${paths.get(pkg)}/package.json`], { cwd: root, encoding: 'utf8' }));
    for (const dep of Object.keys({ ...dependencies, ...devDependencies })) if (dep.startsWith('@weasel-js/')) found.add(dep.slice('@weasel-js/'.length));
  }
  return new Map([...found].map((pkg) => [pkg, paths.get(pkg)]));
}

/** Bundles `ref`'s prefs-schema, reading every weasel package from that ref's own source. */
async function bundleOf(ref, name) {
  const tree = join(root, '.bench', `repair-pref-${name}`);
  rmSync(tree, { recursive: true, force: true });
  mkdirSync(tree, { recursive: true });
  const at = packagesAt(ref);
  execFileSync('tar', ['-x', '-C', tree], { input: execFileSync('git', ['archive', ref, ...[...at.values()].map((path) => `${path}/src`)], { cwd: root, maxBuffer: 2 ** 30 }) });
  const fromTree = {
    name: 'from-tree',
    setup(b) {
      b.onResolve({ filter: /^@weasel-js\// }, ({ path }) => {
        const [, pkg, sub = 'index'] = path.split('/');
        const file = join(tree, at.get(pkg), 'src', `${sub}.ts`);
        if (!existsSync(file)) throw new Error(`bench-repair-pref: ${path} has no ${file} at ${ref}`);
        return { path: file, sideEffects: pkg === 'prefs-schema' };
      });
    },
  };
  const shared = {
    stdin: { contents: "export { pref, repairPrefValue } from '@weasel-js/prefs-schema';", resolveDir: root },
    bundle: true, format: 'esm', target: 'es2022', plugins: [fromTree], logLevel: 'error', nodePaths: [join(root, 'node_modules')],
  };
  const path = join(tree, 'bundle.mjs');
  const small = join(tree, 'bundle.min.mjs');
  await Promise.all([build({ ...shared, outfile: path }), build({ ...shared, outfile: small, minify: true })]);
  return { path, minBytes: statSync(small).size };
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
      const row = { ...JSON.parse(execFileSync(process.execPath, [import.meta.filename, '--child', v.path], { cwd: root, encoding: 'utf8' })), minBytes: v.minBytes };
      v.rows.push(row);
      appendFileSync(out, `${JSON.stringify({ run, node: hostname().split('.')[0], runtime: process.version, round, label: v.label, ref: v.ref, ...row })}\n`);
    }
    console.log(`onto: progress ${round + 1}/${rounds} rounds`);
  }
  const spread = (xs) => { const s = [...xs].sort((a, b) => a - b); return `${s[s.length >> 2]}–${s[(s.length * 3) >> 2]}`; };
  for (const key of Object.keys(variants[0].rows[0])) {
    console.log(`${key.padEnd(16)}${variants.map((v) => `${v.label} ${median(v.rows.map((r) => r[key]))} (${spread(v.rows.map((r) => r[key]))})`.padEnd(38)).join('')}`);
  }
}

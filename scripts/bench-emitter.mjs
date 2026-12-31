#!/usr/bin/env node
// `createEmitter` and `createKeyedEmitter`: ns per emit, and ns per subscribe with its unsubscribe, at 1, 10 and 1,000
// listeners, and the heap one subscription keeps. Every variant gets its own process each round and the order rotates,
// so a shared node's load falls on all of them alike. Name one ref twice to read the run's own noise. One JSON line
// per process goes to --out; keep the rows in scripts/bench-emitter.runs.jsonl.
//
//   node scripts/bench-emitter.mjs --variants before=<ref>,again=<ref>,after=tree --out scripts/bench-emitter.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cli } from './lib/help.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time emit and subscribe at 1, 10 and 1,000 listeners, for the emitter in this tree and at any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'tree=tree', description: 'what to time: a label and a git ref, or `tree` for the working tree' },
    rounds: { type: 'string', placeholder: '<n>', default: '15', description: 'processes per variant' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/emitter.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this module and print its row (internal)' },
  },
});

const SIZES = [1, 10, 1000];
const REPS = 9;
const SOURCE = 'packages/registry/src/signals/emitter.ts';
const root = join(import.meta.dirname, '..');
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

let calls = 0;
const makeListeners = (n) => Array.from({ length: n }, (_, i) => (x) => { calls += x + i; });

/** Median ns per run of `op`, over `REPS` timings of `times` runs each, the first two left out as warm-up. */
function nsPer(times, op) {
  const taken = [];
  for (let rep = -2; rep < REPS; rep++) {
    const from = process.hrtime.bigint();
    for (let i = 0; i < times; i++) op(i);
    if (rep >= 0) taken.push(Number(process.hrtime.bigint() - from) / times);
  }
  return Number(median(taken).toFixed(2));
}

function churn(subscribe, listeners) {
  const offs = new Array(listeners.length);
  return () => {
    for (let i = 0; i < listeners.length; i++) offs[i] = subscribe(listeners[i]);
    for (let i = 0; i < listeners.length; i++) offs[i]();
  };
}

async function measure(module) {
  const { createEmitter, createKeyedEmitter } = await import(pathToFileURL(module).href);
  const row = {};
  for (const n of SIZES) {
    const listeners = makeListeners(n);
    const plain = createEmitter();
    for (const fn of listeners) plain.subscribe(fn);
    const keyed = createKeyedEmitter();
    for (const fn of listeners) keyed.subscribe('k', fn);
    const emits = Math.ceil(4_000_000 / (n + 3));
    row[`emit/${n}`] = nsPer(emits, (i) => plain.emit(i & 1));
    row[`keyedEmit/${n}`] = nsPer(emits, (i) => keyed.emit('k', i & 1));
    const churns = Math.ceil(400_000 / n);
    const per = (ns) => Number((ns / n).toFixed(2));
    const spare = createEmitter();
    const spareKeyed = createKeyedEmitter();
    row[`subscribe/${n}`] = per(nsPer(churns, churn((fn) => spare.subscribe(fn), listeners)));
    row[`keyedSubscribe/${n}`] = per(nsPer(churns, churn((fn) => spareKeyed.subscribe('k', fn), listeners)));
  }
  const many = makeListeners(100_000);
  const e = createEmitter();
  const offs = new Array(many.length);
  globalThis.gc();
  const was = process.memoryUsage().heapUsed;
  for (let i = 0; i < many.length; i++) offs[i] = e.subscribe(many[i]);
  globalThis.gc();
  row.bytesPerSubscription = Math.round((process.memoryUsage().heapUsed - was) / many.length);
  if (calls < 0 || offs.length !== e.size) throw new Error('bench-emitter: the listeners did not run');
  return row;
}

if (values.child) {
  console.log(JSON.stringify(await measure(values.child)));
} else {
  const out = join(root, values.out);
  mkdirSync(dirname(out), { recursive: true });
  const variants = values.variants.split(',').map((v, i) => {
    const [label, ref] = v.split('=');
    const path = join(root, '.bench', `emitter-${i}.ts`);
    mkdirSync(dirname(path), { recursive: true });
    if (ref === 'tree') copyFileSync(join(root, SOURCE), path);
    else writeFileSync(path, execFileSync('git', ['show', `${ref}:${SOURCE}`], { cwd: root }));
    return { label, ref, path, rows: [] };
  });
  const rounds = Number(values.rounds);
  const run = new Date().toISOString();
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < variants.length; i++) {
      const v = variants[(i + round) % variants.length];
      const text = execFileSync(process.execPath, ['--expose-gc', import.meta.filename, '--child', v.path], { cwd: root, encoding: 'utf8' });
      const row = JSON.parse(text);
      v.rows.push(row);
      appendFileSync(out, `${JSON.stringify({ run, node: hostname().split('.')[0], runtime: process.version, round, label: v.label, ref: v.ref, ...row })}\n`);
    }
    console.log(`onto: progress ${round + 1}/${rounds} rounds`);
  }
  const spread = (xs) => { const s = [...xs].sort((a, b) => a - b); return `${s[s.length >> 2]}–${s[(s.length * 3) >> 2]}`; };
  for (const key of Object.keys(variants[0].rows[0])) {
    console.log(`${key.padEnd(22)}${variants.map((v) => `${v.label} ${median(v.rows.map((r) => r[key]))} (${spread(v.rows.map((r) => r[key]))})`.padEnd(38)).join('')}`);
  }
}

#!/usr/bin/env node
// `createHistory`: microseconds per push, coalesced batch, undo and redo, journal edit, journal cancel, session edit and
// discard, serialize and restore. Every variant gets its own process each round and the order rotates, so a shared machine's load falls on all
// of them alike. Name one ref twice to read the run's own noise. One JSON line per process goes to --out; keep the rows
// in scripts/bench-history.runs.jsonl.
//
//   node scripts/bench-history.mjs --variants before=<ref>,again=<ref>,after=tree --out scripts/bench-history.runs.jsonl
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { cli } from './lib/help.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Time a history\'s push, coalesce, undo, redo, journal edits, cancel, serialize and restore, for this tree and at any git refs, round by round in processes of their own.',
  options: {
    variants: { type: 'string', placeholder: '<label=ref,…>', default: 'tree=tree', description: 'what to time: a label and a git ref, or `tree` for the working tree' },
    rounds: { type: 'string', placeholder: '<n>', default: '12', description: 'processes per variant' },
    out: { type: 'string', placeholder: '<file>', default: '.bench/history.runs.jsonl', description: 'where each process appends its row' },
    child: { type: 'string', placeholder: '<module>', description: 'time this module and print its row (internal)' },
  },
});

const REPS = 9;
const root = join(import.meta.dirname, '..');
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

const set = (key, from, to, keyed) => ({
  name: 'set', args: { key, from, to },
  ...(keyed ? { coalesceKey: `set:${key}` } : {}),
  apply(cells) { cells[key] = to; },
  invert: () => set(key, to, from, keyed),
});
const batch = (n, at, keyed = true) => Array.from({ length: n }, (_, i) => set(i, at, at + 1, keyed));

/** Median µs per unit of `run`, which does `units` of them on what `setup` answers, the first three left out as warm-up. */
function usPer(units, setup, run) {
  const taken = [];
  for (let rep = -3; rep < REPS; rep++) {
    const on = setup();
    const from = process.hrtime.bigint();
    run(on);
    if (rep >= 0) taken.push(Number(process.hrtime.bigint() - from) / units / 1000);
  }
  return Number(median(taken).toFixed(3));
}

async function measure(module) {
  const { createHistory } = await import(pathToFileURL(module).href);
  const rebuildOp = (_name, { key, from, to }) => set(key, from, to, true);
  const open = () => createHistory([], { coalesceWindowMs: 1000, now: () => 0, rebuildOp });
  const journal = () => open().beginJournal({ label: 'j' });
  const single = Array.from({ length: 2000 }, (_, i) => [set(0, i, i + 1, false)]);
  const drag = Array.from({ length: 300 }, (_, i) => batch(50, i));
  const push = (h) => { for (const ops of single) h.applyOps(ops, 'push'); return h; };
  const move = (h) => { for (const ops of drag) h.applyOps(ops, 'drag'); return h; };
  const steps = (n, times) => {
    const h = open();
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < times; t++) h.applyOps(batch(20, i * times + t), 'step');
      h.seal();
    }
    return h;
  };
  const row = {};
  row.push = usPer(2000, open, push);
  row['drag/50 ops'] = usPer(300, open, move);
  row['journal push'] = usPer(2000, journal, push);
  row['journal drag/50 ops'] = usPer(300, journal, move);
  row['journal cancel/entry'] = usPer(2000, () => push(journal()), (j) => j.cancel());
  // A ref from before `beginSession` has no session to time: its rows are null.
  const sessions = typeof open().beginSession === 'function';
  const session = () => { const h = open(); h.beginSession(); return h; };
  row['session push'] = sessions ? usPer(2000, session, push) : null;
  row['session drag/50 ops'] = sessions ? usPer(300, session, move) : null;
  row['session discard/entry'] = sessions
    ? usPer(2000, () => { const h = open(); const s = h.beginSession(); push(h); return s; }, (s) => s.discard()) : null;
  for (const [name, times] of [['plain', 1], ['coalesced', 2]]) {
    row[`undo ${name}/20 ops`] = usPer(300, () => steps(300, times), (h) => { while (h.canUndo()) h.undo(); });
    row[`redo ${name}/20 ops`] = usPer(300, () => { const h = steps(300, times); h.goto(0); return h; }, (h) => { while (h.canRedo()) h.redo(); });
    const held = steps(300, times);
    row[`serialize ${name}/entry`] = usPer(300, () => held, (h) => h.serialize());
    const saved = JSON.parse(JSON.stringify(held.serialize()));
    row[`restore ${name}/entry`] = usPer(300, open, (h) => h.restore(saved));
  }
  return row;
}

/** The history package at `ref` as one module at `path`. */
async function bundle(ref, path) {
  let from = root;
  if (ref !== 'tree') {
    from = `${path}.src`;
    rmSync(from, { recursive: true, force: true });
    mkdirSync(from, { recursive: true });
    const tar = execFileSync('git', ['archive', ref, 'packages/history/src', 'packages/registry/src'], { cwd: root, maxBuffer: 2 ** 28 });
    execFileSync('tar', ['-x', '-C', from], { input: tar });
  }
  await build({
    entryPoints: [join(from, 'packages/history/src/index.ts')], outfile: path, bundle: true, format: 'esm', logLevel: 'error',
    alias: { '@weasel-js/registry': join(from, 'packages/registry/src/index.ts') },
  });
}

if (values.child) {
  console.log(JSON.stringify(await measure(values.child)));
} else {
  const out = join(root, values.out);
  mkdirSync(dirname(out), { recursive: true });
  const variants = await Promise.all(values.variants.split(',').map(async (v, i) => {
    const [label, ref] = v.split('=');
    const path = join(root, '.bench', `history-${i}.mjs`);
    mkdirSync(dirname(path), { recursive: true });
    await bundle(ref, path);
    return { label, ref, path, rows: [] };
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
  }
  const spread = (xs) => { const s = [...xs].sort((a, b) => a - b); return `${s[s.length >> 2]}–${s[(s.length * 3) >> 2]}`; };
  for (const key of Object.keys(variants[0].rows[0])) {
    console.log(`${key.padEnd(28)}${variants.map((v) => `${v.label} ${median(v.rows.map((r) => r[key]))} (${spread(v.rows.map((r) => r[key]))})`.padEnd(34)).join('')}`);
  }
}

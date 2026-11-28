#!/usr/bin/env node
// How many test files a fleet run selects for a narrow fix, by import (`--mode module`, the way vitest's
// `related` selected before 2026-11-27) and by imported name (`--mode name`), with how long tracing and
// fingerprinting take. Each commit is read from git's objects as a branch whose only change it is.
// One JSON line per commit and mode goes to --out as it finishes; nothing runs a test.
//
//   node scripts/bench-test-select.mjs 4d5a28ffb9 e67060413b
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { changedFiles } from './lib/fleet-tree.mjs';
import { cli } from './lib/help.mjs';
import { ledgerDir } from './lib/test-ledger.mjs';
import { blobReader, treeFiles } from './lib/test-deps.mjs';
import { fingerprintsFor } from './lib/test-fingerprint.mjs';
import { selectTests } from './lib/test-plan.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { values, positionals } = cli(import.meta.url, {
  summary: 'Counts the test files a fleet run selects for each commit, as a branch whose only change it is, by import and by imported name, and times the tracing. Runs no test.',
  positionals: '<commit>…',
  options: {
    mode: { type: 'string', placeholder: '<name|module|both>', default: 'both', description: 'which selection to measure' },
    out: { type: 'string', placeholder: '<file>', default: 'scripts/bench-test-select.runs.jsonl', description: 'where each record is appended' },
    'no-cache': { type: 'boolean', description: 'parse every module afresh, to time a cold cache' },
  },
});
if (positionals.length === 0) {
  console.error('bench-test-select: name at least one commit');
  process.exit(2);
}
const modes = values.mode === 'both' ? ['module', 'name'] : [values.mode];
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const cacheDir = values['no-cache'] ? undefined : ledgerDir();
const ms = (t) => Math.round(performance.now() - t);

positionals.forEach((ref, i) => {
  const commit = git('rev-parse', ref);
  const changed = Object.keys(changedFiles(git('diff', '--raw', '--no-renames', '--no-abbrev', '-z', `${commit}^`, commit)));
  const t0 = performance.now();
  const files = treeFiles(ROOT, commit);
  const lsTreeMs = ms(t0);
  for (const mode of modes) {
    const read = blobReader(ROOT, files);
    const t1 = performance.now();
    const plan = selectTests({ root: ROOT, files, changed, read, cacheDir, mode });
    const selectMs = ms(t1);
    const t2 = performance.now();
    const lock = JSON.parse(read('package-lock.json'));
    const fps = mode === 'name' ? fingerprintsFor({ files, tests: plan.selected, depsOf: plan.depsOf, lock }) : new Map();
    const fingerprintMs = mode === 'name' ? ms(t2) : null;
    plan.links.save();
    const record = {
      at: new Date().toISOString(), machine: hostname().split('.')[0], cores: cpus().length, load1: loadavg()[0],
      commit: commit.slice(0, 10), subject: git('log', '-1', '--format=%s', commit), changed, mode,
      selected: plan.selected.length, total: plan.tests.length, everything: plan.everything,
      lsTreeMs, selectMs, fingerprintMs, fingerprinted: fps.size, parsed: plan.links.stats.parsed, cachedLinks: plan.links.stats.cached,
    };
    appendFileSync(values.out, `${JSON.stringify(record)}\n`);
    console.log(`${i + 1}/${positionals.length} ${record.commit} ${mode.padEnd(6)} ${String(record.selected).padStart(5)}/${record.total} selected  ${String(selectMs).padStart(6)} ms select${fingerprintMs === null ? '' : `  ${String(fingerprintMs).padStart(5)} ms fingerprint`}`);
  }
});

// Runs a tests/perf/scene/*.browser-bench.ts in the browser project and writes its records to $WEASEL_PERF_OUT:
//   node tests/perf/scene/browser-bench-run.mjs <bench> <package> [<test name>]
// The bench is copied beside packages/<package>/src (outside the sources `tests/perf/ab.mjs` swaps) for the run, then
// removed. It prints its records as one `PERF_RECORDS {records: [...]}` line.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { cpus, hostname, loadavg } from 'node:os';

const [bench, pkg, test] = process.argv.slice(2);
if (!bench || !pkg) {
  console.error('browser-bench-run.mjs: needs a bench and the package it is copied into');
  process.exit(2);
}
const target = `packages/${pkg}/zz-${bench}-bench.browser.test.ts`;
copyFileSync(`tests/perf/scene/${bench}.browser-bench.ts`, target);
try {
  const args = ['vitest', 'run', '--project=browser', '--project=browser (webgpu)', '--silent=false', ...(test ? ['-t', test] : []), target];
  const { stdout, stderr, status } = spawnSync('npx', args, { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CI: '1' } });
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  const line = `${stdout}\n${stderr}`.split('\n').find((l) => l.includes('PERF_RECORDS '));
  if (status !== 0 || !line) process.exit(status || 1);
  const { records } = JSON.parse(line.slice(line.indexOf('PERF_RECORDS ') + 'PERF_RECORDS '.length));
  mkdirSync(dirname(process.env.WEASEL_PERF_OUT), { recursive: true });
  writeFileSync(process.env.WEASEL_PERF_OUT, JSON.stringify({ host: hostname(), cores: cpus().length, load: loadavg(), records }, null, 2));
} finally {
  rmSync(target, { force: true });
}

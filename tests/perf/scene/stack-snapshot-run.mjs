// Runs stack-snapshot.browser-bench.ts in the browser project and writes its records to $WEASEL_PERF_OUT: the bench
// is copied beside packages/core/src (outside the sources `tests/perf/ab.mjs` swaps) for the run, then removed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { cpus, hostname, loadavg } from 'node:os';

const target = 'packages/core/zz-stack-snapshot-bench.browser.test.ts';
copyFileSync('tests/perf/scene/stack-snapshot.browser-bench.ts', target);
try {
  const { stdout, stderr, status } = spawnSync('npx', ['vitest', 'run', '--project=browser', '--silent=false', target], { encoding: 'utf8', env: { ...process.env, CI: '1' } });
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

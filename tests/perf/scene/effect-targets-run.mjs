// Runs one test of effect-targets.browser-bench.ts, `frames` (the default) or `policies`, in the browser project and
// writes its records to $WEASEL_PERF_OUT: the bench is copied beside packages/renderer/src (outside the sources
// `tests/perf/ab.mjs` swaps) for the run, then removed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { cpus, hostname, loadavg } from 'node:os';

const target = 'packages/renderer/zz-effect-targets-bench.browser.test.ts';
copyFileSync('tests/perf/scene/effect-targets.browser-bench.ts', target);
try {
  const { stdout, stderr, status } = spawnSync('npx', ['vitest', 'run', '--project=browser', '--project=browser (webgpu)', '--silent=false', '-t', process.argv[2] ?? 'frames', target], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CI: '1' } });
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

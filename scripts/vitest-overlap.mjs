#!/usr/bin/env node
// vitest with the `browser` project in a process of its own, running beside the rest instead of
// after it: one vitest process runs its sequence groups one after another, so `groupOrder: 1`
// alone would leave the browser project waiting for every jsdom file. Takes vitest's own arguments.
//
// The other process gets the node's idle cores less the browser project's reserve
// (`scripts/lib/node-load.mjs`); WEASEL_JSDOM_WORKERS overrides the count, and WEASEL_OVERLAP=1 or 0
// skips the check. Beside the rest, the browser project takes fewer Chromiums than alone
// (`scripts/lib/browser-shape.mjs`).
//
// A fleet run that sends the browser project to a node of its own (`scripts/fleet-test.mjs`) names
// each job's part in onto's suite scope: `browser` runs only that project, a scope ending `-rest`
// everything else.
//
// A file where something timed out, or whose import a network change dropped, runs once more, and its second verdict
// stands in where nothing else failed (`scripts/lib/load-reruns.mjs`). WEASEL_RERUNS=1 on each vitest says so: only
// there does a timeout fail the rest of its file and go without a retry (`scripts/vitest-timeout-retries.ts`). A run
// too loaded to trust exits 75, and one a vitest process of which crashed exits 70; neither runs anything again.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cpus, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { isRunTotal, mergeProgress } from './lib/merge-progress.mjs';
import { roomToOverlap, sampleLoad } from './lib/node-load.mjs';
import { browserShape } from './lib/browser-shape.mjs';
import { LAST_RUN_ENV, mustRun, RERUNS_ENV, rerunArgs } from './lib/load-reruns.mjs';
import { endsOf, nextStep, settledBy } from './lib/overlap-verdict.mjs';
import { coreCapture } from './lib/crash-core.mjs';
import { cli } from './lib/help.mjs';

const { positionals, rest: passed } = cli(import.meta.url, {
  summary: "vitest, with the browser project in a process of its own running beside the rest when the node has room. Takes vitest's own arguments.",
  positionals: '[<vitest command and filters>…]',
  passthrough: true,
  notes: [
    "Every other flag goes to vitest; `-- --help` prints vitest's own help.",
    "Env: WEASEL_JSDOM_WORKERS=<n> sets the other process's workers; WEASEL_OVERLAP=1 or 0 skips the load check.",
  ].join('\n'),
});

const require = createRequire(import.meta.url);
const pkg = require.resolve('vitest/package.json');
const VITEST = join(dirname(pkg), require(pkg).bin.vitest);

// On the fleet, each failure also prints as it happens (`scripts/vitest-fleet-fail.mjs`). A
// `--reporter` flag replaces the config's reporters, so the default one is named too when none is.
const FAIL_REPORTER = `--reporter=${fileURLToPath(new URL('./vitest-fleet-fail.mjs', import.meta.url))}`;
const given = [...positionals, ...passed];
const fleet = Boolean(process.env.WEASEL_FLEET_COMMIT);
const args = !fleet ? given : given.some((a) => a.startsWith('--reporter')) ? [...given, FAIL_REPORTER] : [...given, '--reporter=default', FAIL_REPORTER];
const isProject = (a) => a.startsWith('--project=');
const projects = args.filter(isProject);
const common = args.filter((a) => !isProject(a));
const browser = projects.filter((a) => a === '--project=browser');
const rest = projects.filter((a) => a !== '--project=browser');

const overlap = async () => {
  if (!browser.length || !rest.length) return { ok: false };
  const forced = process.env.WEASEL_OVERLAP;
  if (forced === '0') return { ok: false };
  const room = roomToOverlap(await sampleLoad());
  if (forced === '1') return { ok: true, jsdomWorkers: room.jsdomWorkers };
  console.log(
    `vitest-overlap: ${room.reading}; ` +
      (room.ok ? `running the browser project beside ${room.jsdomWorkers} jsdom workers` : 'running it after the rest, in one process'),
  );
  return room;
};

const scope = process.env.ONTO_SUITE_SCOPE ?? '';
const part = scope === 'browser' ? 'browser' : scope.endsWith('-rest') ? 'rest' : 'all';

const runs = [];
let browserEnv = {};
const room = part === 'all' ? await overlap() : { ok: false };
if (part === 'browser') {
  console.log('vitest-overlap: running only the browser project; the rest runs on another node');
  runs.push({ part: 'the browser part', argv: [...common, ...browser, '--passWithNoTests'] });
} else if (part === 'rest') {
  console.log('vitest-overlap: running everything but the browser project, which runs on another node');
  runs.push({ part: 'the rest part', argv: [...common, ...rest] });
} else if (!room.ok) runs.push({ part: 'the suite', argv: args });
else {
  const count = process.env.WEASEL_JSDOM_WORKERS || room.jsdomWorkers || '50%';
  const workers = common.some((a) => a.startsWith('--maxWorkers')) ? [] : [`--maxWorkers=${count}`];
  const shape = browserShape(cpus().length, process.env, { beside: true });
  // --passWithNoTests: a branch run can select no browser file at all.
  runs.push(
    { part: 'the rest part', argv: [...common, ...rest, ...workers] },
    { part: 'the browser part', argv: [...common, ...browser, '--passWithNoTests'] },
  );
  browserEnv = { WEASEL_BROWSER_CHROMIUMS: String(shape.chromiums), WEASEL_BROWSER_TABS: String(shape.tabs) };
}

// The protocol channel onto reads; run without onto, it is closed and stdout stands in, as the
// reporter itself does.
const emit = (line) => {
  try {
    writeSync(3, line + '\n');
  } catch {
    process.stdout.write('\n' + line + '\n');
  }
};

// The suite's last total is the whole run's, not any one child's: each child estimates its own share.
const expected = Number(process.env.ONTO_EXPECT_TESTS) || 0;
const env = { ...process.env, ONTO_EXPECT_TESTS: '', [RERUNS_ENV]: '1' };
const merge = mergeProgress(runs.length, expected);

const reports = mkdtempSync(join(tmpdir(), 'weasel-load-'));
const readReport = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
};

const capture = coreCapture();
const live = new Set();
let toldToStop = false;
/** Starts vitest on `argv`, handing `onLine` its lines for onto; `end` resolves to how it ended (`overlap-verdict.mjs`). */
const start = (part, argv, own, name, onLine) => {
  const report = join(reports, `${name}.json`);
  const vitest = [process.execPath, [VITEST, ...argv]];
  const child = spawn(...(capture?.wrap(...vitest) ?? vitest), { env: { ...own, WEASEL_LOAD_REPORT: report }, stdio: ['inherit', 'inherit', 'inherit', 'pipe'] });
  createInterface({ input: child.stdio[3] }).on('line', onLine);
  let told = false;
  const started = {
    part,
    stop: (signal) => {
      told = true;
      child.kill(signal);
    },
    end: new Promise((resolve) => child.on('close', (code, signal) => {
      live.delete(started);
      const core = capture?.settle(child.pid, signal, { part, commit: process.env.WEASEL_FLEET_COMMIT, at: new Date().toISOString() });
      if (core) say(`weasel: core-kept: ${core}`);
      resolve({ part, code, signal, told, report: readReport(report) });
    })),
  };
  live.add(started);
  return started;
};
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    toldToStop = true;
    live.forEach((started) => started.stop(signal));
  });
}
// On a line of its own, even after a vitest that left one open.
const say = (line) => console.log(`\n${line}`);

const envOf = (i) => (i === 1 ? { ...env, ...browserEnv } : env);
const first = runs.map(({ part: name, argv }, i) => start(name, argv, envOf(i), i, (text) => merge.line(i, text).forEach(emit)));
const ends = await endsOf(first, (started) => started.end, say);

const reruns = [];
for (;;) {
  const step = nextStep({ runs: ends, reruns, toldToStop });
  step.print.forEach((line) => console.log(line));
  if (step.status !== undefined) {
    merge.finish(settledBy({ runs: ends, reruns })).forEach(emit);
    rmSync(reports, { recursive: true, force: true });
    await capture?.sweep();
    process.exit(step.status);
  }
  const { files, process: i } = step.rerun;
  const own = i === undefined ? { ...env, ...browserEnv } : envOf(i);
  const argv = i === undefined ? [...mustRun(args), ...files] : rerunArgs(runs[i].argv, files);
  const name = i === undefined ? 'the rerun after a network change' : `the rerun of ${runs[i].part}`;
  // A rerun's totals would be added to the whole run's, which wait for it; its other lines go through.
  const again = start(name, argv, { ...own, [LAST_RUN_ENV]: '1' }, `again-${reruns.length}`, (text) => isRunTotal(text) || emit(text));
  reruns.push(...(await endsOf([again], (started) => started.end, say)));
}

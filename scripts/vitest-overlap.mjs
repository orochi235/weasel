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
import { rerunPlan, timeoutRerunArgs } from './lib/load-reruns.mjs';
import { exitCodes, TOO_LOADED_EXIT } from './lib/too-loaded.mjs';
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
  runs.push([...common, ...browser, '--passWithNoTests']);
} else if (part === 'rest') {
  console.log('vitest-overlap: running everything but the browser project, which runs on another node');
  runs.push([...common, ...rest]);
} else if (!room.ok) runs.push(args);
else {
  const count = process.env.WEASEL_JSDOM_WORKERS || room.jsdomWorkers || '50%';
  const workers = common.some((a) => a.startsWith('--maxWorkers')) ? [] : [`--maxWorkers=${count}`];
  const shape = browserShape(cpus().length, process.env, { beside: true });
  // --passWithNoTests: a branch run can select no browser file at all.
  runs.push([...common, ...rest, ...workers], [...common, ...browser, '--passWithNoTests']);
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
const env = { ...process.env, ONTO_EXPECT_TESTS: '' };
const merge = mergeProgress(runs.length, expected);

const reports = mkdtempSync(join(tmpdir(), 'weasel-load-'));
const reportOf = (i) => join(reports, `${i}.json`);
const exited = (child) => new Promise((resolve) => child.on('close', (code, signal) => resolve(signal ? 1 : (code ?? 1))));

const envOf = (i) => (i === 1 ? { ...env, ...browserEnv } : env);
const children = runs.map((argv, i) => {
  const own = { ...envOf(i), WEASEL_LOAD_REPORT: reportOf(i) };
  const child = spawn(process.execPath, [VITEST, ...argv], { env: own, stdio: ['inherit', 'inherit', 'inherit', 'pipe'] });
  createInterface({ input: child.stdio[3] }).on('line', (text) => merge.line(i, text).forEach(emit));
  return child;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => children.forEach((c) => c.kill(signal)));

const codes = await exitCodes(children, exited);
merge.finish().forEach(emit);
// Too loaded to trust, so nothing is run again here (`scripts/vitest-timeout-retries.ts`).
if (codes.includes(TOO_LOADED_EXIT)) {
  rmSync(reports, { recursive: true, force: true });
  process.exit(TOO_LOADED_EXIT);
}

// Files a macOS network change kept from loading, and files where something timed out, run once more, and
// the second verdict stands in for the first where nothing else failed (`scripts/lib/load-reruns.mjs`).
const readReport = (i) => {
  try {
    return JSON.parse(readFileSync(reportOf(i), 'utf8'));
  } catch {
    return null;
  }
};
const plan = rerunPlan(runs.map((_, i) => readReport(i)));
// A rerun's totals would stand for the whole run's, which are already out; its other lines go through.
const rerun = (argv, own) => {
  const child = spawn(process.execPath, [VITEST, ...argv], { env: own, stdio: ['inherit', 'inherit', 'inherit', 'pipe'] });
  createInterface({ input: child.stdio[3] }).on('line', (text) => isRunTotal(text) || emit(text));
  children.push(child);
  return exited(child);
};
const reruns = [];
if (plan.files.length) {
  console.log(`\nvitest-overlap: the network changed and ${plan.files.length} file(s) loaded no tests; running them again:`);
  for (const f of plan.files) console.log(`  ${f}`);
  reruns.push(await rerun([...args, ...plan.files], { ...env, ...browserEnv, WEASEL_LOAD_REPORT: '' }));
}
// Per process whose timed-out files failed again, so its own verdict stands.
const stillFailing = new Set();
for (const { process: i, files, failed } of plan.timeoutRuns) {
  if (reruns.includes(TOO_LOADED_EXIT)) break;
  console.log(`\nvitest-overlap: ${files.length} file(s) timed out; running them again alone:`);
  for (const f of files) console.log(`  ${f}`);
  const code = await rerun(timeoutRerunArgs(runs[i], files), { ...envOf(i), WEASEL_LOAD_REPORT: join(reports, `${i}-again.json`) });
  reruns.push(code);
  if (code !== 0) stillFailing.add(i);
  else if (plan.settles.includes(i)) for (const name of failed) console.log(`weasel: load-failure ${name}`);
}
rmSync(reports, { recursive: true, force: true });
for (const i of plan.settles) if (!stillFailing.has(i)) codes[i] = 0;
process.exit(reruns.includes(TOO_LOADED_EXIT) ? TOO_LOADED_EXIT : ([...codes, ...reruns].find((c) => c !== 0) ?? 0));

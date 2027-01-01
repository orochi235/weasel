// What `scripts/vitest-overlap.mjs` makes of how its vitest processes ended: what stops the run, which files run again,
// the lines it prints, and its exit status. No process or file is touched here.
//
// An end is `{ part, code, signal, told, report }`: which process it was, what it exited with or the signal it died by,
// whether that process was sent a signal from here, and its load report, or null (`scripts/lib/load-reruns.mjs`).
import { passedAlone, rerunPlan } from './load-reruns.mjs';
import { CRASHED_EXIT, TOO_LOADED_EXIT } from './too-loaded.mjs';

/** Why `end` stops the whole run and what the run then exits with, or undefined. A crash also has a line to print. */
export function stopOf({ part, code, signal, told, report }) {
  if (signal && !told) {
    return { status: CRASHED_EXIT, line: `weasel: vitest-crashed: ${signal} in ${part}`, why: `${part} crashed (${signal})` };
  }
  // By the report too: an error as vitest closes sets its exit code back to 1.
  if (code === TOO_LOADED_EXIT || report?.tooLoaded) return { status: TOO_LOADED_EXIT, why: `${part} found its node too loaded` };
  return undefined;
}

/**
 * Resolves to how each of `processes` ended, as `ended` gives it. The first whose end stops the run has every other
 * still running stopped with SIGTERM; `say` prints why.
 */
export function endsOf(processes, ended, say) {
  const running = new Set(processes);
  let stopped = false;
  return Promise.all(
    processes.map(async (process) => {
      const end = await ended(process);
      running.delete(process);
      const stop = stopOf(end);
      if (!stop) return end;
      if (stop.line) say(stop.line);
      if (stopped) return end;
      stopped = true;
      for (const other of running) {
        say(`vitest-overlap: stopping ${other.part}: ${stop.why}`);
        other.stop('SIGTERM');
      }
      return end;
    }),
  );
}

/** The reruns `plan` calls for, in order. A network rerun covers every process's files; a timeout rerun, its `process`'s. */
const rerunsOf = (plan) => [
  ...(plan.files.length ? [{ files: plan.files, names: [], why: `the network changed and ${plan.files.length} file(s) loaded no tests; running them again:` }] : []),
  ...plan.timeoutRuns.map(({ process, files, failed }) => ({ process, files, names: failed, why: `${files.length} file(s) timed out; running them again alone:` })),
];

const codeOf = ({ code, signal }) => (signal ? 1 : (code ?? 1));

/** The processes whose failures all passed when their files ran again, by index: their own exit codes are read as 0. */
export function settledBy({ runs, reruns }) {
  if ([...runs, ...reruns].some(stopOf)) return [];
  const plan = rerunPlan(runs.map((r) => r.report));
  return plan.settles.filter((i) =>
    rerunsOf(plan).every((r, k) => (r.process !== undefined && r.process !== i) || (k < reruns.length && codeOf(reruns[k]) === 0)));
}

/**
 * What the run does next, given how its processes and the reruns so far ended: the lines to print, and either the next
 * `rerun` or the exit `status`.
 *
 * A crash or a node too loaded to trust, in a run or a rerun, is the status, and nothing more is run. A process is
 * settled, its code read as 0, once the files it failed on have all passed again and nothing else in it failed. Each
 * file that passed alone is named, whether or not its process is settled. Told to stop, nothing more is run, so
 * nothing more is settled.
 */
export function nextStep({ runs, reruns, toldToStop }) {
  const print = [];
  const stop = [...runs, ...reruns].map(stopOf).find(Boolean);
  if (stop) return { print, status: stop.status };

  const plan = rerunPlan(runs.map((r) => r.report));
  const planned = rerunsOf(plan);
  const last = planned[reruns.length - 1];
  if (last) {
    const passed = passedAlone(last.files, reruns.at(-1));
    for (const name of last.names) {
      if (passed.some((file) => name === file || name.startsWith(`${file} > `))) print.push(`weasel: load-failure ${name}`);
    }
  }
  const next = planned[reruns.length];
  if (next && !toldToStop) {
    print.push(`\nvitest-overlap: ${next.why}`, ...next.files.map((f) => `  ${f}`));
    return { print, rerun: { files: next.files, process: next.process } };
  }
  if (next) {
    const left = planned.slice(reruns.length).flatMap((r) => r.files);
    print.push(`vitest-overlap: told to stop, so ${left.length} file(s) are not run again`);
  }
  const settled = settledBy({ runs, reruns });
  const codes = runs.map((run, i) => (settled.includes(i) ? 0 : codeOf(run)));
  return { print, status: [...codes, ...reruns.map(codeOf)].find((c) => c !== 0) ?? 0 };
}

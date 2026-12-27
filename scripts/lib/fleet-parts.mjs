/**
 * How a fleet run's suite is placed: one `onto test` job, or the browser project as a job of its own beside one running
 * everything else. onto places both (2026-11-20): a part pinned to the node that looked best at launch waited hours there
 * once that node filled up while others sat idle. `vitest-overlap.mjs` reads which part a job is from its suite scope.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { killJob, ontoWhenFree } from './commit-tree.mjs';
import { CRASHED_EXIT, stoppedShort, TOO_LOADED_EXIT } from './too-loaded.mjs';

const runLine = (tree) => readFileSync(join(tree, '.onto/tests'), 'utf8').split('\n').find((l) => l.startsWith('run:')) ?? '';

/** Whether to try a node of its own for the browser project: the plan runs it, and nothing pinned the run's placement. */
export const wantsSplit = (plan, ontoArgs, env = process.env) =>
  /--project=browser\b/.test(plan) &&
  env.WEASEL_FLEET_SPLIT !== '0' &&
  !ontoArgs.some((a) => /^--?(node|spread|in)(=|$)/.test(a));

/** Whether a run that ended `status` on its `attempt`th placement, counted from 1, is placed again: once, whatever stopped it. */
export const shouldPlaceAgain = (status, attempt) => stoppedShort(status) && attempt === 1;

/**
 * A batch's exit status from what each of its runs came to: an exit status, or a word for one stopped or never started.
 * A run that stopped short gives its own status, unless another failed for a reason of its own.
 */
export const batchStatus = (outcomes) => {
  if (outcomes.every((o) => o === 0)) return 0;
  const failed = outcomes.filter((o) => typeof o === 'number' && o !== 0);
  return failed.length > 0 && failed.every(stoppedShort) ? failed[0] : 1;
};

const STOP_LINE = /^weasel: (too-loaded|vitest-crashed): (.+)$/;

/** Why `part` stopped short with `status`, from what its `weasel:` line said, or no more than the status where none came. */
const whyStopped = (part, status, said) => {
  const name = part === 'suite' ? 'the suite' : `the ${part} part`;
  if (status === CRASHED_EXIT) return said?.kind === 'vitest-crashed' ? `vitest crashed (${said.detail})` : `vitest crashed in ${name}`;
  return said?.kind === 'too-loaded'
    ? `${name} found its node too loaded: ${said.detail}`
    : `${name} exited ${TOO_LOADED_EXIT} without saying why (onto exits ${TOO_LOADED_EXIT} for a job its node lost)`;
};

const minutes = (ms) => `${(ms / 60000).toFixed(1)} min`;

/**
 * Runs the suite and resolves to one exit `status` for every part, and, when a part stopped short (too loaded, or
 * crashed), `why`. That part stops the other, and its status is the run's whatever the other's: a stopped part's red may
 * be the stop's doing. `jobs` collects each started job's id, so a caller stopping the run can stop them too; `onEnd`
 * hears each part's status. `launch` and `kill` stand in for onto in tests.
 */
export const runSuite = async ({ tree, base, scope, ontoArgs, say, jobs = [], onLine: heard, onEnd, launch = ontoWhenFree, kill = killJob }) => {
  const said = new Map();
  // One half aborting on a repeated failure stops the other too: the run's answer is already in.
  const onLine = (part) => (line) => {
    heard?.(line, part);
    const stop = STOP_LINE.exec(line);
    if (stop) said.set(part, { kind: stop[1], detail: stop[2] });
    if (line.startsWith('fleet-abort:')) {
      const why = line.slice('fleet-abort:'.length).split(',')[0].trim();
      jobs.forEach((id) => kill(id, why));
    }
  };
  const running = new Map();
  let stopped;
  const stopJob = (id, part) => {
    say(`stopping ${part} job ${id}: ${stopped.why}`);
    kill(id, stopped.why);
  };
  const onJob = (part) => (job) => {
    jobs.push(job.id);
    running.set(job.id, part);
    say(`placed ${part} job ${job.id} on ${job.node}`);
    if (stopped) stopJob(job.id, part);
  };
  const ended = (part, status) => {
    onEnd?.(part, status);
    running.forEach((of, id) => of === part && running.delete(id));
    if (!stoppedShort(status) || stopped) return;
    stopped = { status, why: whyStopped(part, status, said.get(part)) };
    running.forEach((of, id) => stopJob(id, of));
  };
  const testArgs = ['test', '--dir', tree, '--ref', base];
  if (!wantsSplit(runLine(tree), ontoArgs)) {
    say('launching 1 job');
    const status = await launch([...testArgs, '--scope', scope, ...ontoArgs], { say, onJob: onJob('suite'), onLine: onLine('suite') });
    ended('suite', status);
    return { status, why: stopped?.why };
  }
  say('launching 2 jobs');
  const parts = [
    { part: 'rest', args: [...testArgs, '--scope', `${scope}-rest`, '--part', 'rest', '--icon', 'checklist',
      '--about', 'Every test project but browser, beside the browser project run as a job of its own.', ...ontoArgs] },
    { part: 'browser', args: [...testArgs, '--scope', 'browser', '--part', 'browser', '--icon', 'globe',
      '--about', 'The browser project in headless Chromium, beside a job running the rest of the suite.', ...ontoArgs], prefix: 'browser| ' },
  ];
  const results = await Promise.all(parts.map(async ({ part, args, prefix }) => {
    const started = Date.now();
    const status = await launch(args, { say, prefix, onJob: onJob(part), onLine: onLine(part) });
    say(`${part} ${status === 0 ? 'passed' : `failed (${status})`} in ${minutes(Date.now() - started)} wall`);
    ended(part, status);
    return status;
  }));
  return stopped ?? { status: results.find((s) => s !== 0) ?? 0, why: undefined };
};

/**
 * Stops every job in `jobs` when this process is told to stop, ahead of the tree's own cleanup. A parent
 * that knows why it is stopping this process writes the reason to the file `WEASEL_STOP_WHY` names first.
 */
export const killOnSignal = (jobs, env = process.env) => {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.prependListener(signal, () => {
      const why = stopReason(env) ?? `the launcher got ${signal}`;
      jobs.forEach((id) => killJob(id, why));
    });
  }
};

export const stopReason = (env = process.env) => {
  if (!env.WEASEL_STOP_WHY) return undefined;
  try {
    return readFileSync(env.WEASEL_STOP_WHY, 'utf8').trim() || undefined;
  } catch {
    return undefined;
  }
};

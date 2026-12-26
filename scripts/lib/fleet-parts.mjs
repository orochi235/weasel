/**
 * How a fleet run's suite is placed: one `onto test` job, or the browser project as a job of its own beside one running
 * everything else. onto places both (2026-11-20): a part pinned to the node that looked best at launch waited hours there
 * once that node filled up while others sat idle. `vitest-overlap.mjs` reads which part a job is from its suite scope.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { killJob, ontoWhenFree } from './commit-tree.mjs';
import { TOO_LOADED_EXIT } from './too-loaded.mjs';

const runLine = (tree) => readFileSync(join(tree, '.onto/tests'), 'utf8').split('\n').find((l) => l.startsWith('run:')) ?? '';

/** Whether to try a node of its own for the browser project: the plan runs it, and nothing pinned the run's placement. */
export const wantsSplit = (plan, ontoArgs, env = process.env) =>
  /--project=browser\b/.test(plan) &&
  env.WEASEL_FLEET_SPLIT !== '0' &&
  !ontoArgs.some((a) => /^--?(node|spread|in)(=|$)/.test(a));

/** Whether a run that ended `status` on its `attempt`th placement, counted from 1, is placed again. */
export const shouldPlaceAgain = (status, attempt) => status === TOO_LOADED_EXIT && attempt === 1;

const minutes = (ms) => `${(ms / 60000).toFixed(1)} min`;

/**
 * Runs the suite and resolves to one exit status for every part. `jobs` collects each started job's
 * id, so a caller stopping the run can stop them too. A part that stops as too loaded stops the other,
 * and the run's status is {@link TOO_LOADED_EXIT}. `launch` and `kill` stand in for onto in tests.
 */
export const runSuite = async ({ tree, base, scope, ontoArgs, say, jobs = [], onLine: heard, launch = ontoWhenFree, kill = killJob }) => {
  // One half aborting on a repeated failure stops the other too: the run's answer is already in.
  const onLine = (part) => (line) => {
    heard?.(line, part);
    if (line.startsWith('fleet-abort:')) {
      const why = line.slice('fleet-abort:'.length).split(',')[0].trim();
      jobs.forEach((id) => kill(id, why));
    }
  };
  const placed = new Map();
  let tooLoaded;
  const stopOthers = (id, part) => {
    if (tooLoaded && part !== tooLoaded) kill(id, `the ${tooLoaded} part found its node too loaded`);
  };
  const onJob = (part) => (job) => {
    jobs.push(job.id);
    placed.set(job.id, part);
    say(`placed ${part} job ${job.id} on ${job.node}`);
    stopOthers(job.id, part);
  };
  const testArgs = ['test', '--dir', tree, '--ref', base];
  if (!wantsSplit(runLine(tree), ontoArgs)) {
    say('launching 1 job');
    return launch([...testArgs, '--scope', scope, ...ontoArgs], { say, onJob: onJob('suite'), onLine: onLine('suite') });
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
    if (status === TOO_LOADED_EXIT && !tooLoaded) {
      tooLoaded = part;
      placed.forEach((of, id) => stopOthers(id, of));
    }
    return status;
  }));
  if (tooLoaded) return TOO_LOADED_EXIT;
  return results.find((s) => s !== 0) ?? 0;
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

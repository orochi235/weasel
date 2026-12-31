import type { ArrangedPose } from 'core/ops/arrange';
import type { RecorderEnv } from '../undoRecording/recorder';

function sealAll(env: RecorderEnv): void {
  env.engine.seal();
  env.journal()?.seal();
}

/** Write the poses a settle decided, keeping each in `settled`. */
export function writeSettled(env: Pick<RecorderEnv, 'writePose'>, poses: readonly ArrangedPose[], settled: ArrangedPose[]): void {
  for (const p of poses) {
    settled.push(p);
    env.writePose(p.id, p.to);
  }
}

/** `Recorder.untracked`. Its arrivals settle in a window of its own, nested over an enclosing edit's, so what it
 *  arranges is settled here, unrecorded, and a throw leaves the enclosing window as it was. `hold` takes what it
 *  settled, to report once an enclosing batch lands, and answers false to have it reported now. */
export function runUntracked<T>(
  env: RecorderEnv, fn: () => T, hold: (moves: ArrangedPose[]) => boolean, commit?: (result: T) => void,
): T {
  const { notifier, mode, log, arrivals } = env;
  const versionBefore = notifier.version();
  const enclosing = arrivals.nest();
  const ownsArrivals = enclosing !== null || arrivals.open(true);
  const settled = ownsArrivals ? [] as ArrangedPose[] : null;
  let landed = false;
  let result: T;
  return notifier.deferred(() => mode.during('untracked', () => {
    result = log.atomically(() => {
      const out = fn();
      if (settled !== null) writeSettled(env, arrivals.settle(), settled);
      return out;
    }, () => false);
    landed = true;
    return result;
  }), () => {
    if (enclosing !== null) arrivals.unnest(enclosing, landed);
    else if (ownsArrivals) arrivals.abandon();
    if (landed) commit?.(result);
    if (landed && notifier.version() !== versionBefore) sealAll(env);
    if (landed && settled !== null && !hold(settled)) arrivals.emitReflow(settled);
  });
}

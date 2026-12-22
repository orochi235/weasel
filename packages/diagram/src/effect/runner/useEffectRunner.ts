import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ClockHandle } from '@weasel-js/clock';
import { useVisibleRaf, type VisibleRafOptions } from '@weasel-js/react';
import { createEffectRunner, type EffectRunner, type EffectRunnerOptions, type EffectRunnerState } from './runner';

/** Options for `useEffectRunner`: the runner's, which it follows as they
 *  change, and how its play loop is gated and clocked. */
export interface UseEffectRunnerOptions extends EffectRunnerOptions, Pick<VisibleRafOptions, 'target' | 'requestFrame' | 'cancelFrame'> {
  /** A clock to play on instead of a frame loop of its own: the play time is
   *  its `elapsed`, so its rate, seeks and visibility gate move the runner,
   *  and its host's `useClockLoop` syncs it. The runner plays while the clock
   *  does, `play` and `pause` set the clock's rate, and `reset` and `seek`
   *  move the clock to their time (a clock that is not seekable only back to
   *  its start). `target`,
   *  `requestFrame` and `cancelFrame` then go unused. */
  clock?: ClockHandle;
}

/** What `useEffectRunner` returns: the runner's state, and the runner to drive. */
export interface EffectRunnerHandle extends EffectRunnerState {
  runner: EffectRunner;
}

/** Keeps `runner` and `clock` together both ways, and returns what undoes that. The clock's play state
 *  and time move the runner, but only a time the clock has moved to since the bridge last applied one:
 *  a frame that changed only the rate leaves a step's run alone. A play state, or a time the runner
 *  moves to by itself (a `reset`, a `seek`), moves the clock; one that is not seekable can only go
 *  back to its start, and otherwise moves the runner back to the clock. */
function bridgeClock(runner: EffectRunner, clock: ClockHandle): () => void {
  const c = clock.clock;
  let applied = c.elapsed / 1000;
  const follow = () => {
    if (c.rate !== 0) runner.play();
    else runner.pause();
  };
  const toRunner = (seconds: number) => {
    applied = seconds;
    runner.seek(seconds);
  };
  const toClock = (seconds: number) => {
    if (c.seekable) c.seek(seconds * 1000);
    else if (seconds === 0) clock.reset();
    if (c.rate !== 0 && !runner.state.playing) c.rate = 0;
    if (c.elapsed / 1000 === seconds) applied = seconds;
    else toRunner(c.elapsed / 1000);
  };
  follow();
  if (runner.state.time !== applied) runner.seek(applied);
  const offClock = c.subscribe(follow);
  const offFrame = clock.onFrame((elapsed) => {
    if (elapsed / 1000 !== applied) toRunner(elapsed / 1000);
  });
  const offRunner = runner.subscribe(() => {
    const { playing, time } = runner.state;
    if (playing !== (c.rate !== 0)) c.rate = playing ? c.speed : 0;
    if (time !== applied) toClock(time);
  });
  return () => { offClock(); offFrame(); offRunner(); };
}

/**
 * A runner for the life of the component. While it plays, every visible frame
 * advances its clock by the time since the last and starts a run once the last
 * has finished; time spent hidden does not count. Each run it hands back is
 * taken as drawn after the render that shows it, so the previews of the runs
 * before it are closed then. Given a `clock`, it plays on that instead.
 */
export function useEffectRunner(opts: UseEffectRunnerOptions): EffectRunnerHandle {
  const { pipeline, sources, evaluators, kinds, previews, previewSize, target, requestFrame, cancelFrame, clock } = opts;
  const [runner] = useState(() => createEffectRunner(opts));
  useEffect(() => { runner.setPipeline(pipeline); }, [runner, pipeline]);
  useEffect(() => { runner.setSources(sources); }, [runner, sources]);
  useEffect(() => { runner.setOptions({ evaluators, kinds, previews, previewSize }); }, [runner, evaluators, kinds, previews, previewSize]);
  const state = useSyncExternalStore(runner.subscribe, () => runner.state);

  const last = useRef<number | null>(null);
  const loop = useVisibleRaf((now, self) => {
    if (!runner.state.playing) return;
    runner.advance(last.current === null ? 0 : (now - last.current) / 1000);
    last.current = now;
    self.request();
  }, {
    ...(target !== undefined ? { target } : {}),
    ...(requestFrame !== undefined ? { requestFrame } : {}),
    ...(cancelFrame !== undefined ? { cancelFrame } : {}),
    onResume: () => { last.current = null; },
  });
  useEffect(() => {
    last.current = null;
    if (state.playing && clock === undefined) loop.request();
    else loop.cancel();
  }, [state.playing, loop, clock]);

  useEffect(() => (clock === undefined ? undefined : bridgeClock(runner, clock)), [runner, clock]);

  useEffect(() => { runner.drawn(state.run); }, [runner, state.run]);
  useEffect(() => () => runner.dispose(), [runner]);
  return { ...state, runner };
}

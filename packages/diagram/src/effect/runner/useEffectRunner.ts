import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ClockHandle } from '@weasel-js/clock';
import { useVisibleRaf, type VisibleRafOptions } from '@weasel-js/react';
import {
  clockSeamOf, createEffectRunner, type EffectRunner, type EffectRunnerOptions, type EffectRunnerState, type TimeOwner,
} from './runner';

/** Options for `useEffectRunner`: the runner's, which it follows as they
 *  change, and how its play loop is gated and clocked. */
export interface UseEffectRunnerOptions extends EffectRunnerOptions, Pick<VisibleRafOptions, 'target' | 'requestFrame' | 'cancelFrame'> {
  /** A clock to play on instead of a frame loop of its own. It owns the play time and play state: the time is its
   *  `elapsed`, so its rate, seeks and visibility gate move the runner, and its host's `useClockLoop` syncs it. The
   *  runner plays while the clock does, and `play` and `pause` set the clock's rate. `seek` moves the clock first
   *  and runs at the time it accepted, clamped to its run; a clock that is not seekable goes only back to its start,
   *  and elsewhere the run is at the time it holds. `reset` sends the clock back to its start (0 for a seekable
   *  one) and pauses it, and the runner rests there with no run. Unmounting leaves the clock as it is. `target`,
   *  `requestFrame` and `cancelFrame` then go unused. */
  clock?: ClockHandle;
}

/** What `useEffectRunner` returns: the runner's state, and the runner to drive. */
export interface EffectRunnerHandle extends EffectRunnerState {
  runner: EffectRunner;
}

/** Makes `clock` the owner of `runner`'s play time and play state while attached, and returns what detaches it. The
 *  runner routes `play`, `pause`, `seek` and `reset` to the clock and takes back where it went; the clock's own
 *  changes reach the runner as a play state, and as a time only where the clock has moved since the bridge last
 *  took one, so a frame that changed only the rate leaves a step's run alone. Detaching leaves the clock as it is. */
function bridgeClock(runner: EffectRunner, clock: ClockHandle): () => void {
  const c = clock.clock;
  const seam = clockSeamOf(runner);
  let applied = c.elapsed / 1000;
  let muted = false;
  const quietly = (move: () => void) => {
    muted = true;
    try { move(); } finally { muted = false; }
  };
  const owner: TimeOwner = {
    get playing() { return c.rate !== 0; },
    play() { if (c.rate === 0) c.rate = c.speed; },
    pause() { if (c.rate !== 0) c.rate = 0; },
    seek(seconds) {
      if (c.seekable) c.seek(seconds * 1000);
      // One that is not seekable goes only back to its start, keeping its play state; elsewhere it stays put.
      else if (seconds === 0) {
        quietly(() => {
          const rate = c.rate;
          clock.reset();
          c.rate = rate;
        });
      }
      applied = c.elapsed / 1000;
      return applied;
    },
    reset() {
      quietly(() => {
        if (c.seekable) c.seek(0);
        else clock.reset();
        c.rate = 0;
      });
      applied = c.elapsed / 1000;
      return applied;
    },
  };
  const follow = () => { if (!muted) seam.place({ playing: c.rate !== 0 }); };
  seam.attach(owner);
  follow();
  if (runner.state.time !== applied) seam.follow(applied);
  const offClock = c.subscribe(follow);
  const offFrame = clock.onFrame((elapsed) => {
    if (elapsed / 1000 === applied) return;
    applied = elapsed / 1000;
    seam.follow(applied);
  });
  return () => { offClock(); offFrame(); seam.attach(null); };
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

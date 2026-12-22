import { fakeTimers } from './fakeTimers';
import { flush, PASS_MS } from './harnessClock';
import { createAudioEngine } from '../createAudioEngine';
import type { AudioEngineOptions } from '../types';
import { createFakeAudioContext } from './fakeAudioContext';
import { createFakeProcessor, type FakeProcessor } from './fakeProcessor';
import { installFakeWorklet } from './fakeWorklet';

/** Which a browser runs first once a stall ends: the port's messages or the timer's scheduler pass. It promises neither. */
export type CatchUp = 'messages first' | 'pass first';

/** An engine with worklet voices and the real mixer on the far side of the port, where the audio clock can move while
 *  the main thread does nothing. One bus's processor is run: the first made. Call `restore` when done. */
export async function workletHarness(
  over: Omit<AudioEngineOptions, 'context' | 'setTimer' | 'clearTimer' | 'synthVoices'>,
) {
  const ctx = createFakeAudioContext();
  const worklet = installFakeWorklet(ctx);
  const timers = fakeTimers();
  const engine = await (async () => {
    try {
      const engine = createAudioEngine({
        ...over,
        context: ctx as never,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        synthVoices: 'worklet',
      });
      worklet._load();
      await engine.unlock();
      return engine;
    } catch (error) {
      worklet.restore();
      throw error;
    }
  })();
  let processor: FakeProcessor | null = null;
  /** The audio clock moves and the processor renders; the main thread does nothing. */
  const stall = (ms: number) => {
    for (let t = 0; t < ms; t += PASS_MS) {
      if (!processor && worklet.nodes[0]) processor = createFakeProcessor(ctx, worklet.nodes[0]);
      ctx._advance(Math.min(PASS_MS, ms - t));
      processor?.render();
    }
  };
  /** The main thread runs again: what was posted to it, and one pass. */
  const wake = async (order: CatchUp = 'messages first') => {
    if (order === 'messages first') processor?.deliver();
    await flush();
    timers.fire();
    await flush();
    processor?.deliver();
    await flush();
  };
  const run = async (ms: number) => {
    await flush();
    for (let t = 0; t < ms; t += PASS_MS) {
      stall(Math.min(PASS_MS, ms - t));
      await wake();
    }
  };
  return {
    ctx, engine, stall, wake, run, flush,
    node: () => worklet.nodes[0],
    processor: () => processor!,
    restore: () => worklet.restore(),
  };
}

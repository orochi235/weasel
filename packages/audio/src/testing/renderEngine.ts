import { createAudioEngine, type AudioEngine } from '@weasel-js/audio';
import type { AudioEngineOptions } from '../types';

/** A centered voice leaves a stereo panner at this gain per channel. */
export const CENTER_GAIN = Math.SQRT1_2;

/**
 * Render whatever `play` books on a real engine, through an
 * `OfflineAudioContext`, and return the left channel. Browser only.
 *
 * An offline context reports 'suspended' until it renders, and the engine drops
 * a voice played on a context that is not running, so the context is made to
 * report 'running' from the start. Voices at `when: 0` are booked at the end of
 * the calling task, which is why rendering waits a task after `play` settles.
 */
export async function renderEngine(
  seconds: number,
  play: (engine: AudioEngine) => void,
  rate = 48000,
  opts: Omit<AudioEngineOptions, 'context' | 'setTimer' | 'clearTimer'> = {},
): Promise<Float32Array> {
  return (await renderEngineStereo(seconds, play, rate, opts))[0];
}

/** An offline render pauses only on a render quantum's boundary. */
const QUANTUM = 128;

/** `renderEngine`, both channels. With worklet voices it waits for the
 *  processor to load, and holds the render at its first frame until the
 *  processor has had its messages: an offline render does not wait for them.
 *  `later.run` is called with the render paused at `later.at` seconds, which
 *  must fall inside the render; with worklet voices, a `later.at` inside the
 *  first render quantum runs during that first hold, since a render cannot
 *  pause twice in one quantum. The render stays paused until `later.run` settles. */
export async function renderEngineStereo(
  seconds: number,
  play: (engine: AudioEngine) => void,
  rate = 48000,
  opts: Omit<AudioEngineOptions, 'context' | 'setTimer' | 'clearTimer'> = {},
  later?: { at: number; run: (engine: AudioEngine) => void },
): Promise<[Float32Array, Float32Array]> {
  const frames = Math.round(seconds * rate);
  const duration = frames / rate;
  if (later && !(later.at >= 0 && later.at < duration)) {
    throw new RangeError(`renderEngineStereo: later.at must fall inside the ${duration} s render (got ${later.at})`);
  }
  const ctx = new OfflineAudioContext(2, frames, rate);
  Object.defineProperty(ctx, 'state', { configurable: true, get: () => 'running' });
  const engine = createAudioEngine({
    ...opts,
    context: ctx as unknown as AudioContext,
    setTimer: (cb, ms) => setTimeout(cb, ms),
    clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  });
  try {
    return await render(ctx, engine, play, later, opts.synthVoices === 'worklet');
  } finally {
    engine.dispose();
  }
}

/** Book `play` on `engine`, render `ctx`, and return both channels; rejects with `later.run`'s error, if it threw,
 *  once the render has finished. */
async function render(
  ctx: OfflineAudioContext,
  engine: AudioEngine,
  play: (engine: AudioEngine) => void,
  later: { at: number; run: (engine: AudioEngine) => void } | undefined,
  worklet: boolean,
): Promise<[Float32Array, Float32Array]> {
  const rate = ctx.sampleRate;
  if (worklet) await engine.unlock();
  await play(engine);
  await new Promise((r) => setTimeout(r, 0));
  const pause = async (): Promise<void> => {
    await new Promise((r) => setTimeout(r, 50));
    await ctx.resume();
  };
  const atHold = later !== undefined && worklet && later.at * rate < QUANTUM;
  // Held rather than `void`ed: a pause that fails fails the render with it.
  const laterDone = later && !atHold
    ? ctx.suspend(later.at).then(async () => {
      // Resumed even when `run` throws, or the render never finishes and its error never arrives.
      try { await later.run(engine); } finally { await pause(); }
    })
      .then(() => null, (error: unknown) => ({ error }))
    : null;
  let out: AudioBuffer;
  let failed: { error: unknown } | null = null;
  if (worklet) {
    const held = ctx.suspend(0);
    const rendering = ctx.startRendering();
    await held;
    try {
      if (atHold) await later.run(engine);
    } catch (error) {
      failed = { error };
    }
    await pause();
    out = await rendering;
  } else {
    out = await ctx.startRendering();
  }
  failed ??= await laterDone;
  if (failed) throw failed.error;
  return [out.getChannelData(0), out.getChannelData(1)];
}

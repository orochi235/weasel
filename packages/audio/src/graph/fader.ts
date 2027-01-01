import { afterRamp, type Timers } from '../audioTime';
import { initParam, writeParam } from '../param';

export interface GainPoint {
  readonly at: number;
  readonly value: number;
}

export interface Fader {
  readonly gain: GainNode;
  /** Ramp to 1 over `ms` from `now` (the context's time by default), then call `done`, unless a close or
   *  cut comes first. */
  open(ms: number, done?: () => void, now?: number): void;
  /** Follow an anchored piecewise-linear opening through its final point. */
  openAlong(points: readonly GainPoint[]): void;
  /** An open's ramp is still in flight. */
  opening(): boolean;
  /** Ramp to 0 over `ms` from `now` (the context's time by default), then disconnect both ends and call
   *  `done`. A close already under way keeps its length and start, and each distinct `done` runs once when
   *  it lands. Pass the same `now` to an open and a close that crossfade, so both ramp on the same frames. */
  close(ms: number, done?: () => void, now?: number, fromValue?: number): void;
  /** Disconnect now, canceling any pending close. */
  cut(): void;
}

/** A gain from `from` to `to`, starting silent: the unit every graph edit fades through. */
export function createFader(
  ctx: BaseAudioContext,
  timers: Timers,
  from: AudioNode,
  to: AudioNode,
): Fader {
  const gain = ctx.createGain();
  initParam(ctx, gain.gain, 0);
  from.connect(gain);
  try {
    gain.connect(to);
  } catch (error) {
    from.disconnect(gain);
    throw error;
  }

  let cancel: (() => void) | null = null;
  let cancelOpen: (() => void) | null = null;
  let closing = false;
  let closed = false;
  let cutDone = false;
  const dones = new Set<() => void>();

  const stopOpening = (): void => {
    cancelOpen?.();
    cancelOpen = null;
  };
  const cut = (): void => {
    stopOpening();
    cancel?.();
    cancel = null;
    if (cutDone) return;
    cutDone = true;
    try { from.disconnect(gain); } catch { /* already disconnected by the source */ }
    gain.disconnect();
  };

  const trackOpen = (at: number, done?: () => void): void => {
    stopOpening();
    let pending = true;
    const c = afterRamp(ctx, timers, at, () => {
      pending = false;
      cancelOpen = null;
      done?.();
    });
    if (pending) cancelOpen = c;
  };

  return {
    gain,
    open(ms, done, now = ctx.currentTime) {
      writeParam(ctx, gain.gain, 1, ms, now);
      trackOpen(now + ms / 1000, done);
    },
    openAlong(points) {
      const [first, ...rest] = points;
      writeParam(ctx, gain.gain, first.value, 0, first.at);
      for (const { at, value } of rest) gain.gain.linearRampToValueAtTime(value, at);
      trackOpen(points.at(-1)!.at);
    },
    opening: () => cancelOpen !== null,
    close(ms, done, now = ctx.currentTime, fromValue) {
      if (closed) done?.();
      if (closed || cutDone) return;
      if (done) dones.add(done);
      if (closing) return;
      closing = true;
      stopOpening();
      const length = ctx.state === 'running' ? ms : 0;
      if (fromValue === undefined || length === 0) writeParam(ctx, gain.gain, 0, length, now);
      else {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(fromValue, now);
        gain.gain.linearRampToValueAtTime(0, now + length / 1000);
      }
      cancel = afterRamp(ctx, timers, now + length / 1000, () => {
        cancel = null;
        cut();
        closed = true;
        const all = [...dones];
        dones.clear();
        for (const d of all) d();
      });
    },
    cut,
  };
}

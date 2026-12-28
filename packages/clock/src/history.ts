/**
 * The history a clock with a mix keeps, and the blits transport that keeps it.
 */
import { transport as createTransport, type Transport } from '@msb235/blits';
import { createHistory } from '@weasel-js/history';
import { passesOf } from './place';
import type { Run } from './run';
import type { ClockedMix, ClockSpec } from './types';
import { checkKeepEvery } from './validate';

/** Seeks the transport to `to`, or as far back as its history reaches. Under history a seek back restores the rate
 *  and ramp it had then, so the clock's are put back. */
export function seekTransport(run: Pick<Run, 't'>, to: number): void {
  const t = run.t;
  const at = Math.max(to, t.horizon);
  if (Object.is(at, t.now)) return;
  if (at > t.now || t.history === undefined) {
    t.seek(at);
    return;
  }
  const rate = t.rate;
  const ramp = t.ramping;
  t.seek(at);
  t.ramp(rate, 0);
  if (ramp) t.ramp(ramp.to, ramp.left);
}

/** The ms of history a clock with a mix keeps: `keep`, else the run when it ends, else two passes, else a minute. */
export function keepFor(spec: ClockSpec, span: number, duration: number): number {
  if (spec.keep !== undefined) return spec.keep;
  if (Number.isFinite(span)) return span;
  return Number.isFinite(duration) ? 2 * duration : 60_000;
}

/** The ms of history a clock opened from `spec` keeps for its `mix`: its `keep`, else the default for its run. */
export function historyKept(spec: ClockSpec): number {
  const duration = spec.duration ?? Number.POSITIVE_INFINITY;
  return keepFor(spec, duration * passesOf(spec.loop ?? false), duration);
}

/** Whether `mix` moves with `t`, which stands at 0 with history reaching back `keep` ms: a mix on a fresh transport
 *  of its own stands at 0 too, so `t` is moved a step inside what it keeps, read, and put back. A `ClockedMix` need
 *  not be a blits `Mix` itself, only follow one, so its time is what is asked rather than the transport's members. */
function follows(t: Transport, mix: ClockedMix, keep: number): boolean {
  t.seek(Math.min(1, keep / 2));
  const moved = t.now > 0 && Object.is(mix.now, t.now);
  t.seek(0);
  return moved && Object.is(mix.now, t.now);
}

/** The transport `spec`'s clock runs on, standing at 0, and the mix it makes there. */
export function openTransport(spec: ClockSpec, keep: number) {
  // A transport with no mix seeks and runs back as a clock alone. One with a mix seeks it by restoring, which needs
  // history with a tape reaching back `keep` ms; `jump` keeps a seek ahead from moving the rate or a ramp.
  if (spec.keepEvery !== undefined) checkKeepEvery(spec.keepEvery);
  const every = spec.keepEvery === undefined ? {} : { every: spec.keepEvery };
  const catchUp = spec.catchUp === undefined ? {} : { catchUp: spec.catchUp };
  const t = createTransport(
    spec.mix ? { history: { ms: keep, ...every, tape: createHistory }, seek: 'jump', ...catchUp } : {},
  );
  const mix = spec.mix?.(t) ?? null;
  // Nothing seeks to before the first sync: the run's 0 is that sync's time.
  t.sync(0);
  t.rebase();
  if (mix && !follows(t, mix, keep)) throw new Error('ClockSpec.mix makes its mix on the transport it is given');
  return { t, mix };
}

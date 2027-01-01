import type { GainPoint } from './fader';
import type { Timers } from '../audioTime';
import { createRun } from './run';
import type { GraphNodeDef } from './types';
import { attachFaders, releaseOutgoing, runEach, type NodeWrapper, type Outgoing } from './wrapper';

export interface ReplaceHooks {
  start(): void;
  /** Retire edges into dropped ports and return their cleanup. */
  retirePorts(ports: readonly string[]): (() => void) | undefined;
  /** Called when the old def has faded out and been disposed, to wake `settled`. */
  onSettle(): void;
}

/** Open against the sum of outgoing ramps, whose slopes change only at their deadlines. */
function openingAgainst(outgoing: ReadonlySet<Outgoing>, now: number): GainPoint[] {
  const slopes = new Map<number, number>();
  let value = 1;
  let slope = 0;
  for (const { fade } of outgoing) {
    if (fade.end <= now || fade.from === 0) continue;
    const rate = fade.from / (fade.end - fade.start);
    value -= rate * (fade.end - now);
    slope += rate;
    slopes.set(fade.end, (slopes.get(fade.end) ?? 0) + rate);
  }
  const points: GainPoint[] = [{ at: now, value: Math.max(0, value) }];
  let previous = now;
  for (const at of [...slopes.keys()].sort((a, b) => a - b)) {
    value += slope * (at - previous);
    slope -= slopes.get(at)!;
    points.push({ at, value: Math.min(1, Math.max(0, value)) });
    previous = at;
  }
  if (points.length > 1) points[points.length - 1] = { at: previous, value: 1 };
  return points;
}

/**
 * Crossfade `w` from its def to `next` over `ms`, keeping its stable `ins`,
 * `out`, edges and taps. Each def's signal is faded once, at its output: the old
 * def's output fader closes while its input faders stay open, and `next`'s input
 * faders open at once behind an output fader that opens over `ms`, so two
 * unity-gain defs sum to unity throughout. A def still fading in from an earlier
 * replace closes from wherever its output fade got to. Every new fader is built
 * before `w` changes, so a def that cannot be wired in leaves `w` as it was.
 * A hook of the old def that throws as it leaves does not keep `next` from starting.
 */
export function replaceDef(
  ctx: BaseAudioContext,
  timers: Timers,
  w: NodeWrapper,
  next: GraphNodeDef,
  ms: number,
  hooks: ReplaceHooks,
): void {
  const { ins, inFaders, outFader } = attachFaders(ctx, timers, w.id, next, w.ins, w.out);

  // Read the clock once for every gain that participates in the crossfade.
  const now = ctx.currentTime;
  const oldOut = w.outFader;
  const from = oldOut.gain.gain.value;
  const fade = { from, start: now, end: now + ms / 1000 };
  const old: Outgoing = { run: w.run, faders: [...w.inFaders.values(), oldOut], fade };
  w.outgoing.add(old);

  const dropped = [...w.ins.keys()].filter((port) => !ins.has(port));
  for (const port of dropped) {
    w.ins.delete(port);
    w.inFaders.delete(port);
  }
  for (const [port, gain] of ins) {
    w.ins.set(port, gain);
    w.inFaders.set(port, inFaders.get(port)!);
  }
  w.outFader = outFader;
  for (const f of inFaders.values()) f.open(0, undefined, now);
  if (w.outgoing.size === 1) outFader.open(ms, undefined, now);
  else outFader.openAlong(openingAgainst(w.outgoing, now));
  w.run = createRun(next);

  // Every close and the start are tried whatever a hook run along the way throws, then the first error is rethrown:
  // at a zero fade a close runs its cleanup at once, and it must not leave `next` silent.
  runEach([
    () => { old.cutEdges = hooks.retirePorts(dropped); },
    // The old def's input faders are cut with the rest once its output has closed.
    () => oldOut.close(ms, () => {
      if (!w.outgoing.has(old)) return;
      try {
        releaseOutgoing(w, old, ctx.currentTime);
      } finally {
        hooks.onSettle();
      }
    }, now, from),
    hooks.start,
  ], (step) => step());
}

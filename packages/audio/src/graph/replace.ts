import type { Timers } from '../audioTime';
import { claim } from './claims';
import { createRun } from './run';
import type { GraphNodeDef } from './types';
import { buildFaders, releaseOutgoing, runEach, startWrapper, type NodeWrapper, type Outgoing } from './wrapper';

export interface ReplaceHooks {
  /** Close every edge into any of `ports`, which `w` has just dropped. */
  closePorts(ports: readonly string[]): void;
  /** Called when the old def has faded out and been disposed, to wake `settled`. */
  onSettle(): void;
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
  playing: boolean,
  hooks: ReplaceHooks,
): void {
  const { ins, inFaders, outFader } = buildFaders(ctx, timers, next, w.ins, w.out);
  claim(next);

  const old: Outgoing = { run: w.run, faders: [...w.inFaders.values(), w.outFader] };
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
  const oldOut = w.outFader;
  w.outFader = outFader;
  // One clock reading for both sides of the crossfade: read apart, the clock can cross a render
  // quantum between them, and the two faders would sum below unity for most of the fade.
  const now = ctx.currentTime;
  for (const f of inFaders.values()) f.open(0, undefined, now);
  outFader.open(ms, undefined, now);
  w.run = createRun(next);

  // Every close and the start are tried whatever a hook run along the way throws, then the first error is rethrown:
  // at a zero fade a close runs its cleanup at once, and it must not leave `next` silent.
  runEach([
    () => hooks.closePorts(dropped),
    // The old def's input faders are cut with the rest once its output has closed.
    () => oldOut.close(ms, () => {
      if (!w.outgoing.has(old)) return;
      try {
        releaseOutgoing(w, old, ctx.currentTime);
      } finally {
        hooks.onSettle();
      }
    }, now),
    () => { if (playing) startWrapper(w, ctx.currentTime); },
  ], (step) => step());
}

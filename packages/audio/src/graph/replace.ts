import type { Timers } from '../audioTime';
import { claim } from './claims';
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
 * `out`, edges and taps. The old def keeps its input and output faders, which
 * close; `next` gets fresh ones, which open. A def still fading in from an
 * earlier replace closes from wherever its fade got to. Every new fader is built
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
  const made = [...inFaders.values(), outFader];
  claim(next);

  const old: Outgoing = {
    def: w.def,
    faders: [...w.inFaders.values(), w.outFader],
    running: w.running,
  };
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
  for (const f of made) f.open(ms);
  w.def = next;
  w.running = false;
  w.failed = false;

  // Every close and the start are tried whatever a hook run along the way throws, then the first error is rethrown:
  // at a zero fade a close runs its cleanup at once, and it must not leave `next` silent.
  let open = old.faders.length;
  runEach([
    () => hooks.closePorts(dropped),
    () => runEach(old.faders, (f) => {
      f.close(ms, () => {
        open -= 1;
        if (open > 0 || !w.outgoing.has(old)) return;
        try {
          releaseOutgoing(w, old, ctx.currentTime);
        } finally {
          hooks.onSettle();
        }
      });
    }),
    () => { if (playing) startWrapper(w, ctx.currentTime); },
  ], (step) => step());
}

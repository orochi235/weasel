import type { Timers } from '../audioTime';
import { claim } from './claims';
import { createFader, type Fader } from './fader';
import type { GraphNodeDef } from './types';
import { releaseOutgoing, runEach, startWrapper, type NodeWrapper, type Outgoing } from './wrapper';

export interface ReplaceHooks {
  /** Close every edge into `w.ins.get(port)`; called before the port is dropped. */
  closePort(port: string): void;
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
  const ins = new Map<string, GainNode>();
  const inFaders = new Map<string, Fader>();
  const made: Fader[] = [];
  let outFader: Fader;
  try {
    for (const port of Object.keys(next.inputs)) {
      const gain = w.ins.get(port) ?? ctx.createGain();
      ins.set(port, gain);
      const f = createFader(ctx, timers, gain, next.inputs[port]);
      made.push(f);
      inFaders.set(port, f);
    }
    outFader = createFader(ctx, timers, next.output, w.out);
    made.push(outFader);
  } catch (error) {
    for (const f of made) f.cut();
    throw error;
  }
  claim(next);

  const old: Outgoing = {
    def: w.def,
    faders: [...w.inFaders.values(), w.outFader],
    running: w.running,
  };
  w.outgoing.add(old);

  for (const port of [...w.ins.keys()]) {
    if (ins.has(port)) continue;
    hooks.closePort(port);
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

  let open = old.faders.length;
  runEach([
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

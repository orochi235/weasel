import { createAnalyserTap, type AnalyserTap, type AnalyserTapOptions } from '../analyser';
import type { Timers } from '../audioTime';
import { claim, unclaim } from './claims';
import { createFader, type Fader } from './fader';
import type { GraphNodeDef } from './types';

/**
 * One node of the graph. Edges attach only to the stable `ins` and `out`, and
 * the def sits between them behind faders, so a def can be crossfaded out for
 * another without touching a single edge or tap.
 */
export interface NodeWrapper {
  readonly id: string;
  def: GraphNodeDef;
  /** One stable gain per input port; each feeds `def.inputs[port]` through `inFaders.get(port)`. */
  readonly ins: Map<string, GainNode>;
  readonly inFaders: Map<string, Fader>;
  /** The stable output, fed by `def.output` through `outFader`. */
  readonly out: GainNode;
  outFader: Fader;
  readonly taps: Set<AnalyserTap>;
  /** Whether `def.start` has run since the last `def.stop`. */
  running: boolean;
  /** Whether the last `def.start` threw, so a start while the graph plays tries it again. */
  failed: boolean;
  /** Defs a `replace` is fading out, each until its own faders close. */
  readonly outgoing: Set<Outgoing>;
}

/** A def on its way out of a wrapper, behind the faders that are closing it. */
export interface Outgoing {
  readonly def: GraphNodeDef;
  readonly faders: readonly Fader[];
  running: boolean;
}

export function createWrapper(
  ctx: BaseAudioContext,
  timers: Timers,
  id: string,
  def: GraphNodeDef,
): NodeWrapper {
  const ins = new Map<string, GainNode>();
  const inFaders = new Map<string, Fader>();
  for (const port of Object.keys(def.inputs)) {
    const gain = ctx.createGain();
    const fader = createFader(ctx, timers, gain, def.inputs[port]);
    ins.set(port, gain);
    inFaders.set(port, fader);
    fader.open(0);
  }
  const out = ctx.createGain();
  const outFader = createFader(ctx, timers, def.output, out);
  outFader.open(0);
  claim(def);
  return { id, def, ins, inFaders, out, outFader, taps: new Set(), running: false, failed: false, outgoing: new Set() };
}

export function tapWrapper(ctx: BaseAudioContext, w: NodeWrapper, opts?: AnalyserTapOptions): AnalyserTap {
  const inner = createAnalyserTap(ctx, w.out, opts);
  const t: AnalyserTap = {
    ...inner,
    dispose() {
      w.taps.delete(t);
      inner.dispose();
    },
  };
  w.taps.add(t);
  return t;
}

/** A def whose `start` throws is left not running, so a later start tries it again. */
export function startWrapper(w: NodeWrapper, when: number): void {
  const { def } = w;
  if (w.running || !def.start) return;
  let ended = false;
  w.failed = true;
  def.start(when, () => {
    ended = true;
    if (w.def === def) w.running = false;
  });
  w.failed = false;
  if (!ended) w.running = true;
}

/** Run `f` on each of `items`, every one tried even past one that throws; then rethrow the first error.
 *  A def's hooks are the caller's code, so one that throws must not strand the rest of a start or teardown. */
export function runEach<T>(items: Iterable<T>, f: (item: T) => void): void {
  let failed: { error: unknown } | null = null;
  for (const item of items) {
    try {
      f(item);
    } catch (error) {
      failed ??= { error };
    }
  }
  if (failed) throw failed.error;
}

/** Start each of `ws`, every one tried even past one that throws; then rethrow the first error. */
export function startAll(ws: readonly NodeWrapper[], when: number): void {
  runEach(ws, (w) => startWrapper(w, when));
}

/** Stops the def and any a `replace` is still fading out. */
export function stopWrapper(w: NodeWrapper, when: number): void {
  const running: { readonly def: GraphNodeDef; running: boolean }[] = [...w.outgoing].filter((o) => o.running);
  if (w.running) running.push(w);
  for (const r of running) r.running = false;
  runEach(running, (r) => r.def.stop?.(when));
}

/** Stop, cut and dispose a def leaving; cutting its faders cancels their closes. */
export function releaseOutgoing(w: NodeWrapper, o: Outgoing, when: number): void {
  w.outgoing.delete(o);
  const running = o.running;
  o.running = false;
  runEach([
    () => { if (running) o.def.stop?.(when); },
    () => { for (const f of o.faders) f.cut(); },
    () => o.def.dispose?.(),
    () => unclaim(o.def),
  ], (step) => step());
}

/** Tear down a wrapper whose edges are already cut. Its faders go before
 *  `def.dispose`, which may blanket-disconnect the nodes they are wired from. */
export function releaseWrapper(w: NodeWrapper, when: number): void {
  runEach([
    () => runEach([...w.outgoing], (o) => releaseOutgoing(w, o, when)),
    () => stopWrapper(w, when),
    () => {
      for (const f of w.inFaders.values()) f.cut();
      w.outFader.cut();
      for (const t of w.taps) t.dispose();
      w.taps.clear();
    },
    () => w.def.dispose?.(),
    () => unclaim(w.def),
  ], (step) => step());
}

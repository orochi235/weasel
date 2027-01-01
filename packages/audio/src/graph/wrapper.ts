import { createAnalyserTap, type AnalyserTap, type AnalyserTapOptions } from '../analyser';
import type { Timers } from '../audioTime';
import { endpointOwners } from '../endpointClaims';
import { checkAttach, checkFree, claim, endpointNodes, endpointsOf, nodeInUse, unclaim } from './claims';
import { createFader, type Fader } from './fader';
import { createRun, releaseRun, runEach, startRun, type Run } from './run';
import type { GraphNodeDef } from './types';

export { runEach } from './run';

/**
 * One node of the graph. Edges attach only to the stable `ins` and `out`, and
 * the def sits between them behind faders, so a def can be crossfaded out for
 * another without touching a single edge or tap.
 */
export interface NodeWrapper {
  readonly id: string;
  /** The live def and whether its source runs. */
  run: Run;
  /** One stable gain per input port; each feeds `run.def.inputs[port]` through `inFaders.get(port)`. */
  readonly ins: Map<string, GainNode>;
  readonly inFaders: Map<string, Fader>;
  /** The stable output, fed by `run.def.output` through `outFader`. */
  readonly out: GainNode;
  outFader: Fader;
  readonly taps: Set<AnalyserTap>;
  /** Defs a `replace` is fading out, each until its output fader closes. */
  readonly outgoing: Set<Outgoing>;
}

/** A def on its way out of a wrapper: its output fader is closing, and every one of `faders` is cut once it has.
 *  `run` is the record the wrapper held, moved here, not copied. */
export interface Outgoing {
  readonly run: Run;
  readonly faders: readonly Fader[];
  readonly fade: { readonly from: number; readonly start: number; readonly end: number };
  cutEdges?: () => void;
}

/** A def's faders: one per input port, from that port's stable gain into the def, and one from its output. */
export interface DefFaders {
  readonly ins: Map<string, GainNode>;
  readonly inFaders: Map<string, Fader>;
  readonly outFader: Fader;
}

/**
 * Build every fader `def` needs, from the port gains `ins` already has (a new gain for a port it lacks) and into
 * `out`. All or nothing: if any fails, the ones built are cut, the new gains disconnected, and the error rethrown,
 * so the caller changes nothing until this returns.
 */
function buildFaders(
  ctx: BaseAudioContext,
  timers: Timers,
  endpoints: ReturnType<typeof endpointsOf>,
  ins: ReadonlyMap<string, GainNode>,
  out: GainNode,
): DefFaders {
  const made: Fader[] = [];
  const fresh: GainNode[] = [];
  const nextIns = new Map<string, GainNode>();
  const inFaders = new Map<string, Fader>();
  try {
    for (const [port, input] of endpoints.inputs) {
      let gain = ins.get(port);
      if (!gain) {
        gain = ctx.createGain();
        fresh.push(gain);
      }
      nextIns.set(port, gain);
      const fader = createFader(ctx, timers, gain, input);
      made.push(fader);
      inFaders.set(port, fader);
    }
    return { ins: nextIns, inFaders, outFader: createFader(ctx, timers, endpoints.output, out) };
  } catch (error) {
    for (const f of made) f.cut();
    for (const g of fresh) g.disconnect();
    throw error;
  }
}

/** Claim a definition and restore its resources before publishing its wrapper. */
export function attachFaders(
  ctx: BaseAudioContext,
  timers: Timers,
  id: string,
  def: GraphNodeDef,
  ins: ReadonlyMap<string, GainNode>,
  out: GainNode,
): DefFaders {
  checkFree(id, def);
  const endpoints = endpointsOf(def);
  checkAttach(ctx, id, endpoints);
  for (const node of endpointNodes(endpoints)) {
    if (endpointOwners.has(node)) throw nodeInUse(id);
  }
  const faders = buildFaders(ctx, timers, endpoints, ins, out);
  claim(def, endpoints);
  try {
    def.attach?.();
    return faders;
  } catch (error) {
    runEach([
      () => { throw error; },
      () => runEach(faders.inFaders.values(), (f) => f.cut()),
      () => faders.outFader.cut(),
      () => def.dispose?.(),
      () => unclaim(def),
    ], (step) => step());
    throw error;
  }
}

export function createWrapper(
  ctx: BaseAudioContext,
  timers: Timers,
  id: string,
  def: GraphNodeDef,
): NodeWrapper {
  const out = ctx.createGain();
  const { ins, inFaders, outFader } = attachFaders(ctx, timers, id, def, new Map(), out);
  for (const f of inFaders.values()) f.open(0);
  outFader.open(0);
  return { id, run: createRun(def), ins, inFaders, out, outFader, taps: new Set(), outgoing: new Set() };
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

/** Start the live def's source; see `startRun`. */
export function startWrapper(w: NodeWrapper, when: number): void {
  startRun(w.run, when);
}

/** Stop, cut and dispose a def leaving; cutting its faders cancels their closes. */
export function releaseOutgoing(w: NodeWrapper, o: Outgoing, when: number): void {
  w.outgoing.delete(o);
  releaseRun(o.run, when, () => {
    runEach([
      () => runEach(o.faders, (f) => f.cut()),
      () => o.cutEdges?.(),
    ], (step) => step());
  });
}

/** Tear down a wrapper whose edges are already cut. Its faders go before
 *  `def.dispose`, which may blanket-disconnect the nodes they are wired from. */
export function releaseWrapper(w: NodeWrapper, when: number): void {
  runEach([
    () => runEach([...w.outgoing], (o) => releaseOutgoing(w, o, when)),
    () => releaseRun(w.run, when, () => {
      try {
        runEach([
          () => runEach(w.inFaders.values(), (f) => f.cut()),
          () => w.outFader.cut(),
          () => runEach(w.taps, (t) => t.dispose()),
        ], (step) => step());
      } finally {
        w.taps.clear();
      }
    }),
  ], (step) => step());
}

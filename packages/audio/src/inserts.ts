import { resolveTimers, type Timers } from './audioTime';
import { nextStep, type Step } from './insertPlan';
import { checkSpan } from './param';
import { createInsertPump } from './insertPump';
import { createInsertRoute } from './insertRoute';
import { runEach } from './graph/wrapper';
import { buildSlot, claimEndpoints, endpointsFree, retireSlot, writeBypass, type Slot } from './insertSlot';

/**
 * Anything with an input and an output node can sit in an insert slot: one of
 * the built-ins (`createFilterEffect` and the rest), or a pair of nodes of your
 * own — `{ input: shaper, output: shaper }` for a single node. Several nodes
 * between the two are fine too. An effect goes in one slot, once, and a node is
 * in one slot at a time: an effect whose input or output another slot still
 * holds, in any chain, is refused until that slot has left the graph.
 */
export interface InsertEffect {
  readonly input: AudioNode;
  readonly output: AudioNode;
  /** Reconnect resources released by `dispose` when wrapped as a graph node and attached. */
  attach?(): void;
  /** Called once the effect has left the graph after `remove()` or `clear()`. */
  dispose?(): void;
}

/** One effect's place in a bus's insert chain. Every edit is click-free: a
 *  bypass crossfades the slot's wet and dry, and a structural edit crossfades
 *  the old route into the new one. */
export interface InsertSlot {
  readonly effect: InsertEffect;
  /** Route around the effect (`true`) or back through it. Does nothing once the slot is removed: it leaves with the
   *  routing it had. */
  bypass(on: boolean): void;
  bypassed(): boolean;
  /** A fraction is truncated toward 0, then the index is clamped to the chain. Throws a `RangeError` on NaN. */
  moveTo(index: number): void;
  /** Take the effect out, then call its `dispose`. Idempotent. */
  remove(): void;
  /** Position in the chain, or -1 once removed. */
  index(): number;
}

/** Where `InsertChain.add` puts an effect, and whether it starts bypassed. */
export interface InsertAddOptions {
  /** Default: the end of the chain. A fraction is truncated toward 0, then clamped; throws a `RangeError` on NaN. */
  index?: number;
  /** Add it routed around, for a later `bypass(false)`. Default false. */
  bypassed?: boolean;
}

/**
 * A bus's ordered insert effects, between where voices connect and the bus's
 * fader. `slots()` is the chain as edited; the audio graph follows one
 * crossfade at a time, and `settled()` resolves once it has caught up.
 */
export interface InsertChain {
  /** Throws once the bus graph is disposed, on an effect already added, and on one whose input or output node a slot
   *  in any chain still holds. */
  add(effect: InsertEffect, opts?: InsertAddOptions): InsertSlot;
  slots(): InsertSlot[];
  clear(): void;
  settled(): Promise<void>;
}

/** Options for an insert chain: its crossfade length, and the timers it schedules with: both halves of a pair or
 *  neither (`setTimeout`'s), since half a pair throws a `TypeError`. */
export interface InsertChainOptions extends Partial<Timers> {
  /** Crossfade length for every edit, in ms. Default 15. */
  fadeMs?: number;
}

/** Every check {@link InsertChainOptions} takes, in one place, so a caller that must refuse them before wiring anything
 *  (`createBusGraph`) checks exactly what the chain would: throws a `RangeError` on a bad fade and a `TypeError` on
 *  half a timer pair, and returns the fade and timers resolved. */
export function resolveInsertOptions(opts: InsertChainOptions): { fadeMs: number; timers: Timers } {
  checkSpan('insert fade', opts.fadeMs);
  return { fadeMs: opts.fadeMs ?? 15, timers: resolveTimers(opts) };
}

/** A chain and the switch that takes every effect out at once, as `BusGraph.dispose` does. */
export interface OwnedInsertChain {
  chain: InsertChain;
  dispose(): void;
}

/** `index` truncated toward 0, as `splice` reads it, and clamped to `0..max`; NaN, which `splice` would read as 0,
 *  throws. Callers compare the result with a slot's place, so it is the index really used. */
function clampIndex(index: number, max: number): number {
  if (Number.isNaN(index)) throw new RangeError('@weasel-js/audio: an insert index is a number, not NaN');
  return Math.max(0, Math.min(Math.trunc(index), max));
}

// Across every chain: a slot's removal disposes its effect, which must not pull it out from under another chain.
const used = new WeakSet<InsertEffect>();

/**
 * Build an insert chain from `head` to `tail`, which start wired straight
 * through.
 *
 * A structural edit never swaps a connection instantly. A splice-in builds the
 * route through the new slot beside the old one and crossfades the two into
 * `next`; a splice-out does the reverse, so the effect's tail fades rather than
 * cuts. A move is a splice-out followed by a splice-in, never one rewire:
 * crossfading two orders at once would wire `b → c` and `c → b` together, and
 * Web Audio mutes a cycle with no delay in it.
 */
export function createInsertChain(
  ctx: BaseAudioContext,
  head: AudioNode,
  tail: AudioNode,
  opts: InsertChainOptions = {},
): OwnedInsertChain {
  const { fadeMs, timers } = resolveInsertOptions(opts);
  const order: Slot[] = [];
  let disposed = false;
  let moves = 0;

  const fade = (): number => (ctx.state === 'running' ? fadeMs : 0);
  const route = createInsertRoute(ctx, head, tail);
  // A move's mark lasts until the slot is taken out or spliced back in, or the graph matches the chain: a slot moved
  // away and back must not read as moved in a later edit.
  const next = (): Step | null => {
    const step = nextStep(order, route.live);
    if (!step) for (const s of order) s.moved = 0;
    return step;
  };
  const begin = (step: Step, ms: number): (() => void) => {
    step.slot.moved = 0;
    return route.begin(step, ms);
  };
  // The latest bypass crossfade among the slots the graph holds, or will: `settled()` waits for it.
  const heldUntil = (): number => {
    let at = -Infinity;
    for (const s of order) at = Math.max(at, s.bypassEnd);
    for (const s of route.live) at = Math.max(at, s.bypassEnd);
    return Math.max(at, route.leaving()?.bypassEnd ?? -Infinity);
  };
  const { pump, settled, recheck, stop } = createInsertPump(ctx, timers, fade, next, begin, heldUntil);

  const slotOf = (effect: InsertEffect, input: AudioNode, output: AudioNode, bypassed: boolean): Slot => {
    const s: Slot = {
      effect, input, output, bypassed, removed: false, moved: 0, nodes: null, bypassEnd: -Infinity, handle: null as never,
    };
    s.handle = {
      effect,
      bypass(on) {
        // A removed slot (or one a dispose took out) fades out with the signal it had: membership covers both.
        if (order.indexOf(s) < 0 || s.bypassed === on) return;
        s.bypassed = on;
        // The slot keeps where its crossfade ends; `settled()` waits for it, and stops waiting for one this erases.
        writeBypass(ctx, s, fade());
        recheck();
      },
      bypassed: () => s.bypassed,
      moveTo(index) {
        const from = order.indexOf(s);
        if (from < 0) return;
        const to = clampIndex(index, order.length - 1);
        if (to === from) return;
        moves += 1;
        // Only a slot the graph routes through has a place to leave; one not yet spliced in goes straight to its new one.
        if (route.live.includes(s)) s.moved = moves;
        order.splice(from, 1);
        order.splice(to, 0, s);
        pump();
      },
      remove() {
        const at = order.indexOf(s);
        if (at < 0) return;
        order.splice(at, 1);
        s.removed = true;
        // `nextStep` only finds a removed slot in the graph; one that is out of it has no later step to dispose it.
        // Its dispose hook is the caller's code: one that throws must not skip the pump.
        runEach([() => { if (!route.holds(s)) retireSlot(s); }, pump], (f) => f());
      },
      index: () => order.indexOf(s),
    };
    return s;
  };

  const chain: InsertChain = {
    add(effect, addOpts = {}) {
      if (disposed || used.has(effect)) {
        throw new Error(`@weasel-js/audio: ${disposed ? 'the insert chain is disposed' : 'that effect is already in an insert slot'}`);
      }
      // Read once: the slot names these two nodes from here to its retirement, whatever the object answers later.
      const { input, output } = effect;
      if (!endpointsFree(input, output)) {
        throw new Error('@weasel-js/audio: that effect\'s input or output node is already in an insert slot');
      }
      const at = clampIndex(addOpts.index ?? order.length, order.length);
      const s = slotOf(effect, input, output, addOpts.bypassed ?? false);
      // Wired before anything is committed: an effect that cannot be wired leaves the chain as it was.
      buildSlot(ctx, s);
      used.add(effect);
      claimEndpoints(s);
      order.splice(at, 0, s);
      pump();
      return s.handle;
    },
    slots: () => order.map((s) => s.handle),
    // Every slot is removed even past an effect whose dispose throws; then the first error is rethrown.
    clear() {
      runEach([...order], (s) => s.handle.remove());
    },
    settled,
  };
  return {
    chain,
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      // No fade: every slot, a leaving one included, goes at once.
      const held = route.drop();
      const gone = new Set([...held.live, ...order, ...(held.leaving ? [held.leaving] : [])]);
      order.length = 0;
      runEach(gone, retireSlot);
    },
  };
}

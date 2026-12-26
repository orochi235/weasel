import type { InsertEffect, InsertSlot } from './inserts';
import { writeParam } from './param';

/** One effect's place in an insert chain, with the gains that route it. */
export interface Slot {
  handle: InsertSlot;
  effect: InsertEffect;
  /** The effect's input and output as read once, at its add: a caller's effect object can be reassigned or answer
   *  through getters, and the free check, claim, wiring, teardown and release must all name the same two nodes. */
  readonly input: AudioNode;
  readonly output: AudioNode;
  bypassed: boolean;
  removed: boolean;
  /** Which of its chain's moves last moved it, rising; 0 if it has not moved since the graph last held it in place.
   *  A plan takes out only moved slots, the most recently moved first. Cleared when the slot leaves or rejoins the
   *  graph, and once the graph matches the chain. */
  moved: number;
  /** Built on first splice-in, kept across a move, torn down on removal. */
  nodes: { in: GainNode; out: GainNode; dry: GainNode; wet: GainNode } | null;
  /** Where its bypass crossfade ends, context seconds; `-Infinity` with none in flight. Written wherever its wet and
   *  dry are, and cleared when its nodes are torn down, so a ramp a step or a removal erased holds nothing. */
  bypassEnd: number;
}

// Across every chain: the nodes a slot routes through, held from its add until it is retired, since the nodes stay
// wired through a fade-out. One node in two slots would sum both routes' signals and feed both.
const held = new WeakSet<AudioNode>();

/** Whether neither node is held by a slot in any chain. */
export function endpointsFree(input: AudioNode, output: AudioNode): boolean {
  return !held.has(input) && !held.has(output);
}

/** Hold a slot's nodes until `retireSlot`. */
export function claimEndpoints(s: Slot): void {
  held.add(s.input);
  held.add(s.output);
}

/** Ramp a built slot's wet and dry to match its `bypassed` flag over `ms`. */
export function writeBypass(ctx: BaseAudioContext, s: Slot, ms: number): void {
  if (!s.nodes) return;
  // One clock reading for both sides and the end: two reads can straddle a render quantum.
  const now = ctx.currentTime;
  writeParam(ctx, s.nodes.wet.gain, s.bypassed ? 0 : 1, ms, now);
  writeParam(ctx, s.nodes.dry.gain, s.bypassed ? 1 : 0, ms, now);
  s.bypassEnd = ms > 0 ? now + ms / 1000 : -Infinity;
}

/** Wire a slot's own in, out, wet and dry around its effect, once. Throws, wiring nothing, on
 *  an effect whose nodes cannot be connected (one built on another context). */
export function buildSlot(ctx: BaseAudioContext, s: Slot): void {
  if (s.nodes) return;
  const n = {
    in: ctx.createGain(), out: ctx.createGain(), dry: ctx.createGain(), wet: ctx.createGain(),
  };
  s.nodes = n;
  try {
    n.in.connect(s.input);
    s.output.connect(n.wet);
  } catch (err) {
    destroy(s);
    throw err;
  }
  n.wet.connect(n.out);
  n.in.connect(n.dry);
  n.dry.connect(n.out);
  writeBypass(ctx, s, 0);
}

/** Unwire a slot's own nodes, leaving the effect's. */
function destroy(s: Slot): void {
  const n = s.nodes;
  if (!n) return;
  // Targeted, not bare: the effect's nodes are the consumer's, and may be
  // wired to things besides this slot.
  n.in.disconnect();
  try { s.output.disconnect(n.wet); } catch { /* already cut */ }
  n.wet.disconnect();
  n.dry.disconnect();
  n.out.disconnect();
  s.nodes = null;
  s.bypassEnd = -Infinity;
}

/** Unwire a slot and free its effect's nodes, then hand the effect back through `dispose`. */
export function retireSlot(s: Slot): void {
  try {
    destroy(s);
  } finally {
    held.delete(s.input);
    held.delete(s.output);
  }
  s.effect.dispose?.();
}

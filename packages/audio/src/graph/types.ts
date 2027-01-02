import type { AnalyserTap, AnalyserTapOptions } from '../analyser';
import type { Timers } from '../audioTime';

/** What a node factory returns and the graph wraps. `inputs` is empty for a source. */
export interface GraphNodeDef {
  readonly inputs: Readonly<Record<string, AudioNode>>;
  readonly output: AudioNode;
  /** `rampMs` is always passed; the graph supplies its fade when the caller gives none. */
  readonly params: Readonly<Record<string, (value: number, rampMs: number) => void>>;
  /** Throws what `params[param]` would throw for `value` over `rampMs`, and writes nothing, so `check` and `apply` can
   *  refuse a value the param refuses before any patch lands. Optional: without it only the generic finite check runs. */
  checkParam?(param: string, value: number, rampMs: number): void;
  /** Sources only. `when` is context seconds. Called when the graph starts, or on add/replace while it runs. A source must be startable again after `stop`.
   *  A source that stops on its own, as a non-looping file reaching its end does, calls `ended` so the graph can start it again. */
  start?(when: number, ended?: () => void): void;
  /** Sources only. Stop at `when` (context seconds). */
  stop?(when: number): void;
  /** Reconnect resources released by `dispose` when a graph takes this definition. */
  attach?(): void;
  /** Called once per attachment, after the node has faded out of the graph. */
  dispose?(): void;
}

/** A connection's far end: a node's named input port, or the graph's output. */
export type GraphTarget = { node: string; port: string } | { output: true };

/** One edit to an `AudioGraph`, applied by its `apply` in order. */
export type GraphPatch =
  | { kind: 'add'; id: string; def: GraphNodeDef }
  | { kind: 'remove'; id: string }
  | { kind: 'replace'; id: string; def: GraphNodeDef }
  | { kind: 'connect'; from: string; to: GraphTarget }
  | { kind: 'disconnect'; from: string; to: GraphTarget }
  | { kind: 'set'; id: string; param: string; value: number; rampMs?: number };

/** Options for `AudioGraph`: the crossfade length (`fadeMs`) and any timer overrides, both halves of a pair or neither
 *  (`setTimeout`'s): half a pair throws a `TypeError`. */
export interface AudioGraphOptions extends Partial<Timers> {
  /** Crossfade for every structural edit, and the default ramp for `set`, in ms. Default 15; finite and at least 0, or the graph throws `RangeError`. */
  fadeMs?: number;
}

/** A patchable graph of nodes that can be added, wired and set while it plays. */
export interface AudioGraph {
  add(id: string, def: GraphNodeDef): void; // throws on a live duplicate id, a def any graph holds, or one that cannot be attached (see `check`); added even when its start throws
  remove(id: string): void; // no-op on an unknown id
  replace(id: string, def: GraphNodeDef): void; // keeps connections and taps; throws on unknown id, a def any graph holds, or one that cannot be attached
  connect(from: string, to: GraphTarget): void; // idempotent; throws on unknown id/port or a cycle
  disconnect(from: string, to: GraphTarget): void; // no-op when not connected
  set(id: string, param: string, value: number, rampMs?: number): void; // throws on unknown id/param
  /** Applies in order; each patch calls the method of the same name, and a batch is accepted as those calls would be:
   *  a def an earlier patch releases at once (a removal no edge holds open, or any edit at a zero fade) is free again.
   *  A structural error anywhere in the list, or a `set` value or ramp a param refuses, throws before anything changes;
   *  a param refuses a value through its def's `checkParam`, or the finite check every param takes.
   *  Edits, parameter writes, and nested batches requested by hooks run in order after the batch's own patches.
   *  All edits are attempted before the first error is rethrown. Disposing the graph stops the batch and drops its queue. */
  apply(patches: readonly GraphPatch[]): void;
  /** Throws the structural error `apply` would throw for `patches`, and changes nothing: an `apply` that throws after a
   *  passing `check` has landed every patch, except a `set` whose write a def without `checkParam` refuses. A def that cannot be attached is a structural error: one whose output or
   *  input nodes belong to another context, whose output node has no output, or whose input node takes none. */
  check(patches: readonly GraphPatch[]): void;
  /** Start every source now, and every source added later, until `stop`. A source whose start
   *  throws is left stopped while the rest start, and the first error is rethrown. While playing, it
   *  starts again only each source whose last start threw. */
  start(): void;
  /** Fade the graph's output to silence over `fadeMs`, then stop every source. */
  stop(): void;
  /** Whether its sources are running: started and not yet stopped. */
  isPlaying(): boolean;
  has(id: string): boolean;
  ids(): string[];
  /** Listens to a node's output; survives `replace`; disposed with the node. */
  tap(id: string, opts?: AnalyserTapOptions): AnalyserTap;
  /** Resolves once no fade is in flight. */
  settled(): Promise<void>;
  /** Cancels fades, stops sources, disposes every def and tap, disconnects from the destination.
   *  While it may be sounding on a running context, it first fades the output out over `fadeMs`;
   *  every mutator throws from the call on. */
  dispose(): void;
}

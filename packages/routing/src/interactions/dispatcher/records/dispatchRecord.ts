import type { BindingScope } from '../routes/matcher';

/**
 * How one input was resolved: every binding that matched it, what each filter
 * dropped, the order the rest were ranked in and why, and what the walk down
 * that order did. The dispatcher fills one per input that starts a gesture (not hovers, nor the moves and
 * releases of a gesture in flight) in dev builds, and in any build while the trace is watched, and
 * `Dispatcher.explain` fills one on request without invoking anything.
 *
 * Plain data — no functions, no live objects — so it can be kept in a trace
 * buffer, serialized, or built by hand as a fixture.
 */
export interface DispatchRecord {
  kind: 'dispatch';
  ts: number;
  input: DispatchRecordInput;
  /** Every binding whose spec matched the input, in matcher order, including
   *  those a filter then dropped. */
  matched: readonly RecordCandidate[];
  dropped: readonly DroppedCandidate[];
  /** The passes walked, in order, including passes without ranked candidates. Empty when skipped. */
  passes: readonly RankedPass[];
  /** The candidates that survived both filters, best first within each pass, the passes in the order they were
   *  walked. Each candidate's `pass` says which ranking it belongs to, and each pass ranks from `first`. */
  ranked: readonly RankedCandidate[];
  /** Why no candidate was walked, when none was: {@link WalkSkipped}. Absent when a walk ran, though it may have
   *  found nothing to walk because the filters dropped every candidate. */
  skipped?: WalkSkipped;
  /** True when nothing was invoked: the record answers "what would happen". */
  predicted: boolean;
  /** Action id of the candidate that fired (or would), else `null`: the first, where a hover fires several. */
  fired: string | null;
  outcome: 'handled' | 'unhandled';
}

/**
 * Why an input's candidates went unwalked: `'in-flight'`, a gesture in flight took the input before any binding was
 * asked; `'keymap'`, an open keymap settled it (Escape closing it, a key it swallows) without walking a binding.
 */
export type WalkSkipped = 'in-flight' | 'keymap';

/**
 * The ranking a candidate was walked in. `'all'`: every binding, with no keymap open. With one open, `'keymap'` is the
 * pass over the innermost keymap's own bindings, and `'outside'` the fresh pass over the rest that follows when the
 * keymap passes the input on. The `-unclaimed` passes follow when an exclusive claim's own binding answered `'pass'`:
 * each ranks what the claim barred from the pass it is named for, which `dropped` lists too.
 */
export type RankedPass = 'all' | 'keymap' | 'outside' | 'all-unclaimed' | 'keymap-unclaimed' | 'outside-unclaimed';

/** The input a {@link DispatchRecord} describes, reduced to plain data. */
export interface DispatchRecordInput {
  /** `InputEvent.kind`: `'key'`, `'pointerdown'`, `'wheel'`, … */
  eventKind: string;
  /** For `key` / `keyHeld` events, the key id (`'Escape'`, `' '`, `'a'`). */
  key?: string;
  /** Physical `KeyboardEvent.code` for a key event that supplied it. */
  code?: string;
  modifiers: { alt: boolean; ctrl: boolean; meta: boolean; shift: boolean };
  /** The view the input was routed to; `null` for the surface's own camera. */
  viewId: string | null;
  /** World point, for events that carry one. */
  world?: { x: number; y: number };
  /** Active mode id, when the host supplies a rule context. */
  mode?: string;
}

/** One matched binding. */
export interface RecordCandidate {
  actionId: string;
  /** The binding's spec in route grammar — one per arg alternative. */
  routes: readonly string[];
  scope: BindingScope;
  /** The tool or contribution that declared the binding; `null` for an action's own binding. */
  ownerId: string | null;
  /** Whether the binding's `views` names the routed view. */
  namesView: boolean;
  /** `specificity(spec)`: target, modifiers, phase, exact. */
  specificity: readonly [number, number, number, number];
  /** The action's `eligible` rule as text, when it declares one. */
  eligible?: string;
}

/** A matched candidate a filter removed before ranking, and which filter. */
export type DroppedCandidate =
  /** An exclusive claim on the input barred bindings that do not read the
   *  claim's affordance. */
  | { candidate: RecordCandidate; pass: RankedPass; filter: 'claim'; owner?: string }
  /** The action's `eligible` rule does not hold. */
  | { candidate: RecordCandidate; pass: RankedPass; filter: 'ineligible'; rule: string };

/** One field of the `specificity` tuple, in the order it is compared. */
export type SpecificityPart = 'target' | 'mods' | 'phase' | 'exact';

/** The ranking step that put a candidate below the one before it. */
export type PlacedBy =
  | { step: 'first' }
  /** The one above names the routed view; this one does not. */
  | { step: 'view' }
  /** The one above sits in a higher scope tier. */
  | { step: 'tier' }
  /** Same tier; the one above is more specific in `part`. */
  | { step: 'specificity'; part: SpecificityPart }
  /** Tied; the one above is gated by an `eligible` rule that holds. */
  | { step: 'context' }
  /** Tied on everything; registration order. */
  | { step: 'order' };

/** What the walk did with one ranked candidate. */
export type WalkStep =
  | { kind: 'fired' }
  /** Predicted records only: this candidate would fire, as each a hover would run does. Nothing was started,
   *  so an ongoing action here may still bail at `start()` for real. */
  | { kind: 'would-fire' }
  /** Skipped before asking `enabled()`. */
  | { kind: 'barred'; reason: 'mode' | 'already-passed' | 'dependency-threw' }
  /** `enabled()` returned this reason. */
  | { kind: 'declined'; reason: string }
  /** An ongoing action's `start()` returned an empty handle, or an
   *  immediate one's `run()` returned `'pass'`. */
  | { kind: 'empty-handle' }
  /** An action on a carry stage its timing does not run at: an ongoing one's drop, an immediate one's enter or move. */
  | { kind: 'wrong-stage' }
  /** An ongoing action bound to a hover, which has no press to own. A hover walks on past it. */
  | { kind: 'misbound' }
  /** A binding with the same action and params already settled the variant or tried the same invocation
   *  options. After an empty handle, a binding with different invocation options can still run. */
  | { kind: 'duplicate' }
  | { kind: 'no-such-action' }
  /** Below the winner; never asked. */
  | { kind: 'not-asked' }
  /** Below the winner, asked anyway (`evaluateShadowed`), and it passed. */
  | { kind: 'outranked' };

/** A candidate that survived the filters: why it sits where it does, and
 *  what the walk did with it. */
export interface RankedCandidate {
  candidate: RecordCandidate;
  /** Which pass ranked it. A candidate's `placedBy` compares it with the one before it in the same pass. */
  pass: RankedPass;
  placedBy: PlacedBy;
  walk: WalkStep;
}

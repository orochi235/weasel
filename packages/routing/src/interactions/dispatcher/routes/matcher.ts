/**
 * Re-exports the pure matcher primitives from `@weasel-js/gestures` and layers
 * the actions-layer binding-scope / matchBest logic on top.
 */

import { matchSpec, matchModifiers, matchKey, matchTarget, matchPhase, parseTargetSpec, specificity } from '@weasel-js/gestures';
import type {
  GestureSpec, InputEvent, PhaseContext, TargetSpec,
} from '@weasel-js/gestures';
import type { GestureBinding } from '../../actions/binding';
import type { ClaimableGesture } from '@weasel-js/gestures';
import { isDev } from '@weasel-js/registry';
import { createFirstSeen } from '../records/firstSeen';

export { matchSpec, matchModifiers, matchKey, matchTarget, matchPhase, specificity };
export type { InputEvent, PhaseContext };

/** Where a binding came from, which is also its priority: a held hotkey beats
 *  the active tool, which beats bindings that are always in scope. */
export type BindingScope = 'ambient' | 'active' | 'hotkey';

/** A binding paired with where it came from, ready to be matched against an
 *  event. */
export interface ScopedBinding {
  binding: GestureBinding;
  scope: BindingScope;
  /** Id of the tool or contribution that declared this binding —
   *  `'&'`-channel phase atoms resolve to it. `null` for a registered
   *  action's own binding. */
  ownerId: string | null;
}

/** The binding that won a match. */
export interface MatchResult {
  binding: GestureBinding;
  scope: BindingScope;
  /** Id of the entry that declared the binding — propagated from
   *  `ScopedBinding` so the dispatcher can record it as the handle owner. */
  ownerId: string | null;
}

const SCOPE_PRIORITY: readonly BindingScope[] = ['hotkey', 'active', 'ambient'];

/**
 * True when a spec's target actually consults the affordance hit rather than
 * only the body classification. `kindOf` predicates are handed the hit;
 * `affordance:<k>` matches on its `kind`. The body-class strings (`'empty'`,
 * `'selected-body'`, `'unselected-body'`) and the `kind:` forms resolve from
 * `bodyTarget` / `bodyKind` and never see it.
 *
 * A predicate declares which it is with `readsAffordance`; one that declares
 * nothing, which only untyped code can write, counts as not reading the hit.
 */
export function targetConsultsAffordance(specTarget: TargetSpec | undefined): boolean {
  if (specTarget === undefined) return false;
  const form = parseTargetSpec(specTarget);
  if (form === null) return false;
  switch (form.form) {
    case 'predicate': return form.kindOf.readsAffordance === true;
    case 'affordance': return true;
    case 'body': return false;
    case 'kind': return false;
    default: {
      const _exhaustive: never = form;
      void _exhaustive;
      return false;
    }
  }
}

function specTargetOf(spec: GestureSpec): TargetSpec | undefined {
  return 'target' in spec ? spec.target : undefined;
}

interface Claim {
  owner?: string;
  strength?: 'exclusive' | 'shared';
  claimedKinds?: readonly ClaimableGesture[];
}

function claimOf(e: InputEvent): Claim | undefined {
  return ('affordance' in e ? e.affordance : undefined) as Claim | undefined;
}

/** The `owner` of the affordance `e` hit, `null` when it hit none. */
export function affordanceOwnerOf(e: InputEvent): string | null {
  return claimOf(e)?.owner ?? null;
}

/** Event kind → the claim token that covers it. `null` for events a positional
 *  claim has no opinion about — keys, drops, pastes, multitouch. */
function claimGestureOf(e: InputEvent): ClaimableGesture | null {
  switch (e.kind) {
    // A claim on the pointer is a claim on its primary press: a middle drag pans over a handle.
    case 'pointerdown': return (e.pointerButton ?? 'primary') === 'primary' ? 'pointer' : null;
    case 'click': return 'pointer';
    case 'doubleclick': return 'doubleClick';
    case 'contextmenu': return 'contextMenu';
    case 'longpress': return 'longPress';
    case 'wheel': return 'wheel';
    case 'pinch': return 'pinch';
    default: return null;
  }
}

/** `'exclusive'` when the event carries a claim that bars unnamed bindings
 *  for this event's gesture. */
function isExclusiveClaim(e: InputEvent): boolean {
  const claim = claimOf(e);
  if (claim?.strength !== 'exclusive') return false;
  const gesture = claimGestureOf(e);
  if (gesture === null) return false;
  return claim.claimedKinds === undefined || claim.claimedKinds.includes(gesture);
}

/** Whether `e` is a press as it lands, before it settles into the drag or click it is dispatched again as. */
export function isEagerPress(e: InputEvent): boolean {
  return e.kind === 'pointerdown' && e.stage === 'press';
}

const firstDeadClaim = createFirstSeen();

/** Dev-only. An exclusive claim that matches no binding drops the press with
 *  no diagnostic, which reads exactly like deliberate blocking. Said of the claim on `e`. */
export function reportDeadClaim(e: InputEvent, warn: (message: string) => void = (m) => console.warn(m)): void {
  if (!isDev()) return;
  const key = String(claimOf(e)?.owner);
  if (!firstDeadClaim(key)) return;
  warn(
    `[weasel] exclusive claim by "${key}" matched no eligible binding, so the input was dropped.`,
  );
}

/** Sort callback: negative when `a` is MORE specific than `b`, so `a` sorts
 *  first. */
function compareSpecificity(a: GestureSpec, b: GestureSpec, apple: boolean): number {
  const sa = specificity(a, apple);
  const sb = specificity(b, apple);
  for (let i = 0; i < sa.length; i++) {
    if (sa[i] !== sb[i]) return sb[i] - sa[i];
  }
  return 0;
}

/** The first of {@link matchSorted}'s matches, or null when nothing matches. */
export function matchBest(
  e: InputEvent,
  bindings: readonly ScopedBinding[],
  apple: boolean,
  engagedChannels?: ReadonlySet<string>,
): MatchResult | null {
  const sorted = matchSorted(e, bindings, apple, engagedChannels);
  return sorted.length > 0 ? sorted[0] : null;
}

/**
 * Find every binding that matches the event, sorted by precedence
 * (best → worst). Ordering rules:
 *
 *   - Scopes by priority: hotkey > active > ambient.
 *   - Within a scope, more-specific bindings beat less-specific (see
 *     `specificity()`).
 *   - Among same-specificity bindings, first-declared wins.
 */
export function matchSorted(
  e: InputEvent,
  bindings: readonly ScopedBinding[],
  apple: boolean,
  engagedChannels?: ReadonlySet<string>,
  warn: (message: string) => void = (m) => console.warn(m),
): MatchResult[] {
  const outcome = matchSortedWithBarred(e, bindings, apple, engagedChannels);
  if (outcome.deadClaim) reportDeadClaim(e, warn);
  return outcome.matches;
}

/** {@link matchSorted}, plus what an exclusive claim on the event barred. */
export interface MatchOutcome {
  matches: MatchResult[];
  /** Bindings whose spec matched the event but which the claim barred, in
   *  the same order `matches` uses. Filled only when `collectBarred` is set. */
  barred: MatchResult[];
  /** `matches` and `barred` together, in that same order; `matches` itself when `collectBarred` is off. */
  matched: MatchResult[];
  /** Whether an exclusive claim applied, and so barred every binding that does not read its affordance. */
  exclusive: boolean;
  /** Owner of the exclusive claim, when one applied. */
  claimOwner?: string;
  /** Whether an exclusive claim left no binding to receive the input: see {@link reportDeadClaim}. Said only by
   *  whoever knows no other routing pass takes the input. */
  deadClaim: boolean;
}

/**
 * {@link matchSorted} that can also report the bindings an exclusive claim
 * kept out. Collecting them costs a spec match per barred binding, so it is
 * opt-in — the dispatcher asks only when it is recording, or once the claim
 * has been passed on.
 */
export function matchSortedWithBarred(
  e: InputEvent,
  bindings: readonly ScopedBinding[],
  apple: boolean,
  engagedChannels?: ReadonlySet<string>,
  opts: { collectBarred?: boolean } = {},
): MatchOutcome {
  const engaged = engagedChannels ?? EMPTY_ENGAGED;
  // An exclusive claim outranks the scope tier. Scope is the outermost sort
  // key below, so without this a vague active binding beats the claim owner's
  // precise ambient one.
  const exclusive = isExclusiveClaim(e);
  const admits = (sb: ScopedBinding): boolean =>
    !exclusive || targetConsultsAffordance(specTargetOf(sb.binding.spec));
  const out: MatchResult[] = [];
  const barred: MatchResult[] = [];
  const matched: MatchResult[] = [];
  const bySpecificity = (a: MatchResult, b: MatchResult): number => compareSpecificity(a.binding.spec, b.binding.spec, apple);
  for (const scope of SCOPE_PRIORITY) {
    const scopeMatches: MatchResult[] = [];
    const scopeBarred: MatchResult[] = [];
    const scopeMatched: MatchResult[] = [];
    for (const sb of bindings) {
      if (sb.scope !== scope) continue;
      const admitted = admits(sb);
      if (!admitted && !opts.collectBarred) continue;
      const phaseCtx: PhaseContext = { selfChannel: sb.ownerId, engagedChannels: engaged };
      if (matchSpec(e, sb.binding.spec, apple, phaseCtx)) {
        const match: MatchResult = { binding: sb.binding, scope, ownerId: sb.ownerId };
        (admitted ? scopeMatches : scopeBarred).push(match);
        if (opts.collectBarred) scopeMatched.push(match);
      }
    }
    // Stable sort by specificity descending. Identical-specificity entries
    // keep their registration order (Array.prototype.sort is stable per ES2019).
    out.push(...scopeMatches.sort(bySpecificity));
    barred.push(...scopeBarred.sort(bySpecificity));
    if (opts.collectBarred) matched.push(...scopeMatched.sort(bySpecificity));
  }
  // Checked against the final result, not the pool: a binding can declare a
  // `kindOf`/`affordance:` target and still fail to match this particular claim.
  // Not at the eager press stage: the press is dispatched again as the drag or
  // click it settles into, which is where a claim owner's own bindings match.
  const deadClaim = exclusive && out.length === 0 && bindings.length > 0 && !isEagerPress(e);
  const owner = exclusive ? claimOf(e)?.owner : undefined;
  return {
    matches: out, barred, matched: opts.collectBarred ? matched : out, exclusive, deadClaim,
    ...(owner !== undefined ? { claimOwner: owner } : {}),
  };
}

const EMPTY_ENGAGED: ReadonlySet<string> = new Set();

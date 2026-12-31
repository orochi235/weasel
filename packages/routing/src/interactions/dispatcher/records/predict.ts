/**
 * Prediction without invocation: what an input would do, asked of the same
 * ranking, keymap routing and walk a real dispatch takes. `engaged` is the ids
 * of the entries that own a gesture in flight, and `busy` whether any gesture is.
 */
import { buildDispatchRecord } from './buildDispatchRecord';
import type { Dispatcher, DispatcherContext, ResolveAllOptions, ResolveOnlyResult, ResolvedCandidate } from '../contract/dispatcherApi';
import type { DispatchRecord, WalkSkipped } from './dispatchRecord';
import { endingBeforeRanking, settledInFlight, type GestureRun } from '../running/gestureRun';
import type { InputEvent } from '../routes/matcher';
import { routeThroughKeymap } from '../routes/keymapRoute';
import type { Ranking, Walked } from '../routes/ranking';
import { verdictsOf } from './verdicts';
import { createWalkMemo, gateBar, paramsOfMatch, rank, walk } from '../routes/walk';

/** Whether a binding of the innermost open keymap matches `event` whose gate its walk would ask, whatever the gate says. */
export function bindsInKeymap(event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>): boolean {
  const r = rank(event, { ...ctx, keymapPass: 'only' }, engaged, false);
  return r.ordered.some((m) => gateBar(r, m, () => paramsOfMatch(m)) === null);
}

/** Whether a binding of the innermost open keymap would fire on `event`: its walk, gates asked, finds a winner. */
export function firesInKeymap(event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>): boolean {
  const only: DispatcherContext = { ...ctx, keymapPass: 'only' };
  return walk(rank(event, only, engaged, false), event, only, null, false).winner !== null;
}

/** One walk of a keymap pass, or of the whole input when no keymap is open. */
interface Pass {
  ctx: DispatcherContext;
  r: Ranking;
  walked: Walked;
}

/** How a dispatch of `event` would route: the pass whose candidates it reaches, `null` when the keymap settled it
 *  without walking any or withheld it from the ones outside; every pass walked, in order; and the outcome it would report. */
interface Route {
  pass: Pass | null;
  walked: readonly Pass[];
  outcome: 'handled' | 'unhandled';
}

/**
 * Route `event` as a dispatch would, through an open keymap's passes, walking each pass once as the dispatch does,
 * so no gate is asked more often than it would be. `collectBarred` and `evaluateShadowed` are the record's and
 * `resolveAll`'s.
 */
function routed(
  event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>, busy: boolean,
  collectBarred: boolean, evaluateShadowed: boolean,
): Route {
  const tried = createWalkMemo();
  const walked: Pass[] = [];
  const walkPass = (passCtx: DispatcherContext): Pass => {
    const r = rank(event, passCtx, engaged, collectBarred);
    const pass = { ctx: passCtx, r, walked: walk(r, event, passCtx, null, evaluateShadowed, tried) };
    walked.push(pass);
    return pass;
  };
  const outcome = routeThroughKeymap(event, ctx, {
    run: (pass) => (walkPass({ ...ctx, keymapPass: pass }).walked.winner ? 'handled' : 'unhandled'),
    binds: (ev) => bindsInKeymap(ev, ctx, engaged),
    fires: (ev) => firesInKeymap(ev, ctx, engaged),
    cancelGesture: (offer) => {
      if (busy) offer();
      return false;
    },
    quiet: true,
  });
  if (outcome === undefined) {
    const pass = walkPass(ctx);
    return { pass, walked, outcome: pass.walked.winner ? 'handled' : 'unhandled' };
  }
  const pass = walked.at(-1) ?? null;
  // A keymap that swallows a key, keeps a press for a click, or closes on Escape withholds the input from the bindings
  // outside it, and so walks no pass over them.
  const reached = pass !== null && (pass.ctx.keymapPass === 'none' || pass.walked.winner !== null);
  return { pass: reached ? pass : null, walked, outcome };
}

export function resolveAll(
  event: InputEvent,
  ctx: DispatcherContext,
  engaged: ReadonlySet<string>,
  busy: boolean,
  opts?: ResolveAllOptions,
): ResolvedCandidate[] {
  const evaluateShadowed = opts?.evaluateShadowed ?? false;
  const { pass, walked } = routed(event, ctx, engaged, busy, false, evaluateShadowed);
  return pass ? verdictsOf(walked, evaluateShadowed) : [];
}

export function resolveOnly(
  event: InputEvent,
  ctx: DispatcherContext,
  engaged: ReadonlySet<string>,
  busy: boolean,
): ResolveOnlyResult | null {
  const winner = routed(event, ctx, engaged, busy, false, false).pass?.walked.winner;
  if (!winner) return null;
  return {
    actionId: winner.action.id,
    action: winner.action,
    binding: winner.match.binding,
    scope: winner.match.scope,
    ownerId: winner.match.ownerId,
    ...(winner.params ? { params: winner.params } : {}),
  };
}

export function explain(
  event: InputEvent,
  ctx: DispatcherContext,
  engaged: ReadonlySet<string>,
  busy: boolean,
  opts?: ResolveAllOptions,
): DispatchRecord {
  const { walked, outcome } = routed(event, ctx, engaged, busy, true, opts?.evaluateShadowed ?? false);
  if (walked.length > 0) return buildDispatchRecord(walked, event, ctx, true, outcome);
  return keymapSettledRecord(event, ctx, engaged, true, outcome);
}

/** The record of an input an open keymap settled without walking any binding (Escape closing it, a taken
 *  keystroke): the keymap's candidates, none of them shown firing. */
export function keymapSettledRecord(
  event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>, predicted: boolean,
  outcome: 'handled' | 'unhandled',
): DispatchRecord {
  return unwalkedRecord(event, { ...ctx, keymapPass: 'only' }, engaged, predicted, outcome, 'keymap');
}

/** The record of an input settled, for `skipped`'s reason, without walking any of `ctx`'s candidates: none of them is
 *  shown firing. */
export function unwalkedRecord(
  event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>, predicted: boolean,
  outcome: 'handled' | 'unhandled', skipped: WalkSkipped,
): DispatchRecord {
  const none: Walked = { steps: [], stop: 'exhausted', winner: null };
  return buildDispatchRecord([{ r: rank(event, ctx, engaged, true), walked: none, ctx }], event, ctx, predicted, outcome, skipped);
}

/** A dispatcher's answers to what an input would do, with the gestures it has in flight. */
export function predictions(run: GestureRun): Pick<Dispatcher, 'resolveOnly' | 'resolveAll' | 'explain'> {
  const { inFlight } = run;
  const remaining = (event: InputEvent) => {
    const ending = endingBeforeRanking(inFlight, event);
    return {
      engaged: inFlight.engagedOwners(ending?.length ? new Set(ending) : undefined),
      busy: inFlight.handles.size > (ending?.length ?? 0),
    };
  };
  return {
    resolveOnly(event, ctx) {
      if (settledInFlight(run, event, ctx.keyReach) !== undefined) return null;
      const { engaged, busy } = remaining(event);
      return resolveOnly(event, ctx, engaged, busy);
    },
    resolveAll(event, ctx, opts) {
      if (settledInFlight(run, event, ctx.keyReach) !== undefined) return [];
      const { engaged, busy } = remaining(event);
      return resolveAll(event, ctx, engaged, busy, opts);
    },
    explain(event, ctx, opts) {
      const settled = settledInFlight(run, event, ctx.keyReach);
      if (settled !== undefined) return unwalkedRecord(event, ctx, inFlight.engagedOwners(), true, settled, 'in-flight');
      const { engaged, busy } = remaining(event);
      return explain(event, ctx, engaged, busy, opts);
    },
  };
}

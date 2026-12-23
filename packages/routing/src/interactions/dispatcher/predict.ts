/**
 * Prediction without invocation: what an input would do, asked of the same
 * ranking, keymap routing and walk a real dispatch takes. `engaged` is the ids
 * of the entries that own a gesture in flight, and `busy` whether any gesture is.
 */
import { buildDispatchRecord } from './buildDispatchRecord';
import type { DispatcherContext, ResolveAllOptions, ResolveOnlyResult, ResolvedCandidate } from './dispatcherApi';
import type { DispatchRecord } from './dispatchRecord';
import type { InputEvent } from './matcher';
import { routeThroughKeymap } from './keymapRoute';
import type { Ranking, Walked } from './ranking';
import { verdictsOf } from './verdicts';
import { createWalkMemo, rank, walk } from './walk';

/** Whether a binding of the innermost open keymap matches `event` that its walk would ask: one whose action is
 *  registered and eligible. */
export function bindsInKeymap(event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>): boolean {
  const r = rank(event, { ...ctx, keymapPass: 'only' }, engaged, false);
  return r.ordered.some((m) => r.actionMap.has(m.binding.actionId) && r.eligible(m));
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
 *  without walking any or withheld it from those walked; every pass walked, in order; and the outcome it would report. */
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
    engaged: () => busy,
    quiet: true,
  });
  if (outcome === undefined) {
    const pass = walkPass(ctx);
    return { pass, walked, outcome: pass.walked.winner ? 'handled' : 'unhandled' };
  }
  const pass = walked.at(-1) ?? null;
  // The input reaches the candidates of the pass it ended on only when that pass's verdict is the outcome: a
  // keymap that swallows a key, keeps a press for a click, or closes on Escape withholds it.
  const reached = pass !== null && outcome === (pass.walked.winner ? 'handled' : 'unhandled')
    && (outcome === 'handled' || pass.ctx.keymapPass === 'none');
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
  return unwalkedRecord(event, { ...ctx, keymapPass: 'only' }, engaged, predicted, outcome);
}

/** The record of an input settled without walking any of `ctx`'s candidates: none of them is shown firing. */
export function unwalkedRecord(
  event: InputEvent, ctx: DispatcherContext, engaged: ReadonlySet<string>, predicted: boolean,
  outcome: 'handled' | 'unhandled',
): DispatchRecord {
  const none: Walked = { steps: [], stop: 'exhausted', winner: null };
  return buildDispatchRecord([{ r: rank(event, ctx, engaged, true), walked: none }], event, ctx, predicted, outcome);
}

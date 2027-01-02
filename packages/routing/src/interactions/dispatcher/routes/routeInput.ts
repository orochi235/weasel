import type { Refusal } from '../../actions/refusal';
import { buildDispatchRecord } from '../records/buildDispatchRecord';
import type { DispatcherContext } from '../contract/dispatcherApi';
import type { Outcome } from '../running/gestureRun';
import { heldKeyReservation } from '../surface/heldKeyReservation';
import type { InFlightGestures } from '../running/inFlightGestures';
import { keymapRoutedOf, routeThroughKeymap, type KeymapRouted } from './keymapRoute';
import { isEagerPress, reportDeadClaim, type InputEvent } from './matcher';
import { bindsInKeymap, firesInKeymap, keymapSettledRecord } from '../records/predict';
import { passedClaim, type Ranking, type Walked } from './ranking';
import { createWalkMemo, rank, walk, type Attempt } from './walk';

/** One walk of an input's candidates: the whole input's, or one keymap pass's. */
interface Pass {
  r: Ranking;
  walked: Walked;
  ctx: DispatcherContext;
  /** Whether it walked what an exclusive claim, since passed on, had barred. */
  unclaimed: boolean;
}

/** The first action the walks asked whose `enabled` refused, and its answer; `null` when an action they reached passed
 *  its gate (and declined to run), since then not every action reached refused. */
function firstRefusal(passes: readonly Pass[]): Refusal | null {
  const steps = passes.flatMap(({ r, walked }) => walked.steps.map((s) => ({ r, ...s })));
  if (steps.some(({ step }) => step.kind === 'empty-handle')) return null;
  for (const { r, match, step } of steps) {
    if (step.kind !== 'declined') continue;
    const action = r.actionMap.get(match.binding.actionId);
    if (action) return { action, reason: step.reason };
  }
  return null;
}

/** Say why an input its walks left unhandled went so: a key's refusal to the host, a dead claim to the developer. */
function tellUnhandled(passes: readonly Pass[], event: InputEvent): void {
  const last = passes.at(-1);
  if (!last) return;
  if (last.ctx.keymapPass !== 'only' && !isEagerPress(event)
    && passes.some(({ r }) => r.exclusive && r.hasBindings)
    && passes.every(({ walked }) => walked.steps.length === 0)) {
    reportDeadClaim(event);
  }
  if (!last.ctx.refused || event.kind !== 'key' || event.repeat) return;
  const refusal = firstRefusal(passes);
  if (refusal) last.ctx.refused(refusal);
}

/** Rank and walk an input no gesture in flight took, through any open keymap's passes, and record it once, from
 *  every pass walked and the outcome the routing settled on. */
export function routeInput(
  event: InputEvent,
  ctx: DispatcherContext,
  inFlight: InFlightGestures,
  invoking: (event: InputEvent, under: KeymapRouted) => Attempt,
  resumeInput: (resume: () => Outcome) => Outcome,
): Outcome {
  const trace = ctx.trace?.recording() ? ctx.trace : null;
  const passes: Pass[] = [];
  // A keymap's pass and the passes after it are one input: an action one of them asked, the rest do not ask again.
  const tried = createWalkMemo();
  const claimPassed = (): boolean => passes.some(({ r, walked }) => passedClaim(r, walked));
  const walkPass = (passCtx: DispatcherContext, unclaimed = false): 'handled' | 'unhandled' => {
    const claimed = unclaimed ? passes.find((p) => p.ctx.keymapPass === passCtx.keymapPass) : undefined;
    const r = claimed?.r.unclaimed() ?? rank(event, passCtx, inFlight.engagedOwners(), trace !== null);
    const walked = walk(r, event, passCtx, invoking(event, keymapRoutedOf(passCtx)), false, tried);
    passes.push({ r, walked, ctx: passCtx, unclaimed });
    return walked.stop === 'fired' ? 'handled' : 'unhandled';
  };
  const walkUnkeyed = (): 'handled' | 'unhandled' => {
    const said = walkPass(ctx);
    return said === 'unhandled' && claimPassed() ? walkPass(ctx, true) : said;
  };
  const outcome = routeThroughKeymap(event, ctx, {
    run: (pass, _ev, unclaimed) => walkPass({ ...ctx, keymapPass: pass }, unclaimed),
    claimPassed,
    binds: (ev) => bindsInKeymap(ev, ctx, inFlight.engagedOwners()),
    fires: (ev) => firesInKeymap(ev, ctx, inFlight.engagedOwners()),
    cancelGesture: (offer) => {
      if (inFlight.handles.size === 0) return false;
      const before = [...inFlight.handles.keys()].map((id) => [id, inFlight.slotOf(id)] as const);
      offer();
      return before.some(([id, slot]) => inFlight.slotOf(id) !== slot);
    },
  }) ?? walkUnkeyed();
  const record = (result: Outcome): void => {
    trace?.push(passes.length > 0
      ? buildDispatchRecord(passes, event, ctx, false, result)
      : keymapSettledRecord(event, ctx, inFlight.engagedOwners(), false, result));
  };
  const finish = (result: Outcome): Outcome => {
    record(result);
    if (result === 'unhandled') tellUnhandled(passes, event);
    return result;
  };
  const reservation = event.kind === 'key' ? heldKeyReservation(event) : undefined;
  if (reservation?.withheld) {
    reservation.finish = (released) => {
      if (released) return resumeInput(() => finish(walkPass({ ...ctx, keymapPass: 'none' })));
      record(outcome);
      return outcome;
    };
    return outcome;
  }
  return finish(outcome);
}

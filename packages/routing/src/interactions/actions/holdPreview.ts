/**
 * An action as a hold: bound to a held key, the press shows what it would do
 * through its `preview`, the release runs it if its `eligible` rule and `enabled` still allow, and a cancel — Escape, through
 * the kit's cancel-gesture action — takes the preview down and runs nothing.
 */
import type { Action } from './action';
import { checkEnabled } from './actionEnabled';
import { resolveParams, type ActionDeps, type BindingOptions, type InvocationCtx, type OngoingHandle, type OngoingInvoker } from './invoker';
import { dynamicActionId, type DynamicActionId } from './actionIds';
import { showPreview } from './showPreview';
import { uiSourceParams } from '../dispatcher/running/invocationCtx';
import { inView, isEligible } from '../dispatcher/routes/ranking';
import { originOf, withImmediateOrigin, pressScopeOf, type PressScope } from './pressScope';
import { pointOf, viewOf } from './runParams';
import { runsInvoker, tunedParams, withInvocationSnapshot } from './tuning';

/** The id {@link holdPreview} gives the hold of action `id`. Its params are the action's, which the schema does
 *  not name under this id, so it is a dynamic one. */
export const holdPreviewId = (id: string): DynamicActionId => dynamicActionId(`${id}.hold`);

const HOLDS = Symbol('weasel.holdOf');

type Hold = Action & { [HOLDS]?: string };

/**
 * `action` as a hold, under {@link holdPreviewId}. Bind it to a `held(…)` key,
 * in a keymap or anywhere else; the binding's params reach both the preview
 * and the run. It is enabled, eligible and requires what `action` does, so it
 * is skipped wherever `action` would be. An action with no `preview` shows
 * nothing and still runs on release; one whose invoker is not immediate is
 * not run.
 *
 * Registered in an actions registry, the hold follows whatever that registry
 * resolves for `action.id`: its replacement, tunings and session params, and
 * a mute, which mutes the hold too.
 */
export function holdPreview(action: Action): Action {
  const hold: Hold = { id: holdPreviewId(action.id), ...holding(action), [HOLDS]: action.id };
  return hold;
}

/** @internal The id of the action `a` holds, when {@link holdPreview} made it. */
export function heldActionId(a: Action): string | undefined {
  return (a as Hold)[HOLDS];
}

/** Where a hold's release looks the held action up: the descriptor as it stands then, none once it is muted or gone,
 *  and the scope to run it in for a hold a UI control began, which no press routed. */
export interface HeldIn {
  resolve(): Action | undefined;
  scopeFor(): PressScope;
}

/** @internal `hold` holding `action`, the live descriptor for its id, in place of the one it was made from. */
export function holdingLive(hold: Action, action: Action, from?: HeldIn): Action {
  const { label: _l, requires: _r, enabled: _e, eligible: _g, invoker: _i, ...rest } = hold;
  return { ...rest, ...holding(action, from) };
}

/** What a hold of `action` takes from it, with an invoker that follows its live replacement. */
function holding(
  action: Action, from?: HeldIn,
): Pick<Action, 'label' | 'requires' | 'enabled' | 'eligible' | 'invoker' | 'modifierRoles'> {
  const invoker: OngoingInvoker = { timing: 'ongoing', start: (ctx, opts) => startHold(action, from, ctx, opts) };
  if (action.invoker) runsInvoker(invoker, action.invoker);
  return {
    label: action.label,
    requires: action.requires,
    enabled: action.enabled ? (...args) => action.enabled!(...args) : undefined,
    eligible: action.eligible,
    modifierRoles: action.modifierRoles,
    invoker,
  };
}

function startHold(action: Action, from: HeldIn | undefined, ctx: InvocationCtx, opts: BindingOptions | undefined): OngoingHandle {
  const scope = pressScopeOf(ctx) ?? from?.scopeFor() ?? { depsOf: () => ctx.deps, ruleCtx: () => undefined };
  const source = uiSourceParams(ctx);
  let uiParams = source;
  const input = {
    ...(ctx.viewId !== undefined ? { viewId: ctx.viewId } : {}),
    mods: ctx.modifiers,
    ...(ctx.roles !== undefined ? { roles: ctx.roles } : {}),
    ...(ctx.gatePoint !== undefined ? { world: ctx.gatePoint } : {}),
  };
  // Until an update replaces them, a control's params are read again under the hold's own tunings.
  const givenNow = (): Record<string, unknown> => {
    if (uiParams === undefined) return { ...input, ...resolveParams(opts?.params) };
    return uiParams === source ? tunedParams([{ params: opts?.params }], source) : uiParams;
  };
  const withRun = <T>(live: Action, invoke: (deps: ActionDeps, params: Record<string, unknown>) => T, given = givenNow()) =>
    withInvocationSnapshot(live, given, (params) => {
      const view = viewOf(params);
      const rule = inView(scope.ruleCtx(), view);
      if (rule !== undefined && !isEligible(live, rule)) return undefined;
      const deps = scope.depsOf(live);
      if (checkEnabled(live, deps, pointOf(params), params, view).enabled) return invoke(deps, params);
      return undefined;
    });
  const preview = (live: Action | undefined, given?: Record<string, unknown>) =>
    (live?.preview && withRun(live, (deps, params) => showPreview(live, (show) => show(deps, params)), given)) ?? (() => {});
  let hide = preview(action, ctx.params);
  const current = () => from ? from.resolve() : action;
  return {
    onMove: (move) => {
      if (uiParams === undefined || move.params === undefined) return;
      uiParams = move.params;
      hide();
      hide = preview(current());
    },
    onEnd: (_end, reason) => {
      hide();
      if (reason !== 'commit') return;
      const live = current();
      const invoker = live?.invoker;
      if (live && invoker?.timing === 'immediate') withRun(live, (deps, params) => {
        const press = originOf(ctx);
        const origin = press && { ...press, at: pointOf(params), viewId: viewOf(params), carried: undefined, scope };
        return withImmediateOrigin(deps, origin, () => invoker.run(deps, params));
      });
    },
  };
}

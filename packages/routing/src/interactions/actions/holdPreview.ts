/**
 * An action as a hold: bound to a held key, the press shows what it would do
 * through its `preview`, the release runs it if its `eligible` rule and `enabled` still allow, and a cancel — Escape, through
 * the kit's cancel-gesture action — takes the preview down and runs nothing.
 */
import type { Action } from './action';
import { checkEnabled } from './actionEnabled';
import { resolveParams, type BindingOptions, type InvocationCtx, type OngoingHandle } from './invoker';
import { dynamicActionId, type DynamicActionId } from './actionIds';
import { showPreview } from './showPreview';
import { isEligible } from '../dispatcher/ranking';
import { pressScopeOf, type PressScope } from './pressScope';
import { pointOf, viewOf } from './runParams';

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
  scopeFor(viewId: string | null | undefined): PressScope;
}

/** @internal `hold` holding `action`, the live descriptor for its id, in place of the one it was made from. */
export function holdingLive(hold: Action, action: Action, from?: HeldIn): Action {
  const { label: _l, requires: _r, enabled: _e, eligible: _g, invoker: _i, ...rest } = hold;
  return { ...rest, ...holding(action, from) };
}

/** The params a hold bound with `opts` runs its action with, and previews it with: the press's view under the
 *  binding's own, as a direct shortcut's run takes them (`immediateRunParams`). */
function heldParams(ctx: InvocationCtx, opts: BindingOptions | undefined): Record<string, unknown> {
  return { ...(ctx.viewId !== undefined ? { viewId: ctx.viewId } : {}), ...resolveParams(opts?.params) };
}

/** What a hold of `action` takes from it: its label, its gates, and an invoker running it, or running what `from`
 *  resolves at the release. */
function holding(action: Action, from?: HeldIn): Pick<Action, 'label' | 'requires' | 'enabled' | 'eligible' | 'invoker'> {
  return {
    label: action.label,
    ...(action.requires ? { requires: action.requires } : {}),
    ...(action.enabled ? { enabled: (...args: Parameters<NonNullable<Action['enabled']>>) => action.enabled!(...args) } : {}),
    ...(action.eligible ? { eligible: action.eligible } : {}),
    invoker: {
      timing: 'ongoing',
      start: (ctx, opts): OngoingHandle => {
        const params = heldParams(ctx, opts);
        // A UI control carries its point in its params; a press, the point its gate was asked at (`gatePoint`), and a
        // key none.
        const at = ctx.params ? pointOf(params) : ctx.gatePoint;
        const view = ctx.viewId === undefined ? viewOf(params) : ctx.viewId;
        const scope = pressScopeOf(ctx) ?? from?.scopeFor(view) ?? { depsOf: () => ctx.deps, ruleCtx: () => undefined };
        const hide = showPreview(action, () => ctx.deps, params, (a, deps) => checkEnabled(a, deps, at, params, view).enabled);
        return {
          onEnd: (_end, reason) => {
            hide();
            if (reason !== 'commit') return;
            const live = from ? from.resolve() : action;
            if (live?.invoker?.timing !== 'immediate') return;
            // Asked again, at the params a thunk gives now: what the press previewed may have stopped applying while
            // the key was held.
            const rule = scope.ruleCtx();
            if (rule !== undefined && !isEligible(live, rule)) return;
            const now = heldParams(ctx, opts);
            const deps = scope.depsOf(live);
            if (checkEnabled(live, deps, at, now, view).enabled) live.invoker.run(deps, now);
          },
        };
      },
    },
  };
}

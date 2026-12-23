/**
 * An action as a hold: bound to a held key, the press shows what it would do
 * through its `preview`, the release runs it if its `eligible` rule and `enabled` still allow, and a cancel — Escape, through
 * the kit's cancel-gesture action — takes the preview down and runs nothing.
 */
import type { Action } from './action';
import { checkEnabled } from './actionEnabled';
import { resolveParams, type OngoingHandle } from './invoker';
import { dynamicActionId, type DynamicActionId } from './actionIds';
import { showPreview } from './showPreview';
import { eligibleNow } from '../dispatcher/ranking';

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

/** @internal `hold` holding `action`, the live descriptor for its id, in place of the one it was made from.
 *  `resolve` answers that descriptor as it stands later, so the release gates and runs what is live then, and
 *  nothing once it is muted or gone. */
export function holdingLive(hold: Action, action: Action, resolve?: () => Action | undefined): Action {
  const { label: _l, requires: _r, enabled: _e, eligible: _g, invoker: _i, ...rest } = hold;
  return { ...rest, ...holding(action, resolve) };
}

/** What a hold of `action` takes from it: its label, its gates, and an invoker running it, or running what
 *  `resolve` answers at the release. */
function holding(
  action: Action,
  resolve: () => Action | undefined = () => action,
): Pick<Action, 'label' | 'requires' | 'enabled' | 'eligible' | 'invoker'> {
  return {
    label: action.label,
    ...(action.eligible ? { requires: [...(action.requires ?? []), 'ruleCtx'] } : action.requires ? { requires: action.requires } : {}),
    ...(action.enabled ? { enabled: action.enabled } : {}),
    ...(action.eligible ? { eligible: action.eligible } : {}),
    invoker: {
      timing: 'ongoing',
      start: (ctx, opts): OngoingHandle => {
        // A key carries no point: its `ctx.world` is a stand-in, which the dispatcher's own gate never asks at.
        const at = ctx.key ? undefined : ctx.world;
        const params = resolveParams(opts?.params);
        const hide = showPreview(action, () => ctx.deps, params, (a, deps) => checkEnabled(a, deps, at, params, ctx.viewId).enabled);
        return {
          // An end's ctx carries no deps, so the run takes the press's.
          onEnd: (_end, reason) => {
            hide();
            if (reason !== 'commit') return;
            const live = resolve();
            const invoker = live?.invoker;
            if (!live || invoker?.timing !== 'immediate') return;
            // Asked again, at the params a thunk gives now: what the press previewed may have stopped applying while
            // the key was held. The press's view goes under them, as a direct shortcut's immediate run takes it.
            const now = { ...(ctx.viewId !== undefined ? { viewId: ctx.viewId } : {}), ...resolveParams(opts?.params) };
            if (live.eligible && !eligibleNow(live, ctx.deps.ruleCtx)) return;
            if (checkEnabled(live, ctx.deps, at, now, ctx.viewId).enabled) invoker.run(ctx.deps, now);
          },
        };
      },
    },
  };
}

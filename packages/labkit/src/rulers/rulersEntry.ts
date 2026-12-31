import type { RenderLayer, SurfaceContribution } from '@weasel-js/core';
import type { RulerHit, Rulers } from '@weasel-js/guides';
import type {
  Action,
  ContributionDeps,
  InvocationCtx,
  OngoingHandle,
  OngoingInvoker,
} from '@weasel-js/routing';
import type { TrialGuidesShown } from './types';

/** What a trial shows of its rulers: as it stands now, and a way to hear it change. */
export interface ShownRulers {
  now: () => TrialGuidesShown;
  /** Calls `listener` after each change to `now()`. Returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void;
}

/** Whether `shown` lets a press on `part` of the rulers go on: none with the rulers off, and none on a hidden guide. */
const allows = (shown: TrialGuidesShown, part: RulerHit['part'] | undefined): boolean =>
  shown.rulers && !(part === 'guide' && !shown.guides);

/** `layer` taking presses only as `shown` allows. */
function gated(layer: RenderLayer<unknown>, shown: ShownRulers): RenderLayer<unknown> {
  const hitTest = layer.hitTest;
  if (!hitTest) return layer;
  return {
    ...layer,
    hitTest: (...args) => {
      const now = shown.now();
      if (!now.rulers) return null;
      const hit = hitTest(...args);
      const part = (hit?.initialScratch as RulerHit | undefined)?.part;
      return hit && allows(now, part) ? hit : null;
    },
  };
}

/** `action`'s drags cancelled, once, as soon as `shown` stops allowing what was pressed (the rulers turned off, or
 *  the guides when a placed one is being moved), with every later move and the release ignored: the inner action's
 *  cancel drops the draft and commits nothing. */
function endedWhenHidden(action: Action, shown: ShownRulers): Action {
  const { invoker } = action;
  if (invoker?.timing !== 'ongoing') return action;
  const ongoing: OngoingInvoker = {
    ...invoker,
    start(start, opts) {
      const handle = invoker.start(start, opts);
      // An empty handle hands the press on; it must stay empty.
      if (Object.keys(handle).length === 0) return handle;
      const part = (start.drag?.affordance as { payload?: RulerHit } | null | undefined)?.payload
        ?.part;
      let last = start;
      let over = false;
      let off = (): void => {};
      const end = (ctx: InvocationCtx, reason: 'commit' | 'cancel'): void => {
        if (over) return;
        over = true;
        off();
        handle.onEnd?.(ctx, reason);
      };
      off = shown.subscribe(() => {
        if (!allows(shown.now(), part)) end(last, 'cancel');
      });
      const wrapped: OngoingHandle = {
        ...handle,
        onMove: (ctx) => {
          if (over) return;
          last = ctx;
          return handle.onMove?.(ctx);
        },
        onEnd: end,
      };
      return wrapped;
    },
  };
  return { ...action, invoker: ongoing };
}

/**
 * `rulers`' contribution as a trial installs it, whatever is shown: it follows the view either way, and claims
 * presses only while the trial shows the rulers, ending a drag of them the moment it stops. `deps` are added to what
 * it provides.
 */
export function trialRulersEntry(
  rulers: Rulers,
  shown: ShownRulers,
  deps?: ContributionDeps,
): SurfaceContribution {
  const entry = rulers.contribution;
  return {
    ...entry,
    layers: (entry.layers ?? []).map((layer) => gated(layer, shown)),
    ...(entry.actions ? { actions: entry.actions.map((a) => endedWhenHidden(a, shown)) } : {}),
    ...(deps ? { deps: { ...entry.deps, ...deps } } : {}),
  };
}

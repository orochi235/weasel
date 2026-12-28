/**
 * Running an action's `preview`, for `ActionsRegistry.preview` and `holdPreview`: asked only while `enabled` allows it, and handing
 * back a take-down that is safe to call twice.
 */
import type { Action } from './action';
import type { ActionDeps } from './invoker';

const NO_PREVIEW = (): void => {};

/** What `action`'s preview shows when run with `params`, and what takes it down: nothing for an action with no
 *  preview, one that `admit` declines, and one whose admission or preview throws. */
export function showPreview(
  action: Action | undefined,
  admit: (action: Action) => ActionDeps | null,
  params: Record<string, unknown> | undefined,
): () => void {
  if (!action?.preview) return NO_PREVIEW;
  let stop: (() => void) | void;
  try {
    const deps = admit(action);
    if (deps === null) return NO_PREVIEW;
    stop = action.preview(deps, params);
  } catch (err) {
    console.error(`weasel ActionsRegistry: preview of "${action.id}" threw`, err);
    return NO_PREVIEW;
  }
  if (typeof stop !== 'function') return NO_PREVIEW;
  let down = false;
  return () => {
    if (down) return;
    down = true;
    try {
      stop();
    } catch (err) {
      console.error(`weasel ActionsRegistry: preview of "${action.id}" threw as it ended`, err);
    }
  };
}

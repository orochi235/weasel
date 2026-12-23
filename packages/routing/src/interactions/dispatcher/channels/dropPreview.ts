/**
 * The preview of an OS drag still in flight: while it hovers the canvas, the
 * action its drop would run shows what that would do, through `Action.preview`.
 * A dragover never invokes the action, so this is the only place it is asked.
 */
import type { CarriedItem } from '@weasel-js/gestures';
import { pendingKindOf } from '../../../ingestion/ingestItems';
import { deepEqual } from '@weasel-js/registry';
import { createActionDeps } from '../../actions/buildDeps';
import type { DispatcherContext, ResolveOnlyResult } from '../dispatcherApi';
import { immediateRunParams } from '../inputFacts';
import type { InputEvent } from '../matcher';

export interface DropPreview {
  /** Show `winner`'s preview of `event`, replacing what an earlier call showed.
   *  A repeat of the last call that would preview with the same params, which a
   *  stationary drag sends every few milliseconds, changes nothing. */
  show(event: Extract<InputEvent, { kind: 'drop' }>, winner: ResolveOnlyResult, ctx: DispatcherContext): void;
  /** Take the preview down. */
  end(): void;
}

/** What a preview is shown with but its items, which a dragover reports afresh each time, by their types alone. */
function shownWith(params: Record<string, unknown>) {
  const { items, ...rest } = params;
  const flavors = Array.isArray(items)
    ? items.map((item: CarriedItem) => ({ kind: pendingKindOf(item) ?? item.kind, mime: item.mime }))
    : [];
  return { params: rest, flavors };
}

export function dropPreview(): DropPreview {
  let shown: { action: ResolveOnlyResult['action']; with: ReturnType<typeof shownWith> } | null = null;
  let stop: (() => void) | null = null;

  const end = () => {
    shown = null;
    const s = stop;
    stop = null;
    if (!s) return;
    try {
      s();
    } catch (err) {
      console.error('weasel dispatcher: a drop preview threw as it ended', err);
    }
  };

  const show: DropPreview['show'] = (event, winner, ctx) => {
    const { action } = winner;
    const params = immediateRunParams(event, winner.params, { action, binding: winner.binding, viewId: ctx.viewId, apple: ctx.apple });
    // By value: a params thunk may build a fresh object each call, and the view, the point and the roles are in it.
    const next = { action, with: shownWith(params) };
    if (shown?.action === action && deepEqual(shown.with, next.with)) return;
    end();
    shown = next;
    if (!action.preview) return;
    try {
      const out = action.preview(createActionDeps(action, ctx.depRegistry), params);
      stop = typeof out === 'function' ? out : null;
    } catch (err) {
      console.error(`weasel dispatcher: preview of "${action.id}" threw`, err);
    }
  };

  return { show, end };
}

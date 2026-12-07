/**
 * The preview of an OS drag still in flight: while it hovers the canvas, the
 * action its drop would run shows what that would do, through `Action.preview`.
 * A dragover never invokes the action, so this is the only place it is asked.
 */
import { deepEqual } from '@weasel-js/registry';
import { createActionDeps } from '../../actions/buildDeps';
import type { DispatcherContext, ResolveOnlyResult } from '../dispatcherApi';
import { immediateRunParams } from '../inputFacts';
import type { InputEvent } from '../matcher';

export interface DropPreview {
  /** Show `winner`'s preview of `event`, replacing what an earlier call showed.
   *  A repeat of the last call with the same resolved params, which a
   *  stationary drag sends every few milliseconds, changes nothing. */
  show(event: Extract<InputEvent, { kind: 'drop' }>, winner: ResolveOnlyResult, ctx: DispatcherContext): void;
  /** Take the preview down. */
  end(): void;
}

/** What a preview shows from besides its params: the view it runs in, as two views can resolve one action at one point. */
function keyOf(event: Extract<InputEvent, { kind: 'drop' }>, winner: ResolveOnlyResult, viewId: string | null | undefined): string {
  const mods = [event.altKey, event.ctrlKey, event.metaKey, event.shiftKey].map(Number).join('');
  const mimes = event.items.map((it) => it.mime).join(',');
  return `${winner.actionId}|${String(viewId)}|${event.x},${event.y}|${mods}|${mimes}`;
}

export function dropPreview(): DropPreview {
  let key: string | null = null;
  let params: Record<string, unknown> | undefined;
  let shownAction: ResolveOnlyResult['action'] | null = null;
  let stop: (() => void) | null = null;

  const end = () => {
    key = null;
    params = undefined;
    shownAction = null;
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
    const next = keyOf(event, winner, ctx.viewId);
    // Params compare by value: a thunk may build a fresh object each call.
    if (next === key && winner.action === shownAction && deepEqual(params, winner.params)) return;
    end();
    key = next;
    params = winner.params;
    shownAction = winner.action;
    const { action } = winner;
    if (!action.preview) return;
    try {
      const params = immediateRunParams(event, winner.params, { action, binding: winner.binding, viewId: ctx.viewId, apple: ctx.apple });
      const out = action.preview(createActionDeps(action, ctx.depRegistry), params);
      stop = typeof out === 'function' ? out : null;
    } catch (err) {
      console.error(`weasel dispatcher: preview of "${action.id}" threw`, err);
    }
  };

  return { show, end };
}

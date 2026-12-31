/**
 * The preview of an OS drag still in flight: while it hovers the canvas, the
 * action its drop would run shows what that would do, through `Action.preview`.
 * A dragover never invokes the action, so this is the only place it is asked.
 */
import { deepEqual } from '@weasel-js/registry';
import type { Action } from '../../actions/action';
import { createActionDeps } from '../../actions/buildDeps';
import type { ActionDeps } from '../../actions/invoker';
import type { DispatcherContext, ResolveOnlyResult } from '../contract/dispatcherApi';
import { previewParams } from '../surface/inputFacts';
import type { InputEvent } from '../routes/matcher';

export interface DropPreview {
  /** Show `winner`'s preview of `event`, replacing what an earlier call showed.
   *  A repeat of the last call, which a stationary drag sends every few
   *  milliseconds, changes nothing: one that would hand the same action's
   *  preview equal params and the same deps. */
  show(event: Extract<InputEvent, { kind: 'drop' }>, winner: ResolveOnlyResult, ctx: DispatcherContext): void;
  /** Take the preview down. */
  end(): void;
}

/** Everything `Action.preview` is handed. */
interface Shown {
  action: Action;
  params: Record<string, unknown>;
  deps: ActionDeps;
}

/** Whether `a` and `b` would preview alike. Params compare by value, as a thunk or a dragover builds them afresh each
 *  time, with a file equal only to itself; a dep is what it is, and a list of them the same when its members are. */
function sameShown(a: Shown, b: Shown): boolean {
  return a.action === b.action && deepEqual(a.params, b.params)
    && (a.action.requires ?? []).every((name) => sameDep(a.deps[name], b.deps[name]));
}

const sameDep = (a: unknown, b: unknown): boolean => Object.is(a, b)
  || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Object.is(v, b[i])));

function run(stop: () => void): void {
  try {
    stop();
  } catch (err) {
    console.error('weasel dispatcher: a drop preview threw as it ended', err);
  }
}

export function dropPreview(): DropPreview {
  let shown: Shown | null = null;
  let stop: (() => void) | null = null;

  let revision = 0;
  const end = () => {
    revision++;
    shown = null;
    const s = stop;
    stop = null;
    if (s) run(s);
  };

  const show: DropPreview['show'] = (event, winner, ctx) => {
    const { action } = winner;
    const params = previewParams(event, winner.params, { action, binding: winner.binding, viewId: ctx.viewId, apple: ctx.apple });
    const next: Shown = { action, params, deps: createActionDeps(action, ctx.depRegistry) };
    if (shown && sameShown(shown, next)) return;
    const replacing = revision + 1;
    end();
    if (revision !== replacing) return;
    shown = next;
    if (!action.preview) return;
    try {
      const out = action.preview(next.deps, params);
      if (typeof out !== 'function') return;
      // The preview itself may have ended the drag, or shown another, whose own cleanup must stay.
      if (revision === replacing) stop = out;
      else run(out);
    } catch (err) {
      console.error(`weasel dispatcher: preview of "${action.id}" threw`, err);
    }
  };

  return { show, end };
}

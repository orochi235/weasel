/** Whether an action's invoker can run on an input at all, asked alike by a dispatch and a prediction of one. */
import type { Action } from '../actions/action';
import type { InputEvent } from './matcher';

/** `'misbound'`: an ongoing invoker on an input with no press to own (a hover) or that fires at press time. */
export type InvokerFit = 'fits' | 'misbound';

export function invokerFit(event: InputEvent, action: Action): InvokerFit {
  if (action.invoker?.timing !== 'ongoing') return 'fits';
  // A `pointerDown` binding fires at press time, on the same `pointer-<id>` gesture id the drag will use: an ongoing
  // handle opened there would make the drag's own dispatch find one in flight and silently do nothing.
  const misbound = event.kind === 'hover' || (event.kind === 'pointerdown' && event.stage === 'press');
  return misbound ? 'misbound' : 'fits';
}

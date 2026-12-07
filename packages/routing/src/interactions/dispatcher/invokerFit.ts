/** Whether an action's invoker can run on an input at all, asked alike by a dispatch and a prediction of one. */
import type { Action } from '../actions/action';
import type { InputEvent } from './matcher';

/** `'misbound'`: an ongoing invoker on an input with no press to own (a hover) or that fires at press time.
 *  `'wrong-stage'`: a carry stage the invoker's timing does not run at, which passes to the next candidate. */
export type InvokerFit = 'fits' | 'misbound' | 'wrong-stage';

/** Whether a carry's stage is one an action of this timing runs at: an ongoing action starts as the carry comes over
 *  or moves onto its target, an immediate one fires on the release. */
function carryStageFits(event: InputEvent, timing: 'immediate' | 'ongoing'): boolean {
  if (event.kind !== 'carry') return true;
  return timing === 'immediate' ? event.stage === 'drop' : event.stage === 'enter' || event.stage === 'move';
}

export function invokerFit(event: InputEvent, action: Action): InvokerFit {
  if (!action.invoker) return 'fits';
  if (!carryStageFits(event, action.invoker.timing)) return 'wrong-stage';
  if (action.invoker.timing !== 'ongoing') return 'fits';
  // A `pointerDown` binding fires at press time, on the same `pointer-<id>` gesture id the drag will use: an ongoing
  // handle opened there would make the drag's own dispatch find one in flight and silently do nothing.
  const misbound = event.kind === 'hover' || (event.kind === 'pointerdown' && event.stage === 'press');
  return misbound ? 'misbound' : 'fits';
}

/** Whether an action's invoker can run on an input at all, asked alike by a dispatch and a prediction of one. */
import type { Action } from '../../actions/action';
import type { InputEvent } from './matcher';

/** `'misbound'`: an ongoing invoker on a hover, which has no press to own.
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
  return event.kind === 'hover' ? 'misbound' : 'fits';
}

/** Whether a later input continues a gesture `event` starts: a press (to its release), a held key (to its keyup), a
 *  hand's multitouch (to its end) and a carry coming over or moving (to its drop or leave). Every other input — a key,
 *  a click, a double click, a long press, a context menu, a wheel, a pinch, a drop, a paste, a multitouch tap — is one
 *  shot, and an ongoing action it starts is committed at once. */
export function inputContinues(event: InputEvent): boolean {
  switch (event.kind) {
    case 'pointerdown':
      return true;
    case 'keyHeld':
      return event.phase === 'down';
    case 'multitouch':
      return event.end === undefined;
    case 'carry':
      return event.stage === 'enter' || event.stage === 'move';
    default:
      return false;
  }
}

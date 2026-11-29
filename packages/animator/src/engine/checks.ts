import type { Target } from '../target';
import { axesFor } from './offsets';
import { constantsFor } from './offsetPhysics';
import { checkTweenMs } from './tweenAnimation';

/** Throws where `animator.tween` on `target` would refuse these options, starting nothing: for a
 *  caller that must write something of its own, such as a history entry, only once the move can run. */
export function checkTargetTween<T>(target: Target<T>, o: { to: T; from?: T; ms: number }): void {
  checkTweenMs(o.ms);
  axesFor(target.axes, o.to, 'to');
  if (o.from !== undefined) axesFor(target.axes, o.from, 'from');
}

/** As {@link checkTargetTween}, for `animator.spring` on `target` toward `to`. */
export function checkTargetSpring<T>(
  target: Target<T>,
  o: { to: T; from?: T; preset?: string; stiffness?: number; damping?: number; mass?: number },
): void {
  constantsFor(o, 'spring', true);
  axesFor(target.axes, o.to, 'to');
  if (o.from !== undefined) axesFor(target.axes, o.from, 'from');
}

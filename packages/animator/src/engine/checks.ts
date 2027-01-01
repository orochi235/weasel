import { easeOutQuad } from '@weasel-js/geom';
import { stateOf, type Target } from '../target';
import { resolveKeyEasing } from '../timeline/keyEasing';
import type { TargetSpringOptions, TargetTweenOptions } from '../types';
import { axesFor, takeUp } from './offsets';
import { constantsFor } from './offsetPhysics';
import { checkTweenMs } from './tweenAnimation';
import { tweenPath } from './tweenPath';

/** Throws where `animator.tween` on `target` would refuse these options, starting nothing: for a
 *  caller that must write something of its own, such as a history entry, only once the move can run.
 *  Hand it the options the tween will be given. An `interpolate` or `interpolator` is asked for its start. */
export function checkTargetTween<T>(
  target: Target<T, string>, o: Pick<TargetTweenOptions<T>, 'to' | 'from' | 'ms' | 'easing' | 'interpolate' | 'interpolator'>,
): void {
  const { axes } = target;
  checkTweenMs(o.ms);
  axesFor(axes, o.to, 'to');
  if (o.from !== undefined) axesFor(axes, o.from, 'from');
  const easing = resolveKeyEasing(o.easing ?? easeOutQuad);
  if (o.interpolate || o.interpolator) {
    tweenPath(axes, o, o.from === undefined ? axes.from(takeUp(stateOf(target))) : o.from, easing, false);
  }
}

/** As {@link checkTargetTween}, for `animator.spring` on `target` toward `to`. */
export function checkTargetSpring<T>(
  target: Target<T, string>,
  o: Pick<TargetSpringOptions<T>, 'to' | 'from' | 'velocity' | 'preset' | 'stiffness' | 'damping' | 'mass'>,
): void {
  constantsFor(o, 'spring', true);
  axesFor(target.axes, o.to, 'to');
  if (o.from !== undefined) axesFor(target.axes, o.from, 'from');
  if (o.velocity !== undefined) axesFor(target.axes, o.velocity, 'velocity');
}

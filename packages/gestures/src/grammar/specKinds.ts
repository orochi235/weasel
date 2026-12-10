import type { GestureSpec } from '../ui/spec';
import type { GestureName } from './gestures';
import { getOwn } from '@weasel-js/registry';

type SpecKind = GestureSpec['kind'];

/** `GestureSpec.kind` → route-grammar gesture name. `keyUp` has no spec
 *  kind, so the reverse direction is not total. */
const SPEC_KIND_TO_GESTURE: Record<SpecKind, GestureName | undefined> = {
  key: 'keyDown',
  'keyHeld': 'keyHeld',
  wheel: 'wheel',
  pinch: 'pinch',
  click: 'click',
  doubleClick: 'doubleClick',
  contextMenu: 'contextMenu',
  longPress: 'longPress',
  drag: 'drag',
  pointerDown: 'pointerDown',
  hover: 'hover',
  multiTouch: 'multiTouch',
  multiTouchTap: 'multiTouchTap',
  drop: 'drop',
  carry: 'carry',
  paste: 'paste',
};

const GESTURE_TO_SPEC_KIND = new Map<GestureName, SpecKind>(
  (Object.entries(SPEC_KIND_TO_GESTURE) as [SpecKind, GestureName | undefined][])
    .filter((e): e is [SpecKind, GestureName] => e[1] !== undefined)
    .map(([kind, gesture]) => [gesture, kind]),
);

/** The route-grammar gesture a `GestureSpec.kind` routes as, or `undefined`
 *  for a kind the grammar has no name for. */
export function routeGestureForSpecKind(kind: GestureSpec['kind']): GestureName | undefined {
  return getOwn(SPEC_KIND_TO_GESTURE, kind);
}

/** The `GestureSpec.kind` a route-grammar gesture is written as, or
 *  `undefined` for a gesture no spec can express. */
export function specKindForRouteGesture(gesture: GestureName): GestureSpec['kind'] | undefined {
  return GESTURE_TO_SPEC_KIND.get(gesture);
}

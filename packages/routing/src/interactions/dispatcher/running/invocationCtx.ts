/** Builds the `InvocationCtx` an action's invoker is handed for one event. */
import type { ActionDeps, AffordanceHit, InvocationCtx, Point2 } from '../../actions/invoker';
import { resolveRoles } from '../../actions/modifierRoles';
import type { DispatcherContext } from '../contract/dispatcherApi';
import type { GestureFacts } from './gestureFacts';
import { arrivalOf, gatePointOf, pressAffordanceOf, worldPointOf } from '../surface/inputFacts';
import type { InputEvent } from '../routes/matcher';

/** A context for an invocation no pointer event drives, where world and
 *  screen coordinates mean nothing: a UI-driven handle, or a cancel-all. */
export function uiInvocationCtx(deps: ActionDeps, params?: Record<string, unknown>): InvocationCtx {
  return {
    world: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps,
    ...(params !== undefined ? { params } : {}),
  };
}

const UI_SOURCE_PARAMS = Symbol('UI source params');
type UiSourceCtx = InvocationCtx & { [UI_SOURCE_PARAMS]?: Record<string, unknown> };

export function withUiSourceParams(ctx: InvocationCtx, params: Record<string, unknown> | undefined): InvocationCtx {
  return { ...ctx, [UI_SOURCE_PARAMS]: params ?? {} } as UiSourceCtx;
}

/** A UI hold resolves its original control input afresh when it releases. */
export function uiSourceParams(ctx: InvocationCtx): Record<string, unknown> | undefined {
  return (ctx as UiSourceCtx)[UI_SOURCE_PARAMS] ?? ctx.params;
}

// The pointer in client pixels, where the event carries it. Not every kind
// does, which is why `ctx.screen` is optional.
export function clientPoint(ev: InputEvent): Point2 | undefined {
  // A wheel's and a pinch's `clientX`/`clientY` are view-local.
  if (ev.kind === 'wheel' || ev.kind === 'pinch') return ev.screen;
  const cx = (ev as { clientX?: number }).clientX;
  const cy = (ev as { clientY?: number }).clientY;
  return cx !== undefined && cy !== undefined ? { x: cx, y: cy } : undefined;
}

function pressDrag(
  event: InputEvent & { kind: 'pointerdown' | 'click' | 'doubleclick' | 'contextmenu' },
): Pick<InvocationCtx, 'world' | 'drag'> {
  // A click's own world point is `x`/`y` — the release — with the press
  // as the fallback for a consumer that wired neither.
  const sx = event.x ?? (event.kind === 'click' ? event.pressX : undefined) ?? 0;
  const sy = event.y ?? (event.kind === 'click' ? event.pressY : undefined) ?? 0;
  const affordance = pressAffordanceOf(event) as AffordanceHit | undefined;
  return {
    world: { x: sx, y: sy },
    drag: {
      start: { x: sx, y: sy },
      current: { x: sx, y: sy },
      delta: { x: 0, y: 0 },
      ...(affordance !== undefined ? { affordance } : {}),
    },
  };
}

type ToLocal = DispatcherContext['toLocal'];

// Both ends mapped now, so a host whose rect moved mid-drag still measures the pointer's travel.
function localDelta(toLocal: ToLocal, fromX: number, fromY: number, toX: number, toY: number): Point2 | undefined {
  if (!toLocal) return { x: toX - fromX, y: toY - fromY };
  const a = toLocal(fromX, fromY);
  const b = toLocal(toX, toY);
  if (!a || !b) return undefined;
  return { x: b.x - a.x, y: b.y - a.y };
}

export function dragScreenDelta(
  { clientX, clientY }: InputEvent & { kind: 'pointermove' | 'pointerup' },
  { origin, screenDelta }: GestureFacts,
  toLocal: ToLocal,
): Point2 | undefined {
  if (clientX === undefined || clientY === undefined || origin?.clientX === undefined || origin.clientY === undefined) {
    return undefined;
  }
  return localDelta(toLocal, origin.clientX, origin.clientY, clientX, clientY) ?? screenDelta;
}

function pumpDrag(
  event: InputEvent & { kind: 'pointermove' | 'pointerup' },
  facts: GestureFacts,
  toLocal: ToLocal,
): Pick<InvocationCtx, 'world' | 'drag'> {
  const cx = event.x;
  const cy = event.y;
  const origin = facts.origin;
  const ox = origin?.x ?? cx;
  const oy = origin?.y ?? cy;
  // The live accumulator: copying it on every move would be quadratic. `endingCtx` copies it for an `onEnd`.
  const points = facts.points;
  const screenDelta = dragScreenDelta(event, facts, toLocal);
  return {
    world: { x: cx, y: cy },
    drag: {
      start: { x: ox, y: oy },
      current: { x: cx, y: cy },
      delta: { x: cx - ox, y: cy - oy },
      ...(screenDelta ? { screenDelta } : {}),
      ...(points !== undefined ? { points } : {}),
    },
  };
}

// A cancel carries no point: the drag ends where it last was, with the trail it had drawn.
function cancelDrag(facts: GestureFacts): Pick<InvocationCtx, 'world' | 'drag'> | undefined {
  const { origin, points } = facts;
  if (!origin) return undefined;
  const last = points?.at(-1) ?? origin;
  return {
    world: { x: last.x, y: last.y },
    drag: {
      start: { x: origin.x, y: origin.y },
      current: { x: last.x, y: last.y },
      delta: { x: last.x - origin.x, y: last.y - origin.y },
      ...(facts.screenDelta ? { screenDelta: facts.screenDelta } : {}),
      ...(points !== undefined ? { points: [...points] } : {}),
    },
  };
}

function multiTouchOf(
  event: InputEvent & { kind: 'multitouch' },
  facts: GestureFacts,
): NonNullable<InvocationCtx['multiTouch']> {
  const ending = event.end !== undefined;
  const centroid = event.centroid ?? (ending ? facts.centroid : undefined) ?? { x: 0, y: 0 };
  const measuredSpread = event.spread ?? (ending ? facts.spread : undefined);
  const spread = measuredSpread ?? 1;
  const { startSpread } = facts;
  return {
    centroid,
    spread,
    rotation: facts.rotation ?? 0,
    // Pinch geometry, on a move or end of a running gesture.
    ...(startSpread !== undefined && measuredSpread !== undefined
      ? { pinch: { startSpread, currentSpread: spread, centroid } }
      : {}),
  };
}

/** `ctx` as an `onEnd` is handed it: with its own copy of the trail, which an action is entitled to keep, rather
 *  than the accumulator its `onMove` calls were handed and the dispatcher clears once it returns. */
export function endingCtx(ctx: InvocationCtx): InvocationCtx {
  const points = ctx.drag?.points;
  return points === undefined ? ctx : { ...ctx, drag: { ...ctx.drag!, points: [...points] } };
}

/**
 * The context for `event`. `viewId` is the view the input landed in, left
 * off when `undefined`; `facts` are what the dispatcher remembers of the
 * gesture the event belongs to.
 */
export function buildInvocationCtx(
  event: InputEvent,
  deps: ActionDeps,
  viewId: string | null | undefined,
  facts: GestureFacts = {},
  toLocal?: ToLocal,
): InvocationCtx {
  const base: InvocationCtx = {
    world: worldPointOf(event) ?? { x: 0, y: 0 },
    modifiers: { alt: event.altKey, ctrl: event.ctrlKey, meta: event.metaKey, shift: event.shiftKey },
    deps,
    ...(viewId !== undefined ? { viewId } : {}),
  };
  const gatePoint = gatePointOf(event);
  if (gatePoint) base.gatePoint = gatePoint;
  const screen = clientPoint(event);
  if (screen) base.screen = screen;
  // `'mod'` was resolved when the gesture began, so the platform is moot here.
  if (facts.roleKeys) base.roles = resolveRoles(facts.roleKeys, base.modifiers, false);

  if (event.kind === 'key') {
    base.key = { key: event.key, repeat: event.repeat ?? false };
  } else if (event.kind === 'keyHeld') {
    base.key = { key: event.key, repeat: false };
  } else if (event.kind === 'wheel') {
    base.wheel = { deltaX: event.deltaX, deltaY: event.deltaY, deltaZ: 0 };
  } else if (event.kind === 'pinch') {
    base.pinch = { scale: event.scale, rotation: event.rotation };
  } else if (
    event.kind === 'pointerdown'
    || event.kind === 'click'
    || event.kind === 'doubleclick'
    || event.kind === 'contextmenu'
  ) {
    Object.assign(base, pressDrag(event));
  } else if (event.kind === 'pointermove' || event.kind === 'pointerup') {
    Object.assign(base, pumpDrag(event, facts, toLocal));
    if (event.kind === 'pointerup' && event.unseen === true) base.unseenRelease = true;
  } else if (event.kind === 'pointercancel') {
    Object.assign(base, cancelDrag(facts));
  } else if (event.kind === 'multitouch') {
    base.multiTouch = multiTouchOf(event, facts);
  } else if (event.kind === 'carry') {
    base.carry = { type: event.type, value: event.value };
  } else if (event.kind === 'drop' || event.kind === 'paste') {
    base.arrival = arrivalOf(event);
  }
  if (facts.watch && base.drag) base.drag.watch = facts.watch;
  return base;
}

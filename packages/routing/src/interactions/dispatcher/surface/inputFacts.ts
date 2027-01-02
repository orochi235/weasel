/** What the dispatcher reads straight off an input event. */
import type { BodyKind, BodyTarget, CarriedItem, IngestItem } from '@weasel-js/gestures';
import type { Action, Carried } from '../../actions/action';
import type { GestureBinding } from '../../actions/binding';
import type { PreviewParamsOf } from '../../actions/defineAction';
import { platformRoleKeys, resolveRoles, roleKeysOf } from '../../actions/modifierRoles';
import type { InvocationCtx, WorldPoint } from '../../actions/invoker';
import type { ModifierState } from '../../../vocabulary';
import type { InputEvent } from '../routes/matcher';

/**
 * Modifier flags as an immediate invoker sees them, in the kit's
 * `ModifierState` spelling rather than the DOM's `*Key` one.
 *
 * Most actions should still express modifier semantics as separate bindings
 * with `opts.params` — that is what makes them visible to conflict detection
 * and the inspector. This is for the cases where the modifier is data rather
 * than a route.
 */
export function modifierStateOf(e: {
  altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean;
}): ModifierState {
  return { alt: e.altKey, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey };
}

/** Whether every live binding that matches `event` runs, where any other input goes to the first that takes it: a hover
 *  claims nothing. */
export function isBroadcast(event: InputEvent): boolean {
  return event.kind === 'hover';
}

/** The world point an event landed on: `Action.enabled`'s position argument
 *  (but a double-click's, {@link gatePointOf}), and the `world` an immediate invoker's params carry. Undefined for events
 *  with no position (keys, pastes, multitouch). */
export function worldPointOf(event: InputEvent): { x: number; y: number } | undefined {
  switch (event.kind) {
    case 'pointerdown':
    case 'hover':
    case 'longpress':
    case 'click':
    case 'doubleclick':
    case 'contextmenu':
    case 'drop':
      return event.x !== undefined && event.y !== undefined ? { x: event.x, y: event.y } : undefined;
    case 'carry':
      return { x: event.x, y: event.y };
    case 'wheel':
    case 'pinch':
      return event.x !== undefined && event.y !== undefined ? { x: event.x, y: event.y } : undefined;
    default:
      return undefined;
  }
}

export function pressAffordanceOf(event: InputEvent) {
  return event.kind === 'pointerdown' || event.kind === 'click' || event.kind === 'doubleclick' || event.kind === 'contextmenu'
    ? event.affordance
    : undefined;
}

/** The point `Action.enabled` is asked at: where the event landed, but for a double-click its press, where its target
 *  was classified, so a release drifting off the body the binding matched does not decline it. */
export function gatePointOf(event: InputEvent): { x: number; y: number } | undefined {
  if (event.kind === 'doubleclick' && event.pressX !== undefined && event.pressY !== undefined) {
    return { x: event.pressX, y: event.pressY };
  }
  return worldPointOf(event);
}

/** The recognizer press that produced the event, when the event has one. */
export function pressIdOf(event: InputEvent): number | undefined {
  return event.kind === 'pointerdown' || event.kind === 'click' || event.kind === 'doubleclick' ? event.pressId : undefined;
}

/** What a drop, a paste or a carry brings, for `Action.enabled`'s `carried`
 *  argument. Undefined for every other event. */
export function carriedBy(event: InputEvent): Carried | undefined {
  if (event.kind === 'carry') return { items: [], carry: { type: event.type, value: event.value } };
  return event.kind === 'drop' || event.kind === 'paste' ? { items: event.items } : undefined;
}

/** The items a drop or a paste brings, and which of the two it was: `InvocationCtx.arrival`, and `items` and `via` of
 *  an immediate invoker's params. */
export function arrivalOf(event: InputEvent & { kind: 'drop' | 'paste' }): NonNullable<InvocationCtx['arrival']> {
  const items: readonly CarriedItem[] = event.items;
  return { items: items.filter(isRead), via: event.kind };
}

/**
 * What the dispatcher puts in an immediate invoker's `params`, beneath the
 * binding's own params, which win on a clash. Each field is present only for
 * the events that carry it. `run` takes the bag as `Record<string, unknown>`,
 * so a reader casts it to this.
 */
export type ImmediateParams = {
  /** Where the event landed; a click's release. */
  world?: WorldPoint;
  /** Where a click's or a double-click's press landed. Geometry placed at a
   *  click pins here, so the drift between press and release can't move a
   *  snapped point. */
  press?: WorldPoint;
  pressId?: number;
  clientX?: number;
  clientY?: number;
  deltaX?: number;
  deltaY?: number;
  /** A wheel's: the unit its source counted `deltaX`/`deltaY` in before they became px, as `WheelEvent.deltaMode`. */
  deltaMode?: number;
  scale?: number;
  rotation?: number;
  affordance?: unknown;
  bodyTarget?: BodyTarget;
  bodyKind?: BodyKind;
  mods?: ModifierState;
  /** Which of the action's modifier roles `mods` hold, tunings and the binding's
   *  `opts.roles` applied, as `InvocationCtx.roles`; for an action that declares roles. */
  roles?: Readonly<Record<string, boolean>>;
  /** A hover's: whether a button was down. */
  held?: boolean;
  /** A key's: set on an autorepeat, so an action that toggles can run once per press. */
  repeat?: boolean;
  carry?: { type: string; value: unknown };
  items?: readonly IngestItem[];
  via?: 'drop' | 'paste';
  /** The view the input landed in, as `InvocationCtx.viewId` names it. */
  viewId?: string | null;
};

const at = (event: InputEvent): { world?: WorldPoint } => {
  const world = worldPointOf(event);
  return world ? { world } : {};
};

/**
 * The params an immediate invoker runs with: what the event carries, its modifiers among them, under
 * the binding's own `resolved` params. An immediate invoker gets `(deps, params)` and no
 * `InvocationCtx`, so this is where it reads deltas and positions.
 */
export function immediateParams(
  event: InputEvent,
  resolved: Record<string, unknown> | undefined,
): PreviewParamsOf<ImmediateParams> & Record<string, unknown> {
  return { ...carried(event), mods: modifierStateOf(event), ...resolved };
}

/** What an immediate action's params are built for: the action, its binding and the routed view. */
type ParamsFor = { action: Action; binding: GestureBinding; viewId: string | null | undefined; apple: boolean };

/**
 * Everything an immediate `action` bound by `binding` runs with for `event`: {@link immediateParams}, the routed
 * view's id, and the roles the action's modifiers hold. A drop's or a paste's items are only those that were read.
 */
export function immediateRunParams(
  event: InputEvent, resolved: Record<string, unknown> | undefined, run: ParamsFor,
): PreviewParamsOf<ImmediateParams> & Record<string, unknown> {
  return { ...previewParams(event, undefined, run), ...readItems(event), ...resolved };
}

/** What a drop's preview is shown with: what {@link immediateRunParams} gives the run, but with items still
 *  pending as the drag reports them. */
export function previewParams(
  event: InputEvent, resolved: Record<string, unknown> | undefined, run: ParamsFor,
): PreviewParamsOf<ImmediateParams> & Record<string, unknown> {
  const mods = modifierStateOf(event);
  const keys = roleKeysOf(run.action.modifierRoles, run.binding.opts?.roles);
  return {
    ...carried(event), mods,
    ...(run.viewId !== undefined ? { viewId: run.viewId } : {}),
    ...(keys ? { roles: resolveRoles(platformRoleKeys(keys, run.apple), mods, false) } : {}),
    ...resolved,
  };
}

/** Whether `item` has contents: anything but what a drag still in flight reports as pending. */
const isRead = (item: CarriedItem): item is IngestItem => !('pending' in item);

/** The items a drop or a paste brings that have contents, which are all a run gets. */
function readItems(event: InputEvent): { items?: readonly IngestItem[] } {
  if (event.kind !== 'drop' && event.kind !== 'paste') return {};
  const items: readonly CarriedItem[] = event.items;
  return { items: items.filter(isRead) };
}

type Landed = Extract<InputEvent, { kind: 'click' | 'doubleclick' | 'contextmenu' | 'pointerdown' | 'longpress' | 'hover' | 'carry' }>;

/** Where a pointer event landed and what it landed on. */
function landed(event: Landed): ImmediateParams {
  const pressId = pressIdOf(event);
  return {
    ...(pressId !== undefined ? { pressId } : {}),
    ...at(event),
    clientX: event.clientX, clientY: event.clientY,
    ...under(event),
  };
}

/** What a pointer event landed on. */
function under(event: Landed | Extract<InputEvent, { kind: 'wheel' | 'pinch' }>): ImmediateParams {
  return { affordance: event.affordance, bodyTarget: event.bodyTarget, bodyKind: event.bodyKind };
}

function carried(event: InputEvent): PreviewParamsOf<ImmediateParams> {
  switch (event.kind) {
    case 'wheel':
      return {
        deltaX: event.deltaX, deltaY: event.deltaY,
        ...(event.deltaMode !== undefined ? { deltaMode: event.deltaMode } : {}),
        clientX: event.clientX, clientY: event.clientY,
        ...at(event),
        ...under(event),
      };
    case 'pinch':
      return {
        scale: event.scale, rotation: event.rotation,
        clientX: event.clientX, clientY: event.clientY,
        ...at(event),
        ...under(event),
      };
    case 'click':
    case 'doubleclick':
      return {
        ...landed(event),
        ...(event.pressX !== undefined && event.pressY !== undefined
          ? { press: { x: event.pressX, y: event.pressY } } : {}),
      };
    // Only a `stage: 'press'` pointerdown reaches an immediate invoker: the
    // buffered copy matches `drag` specs, which are ongoing.
    case 'contextmenu':
    case 'pointerdown':
    case 'longpress':
      return landed(event);
    case 'hover':
      return { ...landed(event), held: event.held === true };
    case 'carry':
      return { ...landed(event), carry: { type: event.type, value: event.value } };
    // Every item, pending ones too, as a drop's preview is shown with; a run's params take only the read ones.
    case 'drop':
      return { items: event.items, via: event.kind, ...at(event), clientX: event.clientX, clientY: event.clientY };
    case 'paste':
      return { items: event.items, via: event.kind, ...at(event) };
    case 'key':
      return event.repeat ? { repeat: true } : {};
    default:
      return {};
  }
}

import type { EventModifiers, InputEvent } from '../ui/inputEvent';
import { isApplePlatform, modHeld, modKey } from '../ui/platform';
import { getGestureDescriptor, type GestureName } from './gestures';
import { keyRouteName } from './keyRouteGrammar';
import type { ModRequirement, ParsedModifiers, ParsedRoute, PhaseAtom } from './routeGrammar';
import { encodeMimeList } from './routeEscape';
import { UNKNOWN_MIME } from '../ui/ingestTypes';

/** Any tool, in any phase: an event does not say which tool a binding for it would belong to. A fresh atom each call,
 *  since a caller may edit the route it is handed. */
function anyPhase(): PhaseAtom[] {
  return [{ channel: '*', phase: '*' }];
}

/** The modifiers an event holds, each required. The platform's command key, Cmd or Ctrl, is written `mod`; the
 *  other of the two, such as Ctrl on a Mac, keeps its own name. */
export function heldModifiersOf(e: EventModifiers, apple: boolean = isApplePlatform()): ParsedModifiers {
  const mods: ParsedModifiers = {};
  if (modHeld(e, apple)) mods.mod = 'required';
  if (e.shiftKey) mods.shift = 'required';
  if (e.altKey) mods.alt = 'required';
  if (modHeld(e, !apple)) mods[modKey(!apple)] = 'required';
  return mods;
}

/** What a route writes for one event: its gesture, arg, and a hover's held button. */
interface EventGesture { gesture: GestureName; arg?: string; held?: ModRequirement }

/** The MIME list a drop or paste of `mimes` matches: every type it holds, or `*` when one is empty or not yet known,
 *  or there are none, since no glob is then sure to pass. */
function mimeArg(mimes: readonly string[]): string {
  if (mimes.length === 0 || mimes.some((m) => m.trim() === '' || m === UNKNOWN_MIME)) return '*';
  return encodeMimeList([...new Set(mimes)]);
}

/**
 * The gesture an event is, with its arg, or `null` for an event no untargeted route matches. Held to one contract:
 * otherwise `matchSpec(e, routeToSpec(route))` holds for the route {@link inputRouteOf} builds from it.
 */
function gestureOf(e: InputEvent): EventGesture | null {
  switch (e.kind) {
    // A press goes out twice: once at once, and again as the start of a drag once it travels. Only a primary press
    // is a `pointerDown`, and a drag never takes the eager one.
    case 'pointerdown':
      if (e.stage !== 'press') return { gesture: 'drag', arg: e.pointerButton ?? 'primary' };
      return (e.pointerButton ?? 'primary') === 'primary' ? { gesture: 'pointerDown' } : null;
    case 'click': return { gesture: 'click' };
    case 'doubleclick': return { gesture: 'doubleClick' };
    case 'contextmenu': return { gesture: 'contextMenu' };
    case 'longpress': return { gesture: 'longPress' };
    case 'wheel': return { gesture: 'wheel', arg: e.deltaY < 0 ? 'up' : e.deltaY > 0 ? 'down' : '*' };
    case 'pinch': return { gesture: 'pinch', arg: e.scale > 1 ? 'out' : e.scale < 1 ? 'in' : '*' };
    case 'key': return { gesture: 'keyDown', arg: keyRouteName(e.key) };
    // A held key's release is the dispatcher's to track, and no spec matches it.
    case 'keyHeld': return e.phase === 'down' ? { gesture: 'keyHeld', arg: keyRouteName(e.key) } : null;
    // The event ending a running gesture starts nothing.
    case 'multitouch': return e.end === undefined ? { gesture: 'multiTouch', arg: String(e.fingers) } : null;
    case 'multitouchtap': return { gesture: 'multiTouchTap', arg: String(e.fingers) };
    case 'hover':
      if (!e.off) return { gesture: 'hover', ...(e.held === true ? { held: 'required' as const } : {}) };
      // An untargeted leave is the surface's own exit: one with somewhere it left, not a crossing into another view.
      return e.from !== undefined && e.crossed !== true ? { gesture: 'hover', arg: 'leave' } : null;
    // A carry's leave belongs to the handle in flight, and its move only to a spec with a target.
    case 'carry': return e.stage === 'enter' || e.stage === 'drop' ? { gesture: 'carry', arg: mimeArg([e.type]) } : null;
    case 'drop': return { gesture: 'drop', arg: mimeArg(e.items.map((it) => it.mime)) };
    case 'paste': return { gesture: 'paste', arg: mimeArg(e.items.map((it) => it.mime)) };
    case 'pointermove':
    case 'pointerup':
    case 'pointercancel':
      return null;
    default: {
      const _exhaustive: never = e;
      void _exhaustive;
      return null;
    }
  }
}

/**
 * The route an input event matches, as narrow as a route can write it: its gesture and arg, and the modifiers it
 * holds ({@link heldModifiersOf}), and a hover's held button. It leaves the phase and the target open, since which tool
 * is active and what is under the pointer are for the surface to say. `null` exactly when no untargeted route matches
 * the event, such as a pointer move, a multi-touch gesture's end, or a carry's leave; otherwise
 * `matchSpec(e, routeToSpec(route))` holds. A drop or paste names every MIME type it holds, or `*` when one is not
 * known yet.
 */
export function inputRouteOf(e: InputEvent, apple: boolean = isApplePlatform()): ParsedRoute | null {
  const found = gestureOf(e);
  if (!found) return null;
  return {
    phases: anyPhase(),
    gesture: found.gesture,
    arg: found.arg,
    target: getGestureDescriptor(found.gesture).hasTarget ? '*' : undefined,
    modifiers: heldModifiersOf(e, apple),
    ...(found.held ? { held: found.held } : {}),
  };
}

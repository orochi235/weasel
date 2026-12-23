import { heldModifiersOf } from '@weasel-js/gestures';
import type {
  ClickSpec, ContextMenuSpec, DoubleClickSpec, DragSpec, EventModifiers, KeyHeldSpec, KeySpec, ModSpec,
} from '@weasel-js/gestures';

/** A spec kind a binding editor can capture. */
export type CaptureKind = 'key' | 'keyHeld' | 'click' | 'doubleClick' | 'drag' | 'contextMenu';

/** What `captureGesture` resolves to. */
export type CapturedSpec = KeySpec | KeyHeldSpec | ClickSpec | DoubleClickSpec | DragSpec | ContextMenuSpec;

/** An event's modifiers as a spec's, with the platform's primary one as `mod`. */
function modSpecOf(e: EventModifiers, apple: boolean): ModSpec | undefined {
  const held = Object.keys(heldModifiersOf(e, apple));
  return held.length > 0 ? Object.fromEntries(held.map((name) => [name, true])) : undefined;
}

export function specOf<K extends CapturedSpec['kind']>(kind: K, e: EventModifiers, apple: boolean): { kind: K; mods?: ModSpec } {
  const mods = modSpecOf(e, apple);
  return mods ? { kind, mods } : { kind };
}

/** Keep an event from the page, the other listeners on the same target included. */
export const take = (e: Event): void => { e.preventDefault(); e.stopImmediatePropagation(); };

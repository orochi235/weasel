/** Each DOM input event as the `RecordedEvent` a recording keeps of it. */
import { foldKey } from '@weasel-js/gestures';
import {
  MOD_ALT, MOD_ALTGRAPH, MOD_CTRL, MOD_META, MOD_SHIFT,
  type PointerType, type RecordedClipboardItem, type RecordedDrop, type RecordedEvent, type RecordedPaste, type RecordedPinch, type RecordedPointer,
} from './recording';

/** The physical key a key event names: its `code`, or with none its `key` case-folded, since Shift pressed mid-hold
 *  changes the `key` its release reports. */
export const physicalKeyOf = (e: { code?: string; key?: string }): string => e.code || foldKey(e.key ?? '');

/** What an event's `target` is recorded as. */
export type Target = RecordedEvent['target'];

/** `e`'s modifiers as the `m` bitmask; an empty object when none is held, so the spread
 *  omits the field entirely (no `:0` in the JSON). */
export function modifiersOf(e: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'getModifierState'>): { m?: number } {
  const m =
    (e.altKey ? MOD_ALT : 0) |
    (e.ctrlKey ? MOD_CTRL : 0) |
    (e.metaKey ? MOD_META : 0) |
    (e.shiftKey ? MOD_SHIFT : 0) |
    (e.getModifierState('AltGraph') ? MOD_ALTGRAPH : 0);
  return m === 0 ? {} : { m };
}

/** A pen's stylus state, which a pressure-sensitive stroke reads; nothing for other pointers. */
export function penOf(pe: PointerEvent): Pick<RecordedEvent, 'pressure' | 'tiltX' | 'tiltY' | 'twist'> {
  if (pe.pointerType !== 'pen') return {};
  return { pressure: pe.pressure, tiltX: pe.tiltX, tiltY: pe.tiltY, twist: pe.twist };
}

/** A press, release or cancel, with everything a replay needs to rebuild it. */
export function pressRecordOf(type: PointerType, pe: PointerEvent, t: number, target: Target): RecordedPointer {
  return {
    type,
    t,
    clientX: pe.clientX,
    clientY: pe.clientY,
    button: pe.button,
    buttons: pe.buttons,
    ...modifiersOf(pe),
    pointerType: pe.pointerType,
    pointerId: pe.pointerId,
    ...(pe.isPrimary ? {} : { isPrimary: false }),
    ...penOf(pe),
    target,
  };
}

/** Where a move stands among the presses held when it was recorded. */
export interface MoveContext {
  /** The latest pointer held, if any. */
  latest: number | undefined;
  /** Whether the move's own pointer is held. */
  held: boolean;
  /** Whether its buttons differ from its press's, or changed on this move. */
  chord: boolean;
}

/** A move. A held pointer's `pointerType` doesn't change from its pointerdown, and `button`/`buttons`
 *  only when another button is pressed or released mid-drag, so a move carries them only then
 *  (`chord`) and replay otherwise takes them from the press. `pointerId` names that press unless
 *  it is `latest`, the latest one held, which replay assumes when it is absent. A pointer no press
 *  speaks for, as a hovering pen, names itself, past what replay assumes (`mouse` pointer 1). */
export function moveRecordOf(pe: PointerEvent, t: number, target: Target, at: MoveContext): RecordedEvent {
  const named = at.held ? at.latest !== undefined && at.latest !== pe.pointerId : at.latest !== undefined || pe.pointerId !== 1;
  return {
    type: 'pointermove',
    t,
    clientX: pe.clientX,
    clientY: pe.clientY,
    ...(at.chord ? { button: pe.button, buttons: pe.buttons } : {}),
    ...modifiersOf(pe),
    ...penOf(pe),
    ...(!at.held && pe.pointerType !== 'mouse' ? { pointerType: pe.pointerType } : {}),
    ...(!at.held && (!pe.isPrimary || at.latest !== undefined) ? { isPrimary: pe.isPrimary } : {}),
    ...(named ? { pointerId: pe.pointerId } : {}),
    target,
  };
}

export function menuRecordOf(e: MouseEvent, t: number, target: Target): RecordedEvent {
  const { pointerId, pointerType } = e as Partial<PointerEvent>;
  return {
    ...(typeof pointerId === 'number' && typeof pointerType === 'string' ? { pointerId, pointerType } : {}),
    type: 'contextmenu', t, target, clientX: e.clientX, clientY: e.clientY,
    button: e.button, buttons: e.buttons, ...modifiersOf(e),
  };
}

/** A paste, with its clipboard's flavors copied now, while they are readable: each string type's text, and each
 *  file. Null when the clipboard holds nothing. */
export function pasteRecordOf(e: ClipboardEvent, t: number, target: Target): RecordedPaste | null {
  const items = transferItems(e.clipboardData);
  return items.length === 0 ? null : { type: 'paste', t, items, target };
}

export function dropRecordOf(e: DragEvent, t: number): RecordedDrop | null {
  const items = transferItems(e.dataTransfer);
  return items.length === 0 ? null : {
    type: 'drop', t, items, target: 'canvas', clientX: e.clientX, clientY: e.clientY, ...modifiersOf(e),
  };
}

function transferItems(cd: DataTransfer | null): RecordedClipboardItem[] {
  if (!cd) return [];
  const items: RecordedClipboardItem[] = [];
  for (const type of Array.from(cd.types ?? [])) {
    if (type !== 'Files') items.push({ kind: 'string', type, data: cd.getData(type) });
  }
  for (const file of Array.from(cd.files ?? [])) items.push({ kind: 'file', type: file.type, name: file.name, file });
  return items;
}

export function pinchRecordOf(type: RecordedPinch['type'], e: Event, t: number, canvas: Element): RecordedPinch {
  const sample = e as Event & Partial<Pick<RecordedPinch, 'clientX' | 'clientY' | 'scale' | 'rotation'>> & Partial<KeyboardEvent>;
  const rect = sample.clientX === undefined || sample.clientY === undefined ? canvas.getBoundingClientRect() : undefined;
  return {
    type, t, target: 'canvas',
    clientX: sample.clientX ?? (rect ? rect.left + rect.width / 2 : 0),
    clientY: sample.clientY ?? (rect ? rect.top + rect.height / 2 : 0),
    scale: sample.scale ?? 1, rotation: sample.rotation ?? 0,
    ...modifiersOf({
      altKey: !!sample.altKey, ctrlKey: !!sample.ctrlKey, metaKey: !!sample.metaKey, shiftKey: !!sample.shiftKey,
      getModifierState: (key) => sample.getModifierState?.(key) ?? false,
    }),
  };
}

export function wheelRecordOf(we: WheelEvent, t: number, target: Target): RecordedEvent {
  return {
    type: 'wheel',
    t,
    clientX: we.clientX,
    clientY: we.clientY,
    deltaX: we.deltaX,
    deltaY: we.deltaY,
    ...(we.deltaMode ? { deltaMode: we.deltaMode } : {}),
    ...modifiersOf(we),
    target,
  };
}

export function keyRecordOf(type: 'keydown' | 'keyup', ke: KeyboardEvent, t: number, target: Target): RecordedKey {
  return {
    type,
    t,
    key: ke.key,
    ...(ke.code ? { code: ke.code } : {}),
    ...(ke.repeat ? { repeat: true } : {}),
    ...modifiersOf(ke),
    target,
  };
}

export type RecordedKey = Extract<RecordedEvent, { key: string }>;

export function keyReleases(held: Iterable<RecordedKey>): RecordedKey[] {
  const remaining = new Set(held);
  return [...remaining].map((down) => {
    remaining.delete(down);
    let m = 0;
    for (const key of remaining) {
      switch (key.key) {
        case 'Alt': m |= MOD_ALT; break;
        case 'Control': m |= MOD_CTRL; break;
        case 'Meta': m |= MOD_META; break;
        case 'Shift': m |= MOD_SHIFT; break;
        case 'AltGraph': m |= MOD_ALTGRAPH; break;
      }
    }
    return {
      type: 'keyup', key: down.key, t: down.t, target: down.target,
      ...(down.code ? { code: down.code } : {}),
      ...(m ? { m } : {}),
    };
  });
}

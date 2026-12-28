import { getOwn } from '@weasel-js/registry';
/** The ongoing handles a dispatcher has in flight, keyed by gesture id. */
import { cursorCss, type CursorSpec } from '@weasel-js/cursor';
import { actionCursor, type Action } from '../actions/action';
import type { OngoingHandle, Point2 } from '../actions/invoker';
import { isKeyHeldGestureId } from './gestureIds';
import type { GestureRecord } from './gestureRecord';

const EMPTY_ENGAGED: ReadonlySet<string> = new Set();

/** The channel a gesture no entry owns is engaged on: an ambient action's drag or a
 *  UI-driven one. No entry has this id, so only the any-channel (`'*'`) phase
 *  atoms see it. A held key no entry owns, such as an offhand tool's, engages
 *  nothing: holding Shift for one must leave Alt free to hold another. */
export const UNOWNED_CHANNEL = '*unowned';

export interface InFlightGestures {
  /** Live: it changes as gestures open and end. */
  readonly handles: ReadonlyMap<string, OngoingHandle>;
  /**
   * Put `handle` in flight, in a slot nothing holds. `ownerId` is the entry whose binding opened it,
   * `null` for an ambient action or a UI-driven handle. `false` when the handle left flight again while its
   * `subscribe` ran (a listener canceled it), which ended it already; a throw from `subscribe` after that is
   * logged. Otherwise throws what `subscribe` throws, the handle out of flight and not yet ended.
   */
  open(gestureId: string, handle: OngoingHandle, ownerId: string | null, by?: OpenedBy): boolean;
  /** Identity of the gesture occupying this slot, even when it has no record. */
  slotOf(gestureId: string): GestureSlot | undefined;
  /** Whether the gesture in flight under `gestureId` was opened by an `over` binding. */
  openedOver(gestureId: string): boolean;
  /** The record of the gesture in flight under `gestureId`: none for a UI control's handle. */
  recordOf(gestureId: string): GestureRecord | undefined;
  /** Whether the drag in flight under `gestureId` is still held by its threshold, and a move to client point `at`
   *  would start its action. */
  crossedBy(gestureId: string, at: Point2 | undefined): boolean;
  /** Take a gesture out of flight, returning its handle so the caller can end it. */
  take(gestureId: string, expected?: GestureSlot): OngoingHandle | undefined;
  /** Take every gesture out of flight. */
  takeAll(keep?: (gestureId: string) => boolean): Array<[string, OngoingHandle]>;
  /** The ids of the entries that own a gesture in flight, and {@link UNOWNED_CHANNEL}
   *  for one no entry owns: the matcher's `engagedChannels`. */
  engagedOwners(): ReadonlySet<string>;
  /** What the gesture begun last currently is, where its handle or action says. See
   *  `OngoingHandle.cursor` and `Action.activeCursor`. */
  cursor(): CursorSpec | null;
  /** The gesture begun last. */
  latest(): { kind: string | null; id: string | null };
}

/** What opened a gesture in flight. */
export interface OpenedBy {
  /** Whose handle it is, where a cursor may be read from it. */
  action?: Action;
  /** The params of the binding that opened it, as they are now: what a function `Action.cursor` is resolved with. */
  params?(): Record<string, unknown> | undefined;
  /** Its binding is live only while the pointer is over the surface (`BindingOptions.over`). */
  over?: boolean;
  /** Whether the action has started: one held by its drag threshold shows no cursor of its own until it has. */
  started?(): boolean;
  /** For an action held by its drag threshold: whether a move to a client point would start it. */
  crossedBy?(at: Point2 | undefined): boolean;
  /** Told once the gesture has left flight, before its handle's `onEnd`. */
  left?(): void;
  /** The gesture's own record, in its slot before the handle is subscribed to. */
  record?: GestureRecord;
}

/** One gesture in flight. */
export interface GestureSlot {
  readonly handle: OngoingHandle;
  readonly by: OpenedBy;
}

interface Slot extends GestureSlot {
  ownerId: string | null;
  off?: () => void;
}

/** In-flight handles, `changed` called when one of them says what it shows changed (`OngoingHandle.subscribe`). */
export function createInFlightGestures(changed: () => void = () => {}): InFlightGestures {
  const handles = new Map<string, OngoingHandle>();
  const slots = new Map<string, Slot>();

  /** An unsubscribe is the handle's code, so a throw is logged rather than left to stop whatever was taking it
   *  out of flight. */
  const unsubscribe = (gestureId: string, off: (() => void) | undefined): void => {
    try { off?.(); }
    catch (err) { console.error(`weasel dispatcher: gesture "${gestureId}" threw on unsubscribe`, err); }
  };
  /** Empty `gestureId`'s slot, returning it for the caller to {@link settle} once nothing is half-taken. */
  const detach = (gestureId: string): Slot | undefined => {
    const slot = slots.get(gestureId);
    handles.delete(gestureId);
    slots.delete(gestureId);
    return slot;
  };
  /** Unsubscribe from a handle out of flight, and tell what opened it. */
  const settle = (gestureId: string, slot: Slot | undefined): void => {
    unsubscribe(gestureId, slot?.off);
    try { slot?.by.left?.(); }
    catch (err) { console.error(`weasel dispatcher: a listener for the end of gesture "${gestureId}" threw`, err); }
  };

  return {
    handles,
    open(gestureId, handle, ownerId, by = {}) {
      const slot: Slot = { handle, ownerId, by };
      handles.set(gestureId, handle);
      slots.set(gestureId, slot);
      if (!handle.subscribe) return true;
      let off: () => void;
      try {
        off = handle.subscribe(changed);
      } catch (err) {
        if (slots.get(gestureId) !== slot) {
          console.error(`weasel dispatcher: gesture "${gestureId}" threw on subscribe`, err);
          return false;
        }
        detach(gestureId);
        throw err;
      }
      // A listener the subscription told at once may have canceled it already.
      if (slots.get(gestureId) !== slot) {
        unsubscribe(gestureId, off);
        return false;
      }
      slot.off = off;
      return true;
    },
    slotOf: (gestureId) => slots.get(gestureId),
    openedOver: (gestureId) => slots.get(gestureId)?.by.over === true,
    recordOf: (gestureId) => slots.get(gestureId)?.by.record,
    crossedBy: (gestureId, at) => slots.get(gestureId)?.by.crossedBy?.(at) === true,
    take(gestureId, expected) {
      if (expected && slots.get(gestureId) !== expected) return undefined;
      const handle = handles.get(gestureId);
      settle(gestureId, detach(gestureId));
      return handle;
    },
    takeAll(keep) {
      const all = keep ? [...handles].filter(([id]) => !keep(id)) : [...handles];
      // Every one out of flight before any unsubscribe runs, so one that takes gestures again finds none of these.
      const slotsLeft = all.map(([gestureId]) => detach(gestureId));
      all.forEach(([gestureId], i) => { settle(gestureId, slotsLeft[i]); });
      return all;
    },
    engagedOwners() {
      if (slots.size === 0) return EMPTY_ENGAGED;
      const out = new Set<string>();
      for (const [id, { ownerId }] of slots) {
        if (ownerId != null) out.add(ownerId);
        else if (!isKeyHeldGestureId(id)) out.add(UNOWNED_CHANNEL);
      }
      return out;
    },
    cursor() {
      // Latest start wins, matching `latest` — with a mouse and a pen in
      // flight together the cursor belongs to the gesture the user just
      // began, not the one they began first. Map iteration is insertion order
      // and each gestureId is set exactly once, so the last entry is the newest.
      let cursor: CursorSpec | null = null;
      for (const { handle, by: { action, params, started } } of slots.values()) {
        if (started?.() === false) continue;
        const spec = handle.cursor?.() ?? action?.activeCursor ?? actionCursor(action, params?.());
        // The spec, not its CSS form: a painted glyph resolves to 'none', which
        // would tell the pump to hide the cursor and paint nothing.
        if (spec !== undefined && cursorCss(spec)) cursor = spec;
      }
      return cursor;
    },
    latest() {
      let lastId: string | null = null;
      let lastHandle: OngoingHandle | null = null;
      for (const [id, handle] of handles) {
        lastId = id;
        lastHandle = handle;
      }
      if (lastHandle === null) return { kind: null, id: null };
      return { kind: lastHandle.kind ?? null, id: lastId };
    },
  };
}

/** What a handle can carry that the dispatcher or the canvas reads while it is in flight. */
const ENGAGES = {
  kind: true,
  cursor: true,
  onMove: true,
  onEnd: true,
  onWheel: true,
  subscribe: true,
  overlay: true,
  previewIds: true,
  previewPose: true,
  previewData: true,
  previewAdds: true,
  previewRemoves: true,
  previewOpaqueIds: true,
  autoPan: false,
  previewHidesSource: false,
  params: false,
  replay: false,
} satisfies Record<keyof OngoingHandle, boolean>;

const ENGAGING = (Object.keys(ENGAGES) as (keyof OngoingHandle)[])
  .filter((key) => getOwn(ENGAGES, key));

/** Whether a handle carries nothing the dispatcher or the canvas reads while
 *  it is in flight: the invoker decided at runtime not to engage. */
export function isEmptyOngoingHandle(h: OngoingHandle): boolean {
  return ENGAGING.every((key) => h[key] === undefined);
}

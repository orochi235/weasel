/** The ongoing handles a dispatcher has in flight, keyed by gesture id. */
import { cursorCss, type CursorSpec } from '@weasel-js/cursor';
import { actionCursor, type Action } from '../actions/action';
import type { OngoingHandle } from '../actions/invoker';
import { isKeyHeldGestureId } from './gestureIds';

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
   * Put `handle` in flight. `ownerId` is the entry whose binding opened it,
   * `null` for an ambient action or a UI-driven handle. `false` when the handle left flight again while its
   * `subscribe` ran (a listener canceled it), which ended it already; a throw from `subscribe` after that is
   * logged. Otherwise throws what `subscribe` throws, the handle out of flight and not yet ended.
   */
  open(gestureId: string, handle: OngoingHandle, ownerId: string | null, by?: OpenedBy): boolean;
  /** Whether the gesture in flight under `gestureId` was opened by an `over` binding. */
  openedOver(gestureId: string): boolean;
  /** Take a gesture out of flight, returning its handle so the caller can end it. */
  take(gestureId: string): OngoingHandle | undefined;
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
}

/** In-flight handles, `changed` called when one of them says what it shows changed (`OngoingHandle.subscribe`). */
export function createInFlightGestures(changed: () => void = () => {}): InFlightGestures {
  const handles = new Map<string, OngoingHandle>();
  const owners = new Map<string, string | null>();
  const openedBy = new Map<string, OpenedBy>();
  const heard = new Map<string, () => void>();

  /** An unsubscribe is the handle's code, so a throw is logged rather than left to stop whatever was taking it
   *  out of flight. */
  const unsubscribe = (gestureId: string, off: (() => void) | undefined): void => {
    try { off?.(); }
    catch (err) { console.error(`weasel dispatcher: gesture "${gestureId}" threw on unsubscribe`, err); }
  };
  const unhear = (gestureId: string): void => {
    const off = heard.get(gestureId);
    heard.delete(gestureId);
    unsubscribe(gestureId, off);
  };

  /** Take `gestureId` out of every map, returning its unsubscribe for the caller to run once nothing is half-taken. */
  const detach = (gestureId: string): (() => void) | undefined => {
    const off = heard.get(gestureId);
    handles.delete(gestureId);
    owners.delete(gestureId);
    openedBy.delete(gestureId);
    heard.delete(gestureId);
    return off;
  };
  const forget = (gestureId: string): void => { unsubscribe(gestureId, detach(gestureId)); };

  return {
    handles,
    open(gestureId, handle, ownerId, by) {
      unhear(gestureId);
      handles.set(gestureId, handle);
      owners.set(gestureId, ownerId);
      if (by) openedBy.set(gestureId, by);
      if (!handle.subscribe) return true;
      let off: () => void;
      try {
        off = handle.subscribe(changed);
      } catch (err) {
        if (handles.get(gestureId) !== handle) {
          console.error(`weasel dispatcher: gesture "${gestureId}" threw on subscribe`, err);
          return false;
        }
        forget(gestureId);
        throw err;
      }
      // A listener the subscription told at once may have canceled it already.
      if (handles.get(gestureId) !== handle) {
        unsubscribe(gestureId, off);
        return false;
      }
      heard.set(gestureId, off);
      return true;
    },
    openedOver: (gestureId) => openedBy.get(gestureId)?.over === true,
    take(gestureId) {
      const handle = handles.get(gestureId);
      forget(gestureId);
      return handle;
    },
    takeAll(keep) {
      const all = keep ? [...handles].filter(([id]) => !keep(id)) : [...handles];
      // Every one out of flight before any unsubscribe runs, so one that takes gestures again finds none of these.
      const offs = all.map(([gestureId]) => detach(gestureId));
      all.forEach(([gestureId], i) => { unsubscribe(gestureId, offs[i]); });
      return all;
    },
    engagedOwners() {
      if (owners.size === 0) return EMPTY_ENGAGED;
      const out = new Set<string>();
      for (const [id, owner] of owners) {
        if (owner != null) out.add(owner);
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
      for (const [id, handle] of handles) {
        const { action, params, started } = openedBy.get(id) ?? {};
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
const ENGAGING: readonly (keyof OngoingHandle)[] = [
  'kind', 'cursor', 'onMove', 'onEnd', 'onWheel', 'subscribe', 'overlay',
  'previewIds', 'previewPose', 'previewData', 'previewOpaqueIds',
];

/** Whether a handle carries nothing the dispatcher or the canvas reads while
 *  it is in flight: the invoker decided at runtime not to engage. */
export function isEmptyOngoingHandle(h: OngoingHandle): boolean {
  return ENGAGING.every((key) => h[key] === undefined);
}

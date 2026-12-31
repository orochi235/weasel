import { createEmitter, type Emitter } from '@weasel-js/registry';
import { isMissedRelease, reportsButtons } from './missedRelease';
import { documentOf } from './domNode';
import { replayedInputSurface } from './replayedInput';
import { listenOn } from './releaseListeners';

/**
 * Which pointers are down on an element: pressed on it or inside it, with any
 * button, and that button not yet released. The one answer to "is this move a hover" for
 * everything listening on that element.
 */
export interface HeldPointers {
  count(): number;
  /** Whether pointer `pointerId` is one of them. */
  has(pointerId: number): boolean;
  /** Apply what `event` says about the holds, for a reader that hears it before the element's own listeners do: the
   *  element has moved to another document, or a pointer it held is moving with none of its press's buttons down. */
  settle(event: PointerEvent): void;
  /** Call `listener` whenever {@link count} changes, until the returned function is called or this reader is released. */
  subscribe(listener: () => void): () => void;
  /** Follow the end of any hold, including ones already active when this reader joined. */
  onEnd(listener: (id: number, event?: PointerEvent) => void): () => void;
  /** Follow the element when it moves into another document. */
  followDocument(): void;
  /** End every pointer tracked on this surface. */
  clear(): void;
  /** Stop reading. The element's listeners go with its last reader, and with them every hold. */
  release(): void;
}

interface Tracker {
  readers: number;
  /** Pointer id to the buttons its press reported. */
  held: Map<number, { buttons: number; replayed: boolean }>;
  changes: Emitter;
  ends: Emitter<[number, PointerEvent?]>;
  followDocument(): void;
  settle(event: PointerEvent): void;
  clear(): void;
  detach(): void;
}

const trackers = new WeakMap<Element, Tracker>();

function attach(element: Element): Tracker {
  const held: Tracker['held'] = new Map();
  const changes = createEmitter();
  const ends = createEmitter<[number, PointerEvent?]>();
  const changed = (was: number): void => {
    if (held.size !== was) changes.emit();
  };
  const drop = (id: number, e?: PointerEvent): void => {
    if (!held.delete(id)) return;
    ends.emit(id, e);
    changes.emit();
  };
  const clearIds = (ids: number[]): void => {
    const was = held.size;
    for (const id of ids) held.delete(id);
    for (const id of ids) ends.emit(id);
    changed(was);
  };
  const clear = (): void => { clearIds([...held.keys()]); };
  const handlers = {
    up: (e: Event): void => { drop((e as PointerEvent).pointerId, e as PointerEvent); },
    down: (e: Event): void => { drop((e as PointerEvent).pointerId, e as PointerEvent); },
    move: (e: Event): void => {
      const p = e as PointerEvent;
      const press = held.get(p.pointerId);
      if (press && reportsButtons(press) && isMissedRelease(p, press)) drop(p.pointerId, p);
    },
    // A window that loses focus may never deliver the release.
    blur: (): void => {
      clearIds([...held].filter(([, press]) => !press.replayed).map(([id]) => id));
    },
  };
  // The element can move to another document, whose releases bubble only there. A press taken in the old one has
  // lost its pointer there, as `openPointerSession` reads an adopted origin, so its hold goes with the move.
  let doc = element.ownerDocument;
  let unlisten = listenOn(doc, handlers);
  const rehome = (): void => {
    if (element.ownerDocument === doc) return;
    unlisten();
    doc = element.ownerDocument;
    unlisten = listenOn(doc, handlers);
    clear();
  };
  const down = (e: Event): void => {
    rehome();
    const p = e as PointerEvent;
    const was = held.size;
    held.set(p.pointerId, { buttons: p.buttons, replayed: replayedInputSurface(e) !== undefined });
    changed(was);
  };

  // Capture phase, so nothing that stops propagation can hide a press or its release.
  element.addEventListener('pointerdown', down, true);
  element.addEventListener('pointermove', rehome, true);
  return {
    readers: 0,
    held,
    changes,
    ends,
    followDocument: rehome,
    clear,
    settle(event) {
      rehome();
      const eventDoc = documentOf(event.target);
      if (!eventDoc || eventDoc === doc) handlers.move(event);
    },
    detach() {
      element.removeEventListener('pointerdown', down, true);
      element.removeEventListener('pointermove', rehome, true);
      unlisten();
      // Nothing can clear a hold once the listeners go, and a released handle can still be read.
      held.clear();
    },
  };
}

/**
 * Read the pointers held on `element`. Every reader of one element shares one
 * set of listeners, so they cannot disagree.
 */
export function heldPointers(element: Element): HeldPointers {
  let tracker = trackers.get(element);
  if (!tracker) {
    tracker = attach(element);
    trackers.set(element, tracker);
  }
  const shared = tracker;
  shared.readers += 1;
  let released = false;
  /** The unsubscribe of each of this reader's subscriptions. */
  const mine = new Set<() => void>();
  const subscribe = (unsubscribe: () => void): (() => void) => {
    const stop = () => unsubscribe();
    mine.add(stop);
    return () => {
      stop();
      mine.delete(stop);
    };
  };
  return {
    count: () => shared.held.size,
    has: (pointerId) => shared.held.has(pointerId),
    settle(event) {
      if (!released) shared.settle(event);
    },
    subscribe(listener) {
      if (released) return () => {};
      return subscribe(shared.changes.subscribe(listener));
    },
    onEnd(listener) {
      return released ? () => {} : subscribe(shared.ends.subscribe(listener));
    },
    clear() {
      if (!released) shared.clear();
    },
    followDocument() {
      if (!released) shared.followDocument();
    },
    release() {
      if (released) return;
      released = true;
      for (const unsubscribe of mine) unsubscribe();
      mine.clear();
      shared.readers -= 1;
      if (shared.readers > 0) return;
      shared.detach();
      if (trackers.get(element) === shared) trackers.delete(element);
    },
  };
}

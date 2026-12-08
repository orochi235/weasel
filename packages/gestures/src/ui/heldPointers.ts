import { createEmitter, type Emitter } from '@weasel-js/registry';

/**
 * Which pointers are down on an element: pressed on it or inside it, with any
 * button, and not yet released. The one answer to "is this move a hover" for
 * everything listening on that element.
 */
export interface HeldPointers {
  count(): number;
  /** Whether pointer `pointerId` is one of them. */
  has(pointerId: number): boolean;
  /** Call `listener` whenever {@link count} changes, until the returned function is called or this reader is released. */
  subscribe(listener: () => void): () => void;
  /** Stop reading. The element's listeners go with its last reader, and with them every hold. */
  release(): void;
}

interface Tracker {
  readers: number;
  /** Pointer id to whether its press reported button state at all. */
  held: Map<number, boolean>;
  changes: Emitter;
  detach(): void;
}

const trackers = new WeakMap<Element, Tracker>();

/** Listen for `handlers` on `doc` and its window, until the returned function is called. */
function listenOn(doc: Document, handlers: { up: EventListener; move: EventListener; blur: EventListener }): () => void {
  const win = doc.defaultView;
  doc.addEventListener('pointerup', handlers.up, true);
  doc.addEventListener('pointercancel', handlers.up, true);
  doc.addEventListener('pointermove', handlers.move, true);
  win?.addEventListener('blur', handlers.blur);
  return () => {
    doc.removeEventListener('pointerup', handlers.up, true);
    doc.removeEventListener('pointercancel', handlers.up, true);
    doc.removeEventListener('pointermove', handlers.move, true);
    win?.removeEventListener('blur', handlers.blur);
  };
}

function attach(element: Element): Tracker {
  const held = new Map<number, boolean>();
  const changes = createEmitter();
  const changed = (was: number): void => {
    if (held.size !== was) changes.emit();
  };
  const drop = (id: number): void => {
    const was = held.size;
    held.delete(id);
    changed(was);
  };
  const handlers = {
    up: (e: Event): void => { drop((e as PointerEvent).pointerId); },
    // A move with nothing held is the release this document never saw. Read
    // only for a press that reported buttons: synthesized events carry none.
    move: (e: Event): void => {
      const p = e as PointerEvent;
      if (held.get(p.pointerId) && p.buttons === 0) drop(p.pointerId);
    },
    // A window that loses focus may never deliver the release.
    blur: (): void => {
      const was = held.size;
      held.clear();
      changed(was);
    },
  };
  // The element can move to another document, whose releases bubble only there.
  let doc = element.ownerDocument;
  let unlisten = listenOn(doc, handlers);
  const down = (e: Event): void => {
    if (element.ownerDocument !== doc) {
      unlisten();
      doc = element.ownerDocument;
      unlisten = listenOn(doc, handlers);
    }
    const p = e as PointerEvent;
    const was = held.size;
    held.set(p.pointerId, !!p.buttons);
    changed(was);
  };

  // Capture phase, so nothing that stops propagation can hide a press or its release.
  element.addEventListener('pointerdown', down, true);
  return {
    readers: 0,
    held,
    changes,
    detach() {
      element.removeEventListener('pointerdown', down, true);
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
  /** This reader's subscriptions, each by the unsubscribe that ends it. */
  const mine = new Map<object, () => void>();
  return {
    count: () => shared.held.size,
    has: (pointerId) => shared.held.has(pointerId),
    subscribe(listener) {
      if (released) return () => {};
      const token = {};
      // A wrapper, so one listener subscribed twice is two subscriptions, each ended by its own call.
      mine.set(token, shared.changes.subscribe(() => listener()));
      return () => {
        mine.get(token)?.();
        mine.delete(token);
      };
    },
    release() {
      if (released) return;
      released = true;
      for (const unsubscribe of mine.values()) unsubscribe();
      mine.clear();
      shared.readers -= 1;
      if (shared.readers > 0) return;
      shared.detach();
      if (trackers.get(element) === shared) trackers.delete(element);
    },
  };
}

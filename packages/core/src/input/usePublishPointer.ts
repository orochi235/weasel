import type { RefObject } from 'react';
import { heldPointers, onPointerEnd, type HeldPointers } from '@weasel-js/gestures';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import {
  usePointerContext, type PointerContextValue, type PointerWorldPos,
} from '@weasel-js/routing/react';
import { useElementEffect } from './useElementEffect';

/** Where a client point is in the world and which view it is over, or `null`
 *  when there is no answer yet (the surface has not mounted its camera). */
export type LocatePointer = (
  pointerId: number,
  clientX: number,
  clientY: number,
) => NonNullable<PointerWorldPos> | null;

interface Publisher {
  readonly el: HTMLElement;
  readonly held: HeldPointers;
  readonly locate: (e: PointerEvent) => PointerWorldPos;
  /** The document whose moves it hears: the element's, followed when the element is adopted into another. */
  doc: Document | null;
}

/** Who set what the store holds, and the store's version just after. */
interface Owner {
  readonly pub: Publisher;
  readonly pointerId: number;
  readonly version: number;
  /** Where it was published, for a hold that ends with no event to say where (the window losing focus). */
  readonly clientX: number;
  readonly clientY: number;
  readonly overElement: boolean;
}

/** The arbiters that have heard an event, which reaches one by several listeners. */
const heard = createPart((_event: PointerEvent) => new Set<object>());

/** Whether the pointer at a client point is over `el`, hit-tested in the element's own root where the engine can,
 *  since a captured pointer's events all target the capturing element wherever it is. */
function over(el: HTMLElement, clientX: number, clientY: number, fallback: () => boolean): boolean {
  const root = el.getRootNode() as Node & Partial<DocumentOrShadowRoot>;
  if (typeof root.elementFromPoint !== 'function') return fallback();
  const hit = root.elementFromPoint(clientX, clientY);
  return hit !== null && el.contains(hit);
}

/**
 * Decides, for every publisher into one store, which of them speaks for a pointer, and which publisher set what the
 * store holds. A held pointer is published by the innermost surface holding it, wherever it is: that surface's camera
 * is the one its drag is measured in. A pointer nobody holds is published by the innermost surface under it.
 */
function createArbiter(store: PointerContextValue) {
  const publishers = new Set<Publisher>();
  const byElement = new Map<EventTarget, Publisher>();
  const docs = new Map<Document, { users: number; stop: () => void }>();
  /** Each pressed pointer's press, and the stop of its end listener. */
  const ends = new Map<number, { down: PointerEvent; stop: () => void }>();
  let owner: Owner | null = null;

  const owned = (): Owner | null => (owner && store.getVersion() === owner.version ? owner : null);
  const clearOwner = (): void => {
    if (owned()) store.set(null);
    owner = null;
  };

  const speaker = (e: PointerEvent): Publisher | null => {
    let holder: Publisher | null = null;
    for (const p of publishers) {
      if (p.held.has(e.pointerId) && (!holder || holder.el.contains(p.el))) holder = p;
    }
    if (holder) return holder;
    for (const node of e.composedPath()) {
      const p = byElement.get(node);
      if (p) return p;
    }
    return null;
  };

  const publish = (pub: Publisher, e: PointerEvent): void => {
    const at = pub.locate(e);
    if (!at) return;
    const before = store.getVersion();
    store.set(at);
    const after = store.getVersion();
    // Past this one write, a subscriber wrote during the set, and what the store holds is its own. A set the store
    // ignored as unchanged still makes this publisher the owner: it published last.
    owner = after - before > 1 ? null : {
      pub, pointerId: e.pointerId, version: after,
      clientX: e.clientX, clientY: e.clientY, overElement: e.composedPath().includes(pub.el),
    };
  };

  const hear = (e: PointerEvent): void => {
    const arbiters = heard(e);
    if (arbiters.has(arbiter)) return;
    arbiters.add(arbiter);
    const pub = speaker(e);
    if (pub) publish(pub, e);
  };
  const onDocMove = (e: Event): void => { hear(e as PointerEvent); };

  const listen = (doc: Document): void => {
    const entry = docs.get(doc);
    if (entry) { entry.users += 1; return; }
    // Capture, so a move whose propagation something stops is still heard.
    doc.addEventListener('pointermove', onDocMove, true);
    docs.set(doc, { users: 1, stop: () => doc.removeEventListener('pointermove', onDocMove, true) });
  };
  const unlisten = (doc: Document): void => {
    const entry = docs.get(doc);
    if (!entry || --entry.users > 0) return;
    entry.stop();
    docs.delete(doc);
  };
  const rehome = (pub: Publisher): void => {
    const doc = pub.el.ownerDocument;
    if (doc === pub.doc) return;
    if (pub.doc) unlisten(pub.doc);
    pub.doc = doc;
    listen(doc);
  };

  /** A pressed pointer's hold ended: canceled, which clears what it published wherever it was, or released, which
   *  clears it when the release point is off the surface that published it. */
  const ended = (pointerId: number, e?: PointerEvent): void => {
    ends.delete(pointerId);
    const o = owned();
    if (!o || o.pointerId !== pointerId) return;
    const kept = e?.type !== 'pointercancel' && (e
      ? over(o.pub.el, e.clientX, e.clientY, () => e.composedPath().includes(o.pub.el))
      : over(o.pub.el, o.clientX, o.clientY, () => o.overElement));
    if (!kept) clearOwner();
  };
  const pressed = (e: PointerEvent): void => {
    // Nested surfaces each hear the one press; a press in another document is a new one.
    const was = ends.get(e.pointerId);
    if (was?.down === e) return;
    was?.stop();
    ends.set(e.pointerId, { down: e, stop: onPointerEnd(e, (end) => { ended(e.pointerId, end); }) });
  };

  const arbiter = {
    add(el: HTMLElement, locate: (e: PointerEvent) => PointerWorldPos): () => void {
      const pub: Publisher = { el, held: heldPointers(el), locate, doc: null };
      publishers.add(pub);
      if (!byElement.has(el)) byElement.set(el, pub);
      rehome(pub);
      // On the element too: the first press or move after it is adopted reaches it before its new document is heard.
      const onDown = (e: PointerEvent): void => { rehome(pub); pressed(e); };
      const onMove = (e: PointerEvent): void => { rehome(pub); hear(e); };
      const onLeave = (e: PointerEvent): void => {
        if (e.target !== el) return;
        if (speaker(e)?.held.has(e.pointerId)) { hear(e); return; }
        const o = owned();
        if (o && o.pub === pub && o.pointerId === e.pointerId) clearOwner();
      };
      el.addEventListener('pointerdown', onDown, true);
      el.addEventListener('pointermove', onMove, true);
      el.addEventListener('pointerleave', onLeave);
      return () => {
        el.removeEventListener('pointerdown', onDown, true);
        el.removeEventListener('pointermove', onMove, true);
        el.removeEventListener('pointerleave', onLeave);
        publishers.delete(pub);
        if (byElement.get(el) === pub) {
          byElement.delete(el);
          for (const p of publishers) if (p.el === el) { byElement.set(el, p); break; }
        }
        if (pub.doc) unlisten(pub.doc);
        pub.held.release();
        if (owned()?.pub === pub) clearOwner();
        if (publishers.size === 0) {
          for (const { stop } of ends.values()) stop();
          ends.clear();
        }
      };
    },
  };
  return arbiter;
}

const arbiterOf = createPart(createArbiter);

/**
 * Publishes the pointer over `elementRef` into the pointer store in scope, as
 * `locate` places it. A pointer pressed on the element keeps publishing once
 * it leaves, so a drag that runs off the edge still reports where it is until
 * it is released, even over another surface publishing into the same store:
 * the innermost surface holding a pointer publishes it, and the innermost
 * surface under a pointer nobody holds publishes that. A pointer that leaves
 * with nothing held, or is released off the surface that published it, clears
 * the store, as does a cancel anywhere, unless another publisher or writer has
 * set it since; so does the element unmounting or being swapped. No-op with no
 * provider in scope.
 *
 * `locate` is read on each event, so it need not be stable. The ref is read
 * after every render, so an element that mounts later or is swapped is followed.
 */
export function usePublishPointer(
  elementRef: RefObject<HTMLElement | null>,
  locate: LocatePointer,
): void {
  const store = usePointerContext();
  const locateRef = useLatest(locate);
  useElementEffect(() => (store ? elementRef.current : null), (el) => {
    if (!store) return;
    return arbiterOf(store).add(el, (e) => locateRef.current(e.pointerId, e.clientX, e.clientY));
  }, [store, locateRef]);
}

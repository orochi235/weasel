import { heldPointers, onPointerEnd, type HeldPointers } from '@weasel-js/gestures';
import { createPart } from '@weasel-js/registry';
import { containsComposed } from '@weasel-js/routing';
import type { PointerContextValue, PointerWorldPos } from '@weasel-js/routing/react';

interface Publisher {
  readonly el: HTMLElement;
  readonly held: HeldPointers;
  readonly locate: (e: PointerEvent, released: boolean) => PointerWorldPos;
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

/** Each arbiter that has heard an event, which reaches one by several listeners, and the publisher it chose. */
const heard = createPart((_event: PointerEvent) => new Map<object, Publisher>());

/** Whether the pointer at a client point is over `el`, hit-tested in the element's own root where the engine can,
 *  since a captured pointer's events all target the capturing element wherever it is. */
function over(el: HTMLElement, clientX: number, clientY: number, fallback: () => boolean): boolean {
  const root = el.getRootNode() as Node & Partial<DocumentOrShadowRoot>;
  if (typeof root.elementFromPoint !== 'function') return fallback();
  const hit = root.elementFromPoint(clientX, clientY);
  return hit !== null && containsComposed(el, hit);
}

/** Hears each document's moves for as long as some publisher is in it. */
function createDocMoves(hear: (e: PointerEvent) => void) {
  const docs = new Map<Document, { users: number; stop: () => void }>();
  const onMove = (e: Event): void => { hear(e as PointerEvent); };
  return {
    listen(doc: Document): void {
      const entry = docs.get(doc);
      if (entry) { entry.users += 1; return; }
      // Capture, so a move whose propagation something stops is still heard.
      doc.addEventListener('pointermove', onMove, true);
      docs.set(doc, { users: 1, stop: () => doc.removeEventListener('pointermove', onMove, true) });
    },
    unlisten(doc: Document): void {
      const entry = docs.get(doc);
      if (!entry || --entry.users > 0) return;
      entry.stop();
      docs.delete(doc);
    },
  };
}

/** Follows each press to its end, for as long as a publisher that heard it is still there to publish it. */
function createPressWatch(ended: (pointerId: number, e?: PointerEvent) => void) {
  const live = new Map<number, { down: PointerEvent; by: Set<Publisher>; stop: () => void }>();
  return {
    press(pub: Publisher, e: PointerEvent): void {
      // Nested surfaces each hear the one press; a press in another document is a new one.
      const was = live.get(e.pointerId);
      if (was?.down === e) { was.by.add(pub); return; }
      was?.stop();
      const stop = onPointerEnd(e, (end) => {
        live.delete(e.pointerId);
        ended(e.pointerId, end);
      });
      live.set(e.pointerId, { down: e, by: new Set([pub]), stop });
    },
    /** `pub` is gone, or in another document, and its presses with it. */
    forget(pub: Publisher): void {
      for (const [id, { by, stop }] of live) {
        if (!by.delete(pub) || by.size > 0) continue;
        stop();
        live.delete(id);
      }
    },
  };
}

/**
 * Decides, for every publisher into one store, which of them speaks for a pointer, and which publisher set what the
 * store holds. A held pointer is published by the innermost surface holding it, wherever it is: that surface's camera
 * is the one its drag is measured in. A pointer nobody holds is published by the innermost surface under it.
 */
function createArbiter(store: PointerContextValue) {
  const publishers = new Set<Publisher>();
  const byElement = new Map<EventTarget, Publisher>();
  let owner: Owner | null = null;

  const owned = (): Owner | null => (owner && store.getVersion() === owner.version ? owner : null);
  const clearOwner = (): void => {
    if (owned()) store.set(null);
    owner = null;
  };

  const speaker = (e: PointerEvent): Publisher | null => {
    let holder: Publisher | null = null;
    for (const p of publishers) {
      // A document hears a move before the elements in it do, so before their holds have caught up with it.
      rehome(p);
      p.held.settle(e);
      if (p.held.has(e.pointerId) && (!holder || containsComposed(holder.el, p.el))) holder = p;
    }
    if (holder) return holder;
    for (const node of e.composedPath()) {
      const p = byElement.get(node);
      if (p) return p;
    }
    return null;
  };

  const publish = (pub: Publisher, e: PointerEvent, released = false): void => {
    const at = pub.locate(e, released);
    if (!at) {
      if (owned()?.pointerId === e.pointerId) clearOwner();
      return;
    }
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
    // Asked again at each hearing: a closed shadow tree shows its surfaces only to the listeners inside it.
    const chosen = heard(e);
    const pub = speaker(e);
    if (!pub || chosen.get(arbiter) === pub) return;
    chosen.set(arbiter, pub);
    publish(pub, e);
  };
  const docs = createDocMoves(hear);

  /** `pub` is no longer in `doc`: nothing it published or was pressed with there is its own any more. */
  const leave = (pub: Publisher, doc: Document): void => {
    docs.unlisten(doc);
    presses.forget(pub);
    if (owned()?.pub === pub) clearOwner();
  };
  const rehome = (pub: Publisher): void => {
    const doc = pub.el.ownerDocument;
    if (doc === pub.doc) return;
    if (pub.doc) leave(pub, pub.doc);
    pub.doc = doc;
    docs.listen(doc);
  };

  /** A pressed pointer's hold ended: canceled, which clears what it published wherever it was, or released, which
   *  publishes the release point when that is over the surface that published it, and clears it otherwise. */
  const ended = (pointerId: number, e?: PointerEvent): void => {
    const o = owned();
    if (!o || o.pointerId !== pointerId) return;
    const { el } = o.pub;
    if (!e) {
      if (!over(el, o.clientX, o.clientY, () => o.overElement)) clearOwner();
    } else if (e.type !== 'pointercancel' && over(el, e.clientX, e.clientY, () => e.composedPath().includes(el))) {
      publish(o.pub, e, true);
    } else {
      clearOwner();
    }
  };
  const presses = createPressWatch(ended);

  const arbiter = {
    add(el: HTMLElement, locate: (e: PointerEvent, released: boolean) => PointerWorldPos): () => void {
      const pub: Publisher = { el, held: heldPointers(el), locate, doc: null };
      publishers.add(pub);
      if (!byElement.has(el)) byElement.set(el, pub);
      rehome(pub);
      // On the element too: the first press or move after it is adopted reaches it before its new document is heard.
      const onDown = (e: PointerEvent): void => { rehome(pub); presses.press(pub, e); };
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
        pub.held.release();
        if (pub.doc) leave(pub, pub.doc);
      };
    },
  };
  return arbiter;
}

/** The arbiter of every publisher into one store. */
export const arbiterOf = createPart(createArbiter);

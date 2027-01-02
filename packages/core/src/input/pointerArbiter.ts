import { heldPointers, type HeldPointers } from '@weasel-js/gestures';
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
  version: number;
  /** Where it was published, for a hold that ends with no event to say where (the window losing focus). */
  readonly clientX: number;
  readonly clientY: number;
  readonly overElement: boolean;
}

/** Each arbiter that has heard an event, which reaches one by several listeners, and the publisher it chose. */
const eventDocument = (e: PointerEvent): Document | null => {
  const target = e.currentTarget as Node | null;
  return target?.nodeType === 9 ? target as Document : target?.ownerDocument ?? null;
};

const heard = createPart((_event: PointerEvent) => new Map<object, Publisher>());

/** Whether the pointer at a client point is over `el`, hit-tested in the element's own root where the engine can,
 *  since a captured pointer's events all target the capturing element wherever it is. */
export function over(el: HTMLElement, clientX: number, clientY: number, fallback: () => boolean): boolean {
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

function createPointerOwnership(store: PointerContextValue) {
  let owner: Owner | null = null;

  const owned = (): Owner | null => {
    const current = owner;
    return current && store.getVersion() === current.version && current === owner ? current : null;
  };
  const clearOwner = (later = false): void => {
    const clear = owned() !== null;
    owner = null;
    if (clear) store.set(null, later);
  };

  const publish = (pub: Publisher, e: PointerEvent, released = false): void => {
    const at = pub.locate(e, released);
    if (!at) {
      const o = owned();
      if (o && o.pub.doc === pub.doc && o.pointerId === e.pointerId) clearOwner();
      return;
    }
    const before = store.getVersion();
    const next: Owner = {
      pub, pointerId: e.pointerId, version: before + 1,
      clientX: e.clientX, clientY: e.clientY, overElement: e.composedPath().includes(pub.el) || over(pub.el, e.clientX, e.clientY, () => false),
    };
    owner = next;
    store.set(at);
    if (owner !== next) return;
    const after = store.getVersion();
    if (after - before > 1) owner = null;
    else next.version = after;
  };

  return { owned, clearOwner, publish };
}

function withinClosedRoot(el: HTMLElement): boolean {
  let root = el.getRootNode() as Partial<ShadowRoot>;
  while (root.host) {
    if (root.mode === 'closed') return true;
    root = root.host.getRootNode() as Partial<ShadowRoot>;
  }
  return false;
}

function hiddenHover(
  publishers: Iterable<Publisher>, e: PointerEvent, doc: Document | null, path: EventTarget[],
): Publisher | null {
  const target = path[0] as Node | undefined;
  if (!target || target.nodeType !== 1) return null;
  let inner: Publisher | null = null;
  for (const p of publishers) {
    if (p.doc !== doc || path.includes(p.el) || !containsComposed(target, p.el)) continue;
    if (!withinClosedRoot(p.el) || !over(p.el, e.clientX, e.clientY, () => false)) continue;
    if (!inner || containsComposed(inner.el, p.el)) inner = p;
  }
  return inner;
}


/**
 * Decides, for every publisher into one store, which of them speaks for a pointer, and which publisher set what the
 * store holds. A held pointer is published by the innermost surface holding it, wherever it is: that surface's camera
 * is the one its drag is measured in. A pointer nobody holds is published by the innermost surface under it.
 */
function createArbiter(store: PointerContextValue) {
  const publishers = new Set<Publisher>();
  const byElement = new Map<EventTarget, Publisher>();
  const { owned, clearOwner, publish } = createPointerOwnership(store);

  const speaker = (e: PointerEvent): Publisher | null => {
    const doc = eventDocument(e);
    follow();
    let holder: Publisher | null = null;
    for (const p of publishers) {
      // A document hears a move before the elements in it do, so before their holds have caught up with it.
      if (p.doc !== doc) continue;
      p.held.settle(e);
      if (p.held.has(e.pointerId) && (!holder || containsComposed(holder.el, p.el))) holder = p;
    }
    if (holder) return holder;
    const path = e.composedPath();
    const hidden = hiddenHover(publishers, e, doc, path);
    if (hidden) return hidden;
    for (const node of path) {
      const p = byElement.get(node);
      if (p && p.doc === doc) return p;
    }
    return null;
  };

  const hear = (e: PointerEvent): void => {
    // An inner listener can still identify a closed-root surface when hit testing is unavailable.
    const chosen = heard(e);
    const pub = speaker(e);
    if (!pub || chosen.get(arbiter) === pub) return;
    chosen.set(arbiter, pub);
    publish(pub, e);
  };
  const docs = createDocMoves(hear);

  /** `pub` is no longer in `doc`: nothing it published or was pressed with there is its own any more. */
  const leave = (pub: Publisher, doc: Document, later = false): void => {
    docs.unlisten(doc);
    if (owned()?.pub === pub) clearOwner(later);
  };
  const rehome = (pub: Publisher, later = false): void => {
    const doc = pub.el.ownerDocument;
    if (doc === pub.doc) return;
    const previous = pub.doc;
    pub.doc = doc;
    docs.listen(doc);
    if (previous) {
      docs.unlisten(previous);
      if (owned()?.pub === pub) clearOwner(later);
      pub.held.followDocument();
    }
  };

  let following = false;
  const follow = (later = false): void => {
    if (following) return;
    following = true;
    try {
      for (const pub of publishers) rehome(pub, later);
    } finally {
      following = false;
    }
  };
  store.checkOnRead?.(() => follow(true));

  /** A pressed pointer's hold ended: canceled, which clears what it published wherever it was, or released, which
   *  publishes the release point when that is over the surface that published it, and clears it otherwise. */
  const ended = (pub: Publisher, pointerId: number, e?: PointerEvent): void => {
    follow();
    const o = owned();
    if (!o || o.pub !== pub || o.pointerId !== pointerId) return;
    const { el } = o.pub;
    if (!e) {
      if (!over(el, o.clientX, o.clientY, () => o.overElement)) clearOwner();
    } else if (e.type !== 'pointercancel' && e.type !== 'pointerdown' && over(el, e.clientX, e.clientY, () => e.composedPath().includes(el))) {
      publish(o.pub, e, true);
    } else {
      clearOwner();
    }
  };

  const arbiter = {
    add(el: HTMLElement, locate: (e: PointerEvent, released: boolean) => PointerWorldPos): () => void {
      const pub: Publisher = { el, held: heldPointers(el), locate, doc: null };
      publishers.add(pub);
      if (!byElement.has(el)) byElement.set(el, pub);
      rehome(pub);
      // On the element too: the first press or move after it is adopted reaches it before its new document is heard.
      const onDown = (): void => { rehome(pub); };
      pub.held.onEnd((id, e) => ended(pub, id, e));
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
        if (!publishers.delete(pub)) return;
        el.removeEventListener('pointerdown', onDown, true);
        el.removeEventListener('pointermove', onMove, true);
        el.removeEventListener('pointerleave', onLeave);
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

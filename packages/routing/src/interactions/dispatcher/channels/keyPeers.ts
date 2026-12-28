/** The page-input channels on each surface, so a key or a paste the one holding the keys declines reaches the others there. */

/** Whether a channel has had its turn at an offer, or `'waits'` for the document's bubble phase to take it. */
export type Turn = 'had' | 'waits';
/** Offer a keystroke to a channel with the keys held, as though its dispatcher held them. */
export type TakeKey = (e: KeyboardEvent) => Turn;
/** Offer a paste the same way. */
export type TakePaste = (e: ClipboardEvent) => Turn;

/** One dispatcher's channels on a surface; either may be off. */
export interface SurfacePeer {
  key?: TakeKey | undefined;
  paste?: TakePaste | undefined;
}

interface PeerInput { key: KeyboardEvent; paste: ClipboardEvent }

const PEERS = new WeakMap<Element, SurfacePeer[]>();

/** List `peer` on `surface` until the returned release runs. */
export function joinSurface(surface: Element, peer: SurfacePeer): () => void {
  const peers = PEERS.get(surface) ?? [];
  peers.push(peer);
  PEERS.set(surface, peers);
  let joined = true;
  return () => {
    if (!joined) return;
    joined = false;
    peers.splice(peers.indexOf(peer), 1);
    if (peers.length === 0 && PEERS.get(surface) === peers) PEERS.delete(surface);
  };
}

/** Offer `e`, which `from` declined, to each other `kind` channel on `surface` in the order they joined, until one takes
 *  it. One that waits for the bubble phase holds back those after it until then. `from` is undefined for a dispatcher
 *  with no such channel of its own to decline it. */
export function passOn<K extends keyof PeerInput>(
  surface: Element, kind: K, from: ((e: PeerInput[K]) => Turn) | undefined, e: PeerInput[K],
): void {
  type Take = ((e: PeerInput[K]) => Turn) | undefined;
  offer(surface, (PEERS.get(surface) ?? []).filter((p) => p[kind] && p[kind] !== from), (p) => (p[kind] as Take)?.(e), e);
}

function offer(surface: Element, peers: readonly SurfacePeer[], turn: (peer: SurfacePeer) => Turn | undefined, e: Event): void {
  for (const [i, peer] of peers.entries()) {
    if (e.defaultPrevented) return;
    // One an earlier peer's turn, or the wait for it, took off the surface.
    if (!PEERS.get(surface)?.includes(peer)) continue;
    if (turn(peer) !== 'waits') continue;
    onBubble(surface.ownerDocument, e, () => { offer(surface, peers.slice(i), turn, e); });
    return;
  }
}

/** Run `then` as `e` bubbles to `doc`, after the listeners already there, and never if something stops it first. */
function onBubble(doc: Document, e: Event, then: () => void): void {
  const remove = () => { doc.removeEventListener(e.type, listener); };
  const listener = (heard: Event) => {
    if (heard !== e) return;
    clearTimeout(expiry);
    remove();
    then();
  };
  const expiry = setTimeout(remove, 0);
  doc.addEventListener(e.type, listener);
}

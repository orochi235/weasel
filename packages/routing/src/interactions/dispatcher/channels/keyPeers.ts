/** The page-input channels on each surface, so a key or a paste the one holding the keys declines reaches the others there. */

/** Whether a channel has had its turn at an offer, or which bubble listener it is waiting for. */
export type Turn = 'had' | 'waits' | 'window';
/** Offer a keystroke to a channel with the keys held, as though its dispatcher held them. */
export type TakeKey = (e: KeyboardEvent) => Turn;
/** Offer a paste the same way. */
export type TakePaste = (e: ClipboardEvent) => Turn;

/** One dispatcher's channels on a surface; either may be off. */
export interface SurfacePeer {
  key?: TakeKey | undefined;
  keyPhase?: 'first' | 'page' | 'window';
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

const phaseOf = ({ keyPhase }: SurfacePeer): number => keyPhase === 'first' ? 0 : keyPhase === 'page' ? 1 : 2;

/** Offer a declined event to peers in listener phase and join order until one takes it. */
export function passOn<K extends keyof PeerInput>(
  surface: Element, kind: K, from: ((e: PeerInput[K]) => Turn) | undefined, e: PeerInput[K],
): void {
  type Take = ((e: PeerInput[K]) => Turn) | undefined;
  const peers = (PEERS.get(surface) ?? []).filter((p) => p[kind] && p[kind] !== from);
  if (kind === 'key' && peers.length > 1) peers.sort((a, b) => phaseOf(a) - phaseOf(b));
  offer(surface, peers, (p) => (p[kind] as Take)?.(e), e);
}

function offer(surface: Element, peers: readonly SurfacePeer[], turn: (peer: SurfacePeer) => Turn | undefined, e: Event): void {
  for (const [i, peer] of peers.entries()) {
    if (e.defaultPrevented) return;
    // One an earlier peer's turn, or the wait for it, took off the surface.
    if (!PEERS.get(surface)?.includes(peer)) continue;
    const next = turn(peer);
    if (next !== 'waits' && next !== 'window') continue;
    const target = next === 'window' ? surface.ownerDocument.defaultView : surface.ownerDocument;
    if (target) onBubble(target, e, () => { offer(surface, peers.slice(i), turn, e); });
    return;
  }
}

/** Run `then` as `e` bubbles to `target`, after the listeners already there, and never if something stops it first. */
function onBubble(target: EventTarget, e: Event, then: () => void): void {
  const remove = () => { target.removeEventListener(e.type, listener); };
  const listener = (heard: Event) => {
    if (heard !== e) return;
    clearTimeout(expiry);
    remove();
    then();
  };
  const expiry = setTimeout(remove, 0);
  target.addEventListener(e.type, listener);
}

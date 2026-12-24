type Taker = () => boolean;

interface Listening {
  takers: Taker[];
  listener: (e: Event) => void;
}

const listening = new WeakMap<EventTarget, Listening>();

/**
 * Offer Escape keydowns on `target` (a window, in its capture phase) to `take`, which backs out of its drag and
 * answers true, or answers false to pass the key on. The drag opened last is asked first, and one press backs out
 * of one drag; a taken press goes no further. Returns the function that withdraws the offer.
 */
export function offerEscape(target: EventTarget, take: Taker): () => void {
  let entry = listening.get(target);
  if (!entry) {
    const takers: Taker[] = [];
    const listener = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key !== 'Escape' || e.isComposing) return;
      for (let i = takers.length - 1; i >= 0; i--) {
        if (!takers[i]!()) continue;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
    };
    entry = { takers, listener };
    listening.set(target, entry);
    target.addEventListener('keydown', listener, true);
  }
  const own = entry;
  own.takers.push(take);
  return () => {
    const i = own.takers.lastIndexOf(take);
    if (i >= 0) own.takers.splice(i, 1);
    if (own.takers.length > 0 || listening.get(target) !== own) return;
    target.removeEventListener('keydown', own.listener, true);
    listening.delete(target);
  };
}

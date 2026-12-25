type Taker = () => boolean;

interface Listening {
  takers: Taker[];
  /** A press was taken and Escape is still down: its repeats are swallowed until it comes up. */
  held: boolean;
  /** Cmd went down during the held press: macOS sends no keyup for a key let go under Cmd, so Cmd's own keyup ends it. */
  withCmd: boolean;
  detach(): void;
}

const listening = new WeakMap<EventTarget, Listening>();

/**
 * Offer Escape keydowns on `target` (a window, in its capture phase) to `take`, which backs out of its drag and
 * answers true, or answers false to pass the key on. The drag opened last is asked first, and one press backs out
 * of one drag; a taken press goes no further, its autorepeat included, which is swallowed until the press is over
 * even after the last offer is withdrawn. The press is over at Escape's keyup, at a fresh Escape keydown (the keyup
 * was missed, and that one is offered as a new press), or at a window blur. Returns the function that withdraws the
 * offer.
 */
export function offerEscape(target: EventTarget, take: Taker): () => void {
  const own = listening.get(target) ?? listen(target);
  own.takers.push(take);
  return () => {
    const i = own.takers.lastIndexOf(take);
    if (i >= 0) own.takers.splice(i, 1);
    settle(target, own);
  };
}

/** Stop listening once nothing is left to hear: no offer, and no taken press still down. */
function settle(target: EventTarget, entry: Listening): void {
  if (entry.takers.length > 0 || entry.held || listening.get(target) !== entry) return;
  entry.detach();
  listening.delete(target);
}

function listen(target: EventTarget): Listening {
  const entry: Listening = { takers: [], held: false, withCmd: false, detach: () => {} };
  const release = (): void => {
    entry.held = false;
    entry.withCmd = false;
    settle(target, entry);
  };
  const onDown = (ev: Event): void => {
    const e = ev as KeyboardEvent;
    if (entry.held && (e.metaKey || e.key === 'Meta')) entry.withCmd = true;
    if (e.key !== 'Escape' || e.isComposing) return;
    if (e.repeat) {
      // A repeat is never a new press: swallow it when its press was taken, and offer it to no drag either way.
      if (!entry.held) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    entry.withCmd = false;
    const { takers } = entry;
    for (let i = takers.length - 1; i >= 0; i--) {
      // Held while it is offered: a taker withdraws its offer as it backs out, and the listener must outlive that.
      entry.held = true;
      if (!takers[i]!()) continue;
      entry.withCmd = e.metaKey;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    entry.held = false;
    settle(target, entry);
  };
  const onUp = (ev: Event): void => {
    const e = ev as KeyboardEvent;
    if (!entry.held) return;
    if (e.key === 'Escape' || (entry.withCmd && e.key === 'Meta' && !e.metaKey)) release();
  };
  // An element's own blur passes here too, on its way down.
  const onBlur = (e: Event): void => { if (entry.held && e.target === target) release(); };
  entry.detach = () => {
    target.removeEventListener('keydown', onDown, true);
    target.removeEventListener('keyup', onUp, true);
    target.removeEventListener('blur', onBlur, true);
  };
  listening.set(target, entry);
  target.addEventListener('keydown', onDown, true);
  target.addEventListener('keyup', onUp, true);
  target.addEventListener('blur', onBlur, true);
  return entry;
}

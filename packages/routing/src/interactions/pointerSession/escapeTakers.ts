import { replayedInputSurface } from '@weasel-js/gestures';

interface Taker {
  take: () => boolean;
  surface: Element | undefined;
}

interface Listening {
  takers: Taker[];
  /** Each input source whose Escape repeats are swallowed until its release. */
  held: Map<Element | undefined, { withCmd: boolean }>;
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
export function offerEscape(target: EventTarget, take: () => boolean, surface?: Element): () => void {
  const own = listening.get(target) ?? listen(target);
  const taker = { take, surface };
  own.takers.push(taker);
  return () => {
    const i = own.takers.lastIndexOf(taker);
    if (i >= 0) own.takers.splice(i, 1);
    settle(target, own);
  };
}

/** Stop listening once nothing is left to hear: no offer, and no taken press still down. */
function settle(target: EventTarget, entry: Listening): void {
  if (entry.takers.length > 0 || entry.held.size > 0 || listening.get(target) !== entry) return;
  entry.detach();
  listening.delete(target);
}

function listen(target: EventTarget): Listening {
  const entry: Listening = { takers: [], held: new Map(), detach: () => {} };
  const release = (surface: Element | undefined): void => {
    entry.held.delete(surface);
    settle(target, entry);
  };
  const onDown = (ev: Event): void => {
    const e = ev as KeyboardEvent;
    const surface = replayedInputSurface(e);
    const held = entry.held.get(surface);
    if (held && (e.metaKey || e.key === 'Meta')) held.withCmd = true;
    if (e.key !== 'Escape' || e.isComposing) return;
    if (e.repeat) {
      if (!held) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    const { takers } = entry;
    // A taker can withdraw during its callback, while the press still needs a listener for its release.
    entry.held.set(surface, { withCmd: e.metaKey });
    for (let i = takers.length - 1; i >= 0; i--) {
      const taker = takers[i]!;
      if (taker.surface !== surface) continue;
      let taken = true;
      try {
        taken = taker.take();
        if (taken) return;
      } finally {
        if (taken) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }
    }
    release(surface);
  };
  const onUp = (ev: Event): void => {
    const e = ev as KeyboardEvent;
    const surface = replayedInputSurface(e);
    const held = entry.held.get(surface);
    if (held && (e.key === 'Escape' || (held.withCmd && e.key === 'Meta' && !e.metaKey))) release(surface);
  };
  const onBlur = (e: Event): void => { if (e.target === target) release(undefined); };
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

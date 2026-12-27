import { registerDefaultFont, type FontAtlasUrls } from './registerDefaultFont';

/** Who hears each registration's promise settle. A lazy one is a single promise that may never settle, so it carries
 *  one continuation however many HUDs come and go, and a HUD that leaves is let go of. */
const waiting = new WeakMap<Promise<void>, Set<() => void>>();

/**
 * Registers the HUD's font, throwing where the family already holds other URLs, and runs `arrived` once it loads.
 * Returns the function that stops waiting for it. A load that fails warns once.
 */
export function onDefaultFont(urls: FontAtlasUrls | undefined, arrived: () => void): () => void {
  const load = registerDefaultFont(urls);
  let waiters = waiting.get(load);
  if (!waiters) {
    const mine = new Set<() => void>();
    waiting.set(load, mine);
    load.then(
      () => {
        waiting.delete(load);
        for (const fn of mine) fn();
      },
      (err) => { console.warn('weasel-hud: failed to register default font', err); },
    );
    waiters = mine;
  }
  const waiter = () => { arrived(); };
  waiters.add(waiter);
  return () => { waiters.delete(waiter); };
}

/** How many are waiting on `load`. @internal */
export function waitingOn(load: Promise<void>): number {
  return waiting.get(load)?.size ?? 0;
}

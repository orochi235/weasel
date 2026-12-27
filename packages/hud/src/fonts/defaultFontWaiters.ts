import { createEmitter, createPart } from '@weasel-js/registry';
import { registerDefaultFont, type FontAtlasUrls } from './registerDefaultFont';

/** Who hears each registration's promise settle. A lazy one is a single promise that may never settle, so it carries
 *  one continuation however many HUDs come and go, and a HUD that leaves is let go of. */
const arrivalOf = createPart((load: Promise<void>) => {
  const arrival = createEmitter();
  load.then(
    () => { arrival.emit(); },
    (err) => { console.warn('weasel-hud: failed to register default font', err); },
  );
  return arrival;
});

/**
 * Registers the HUD's font, throwing where the family already holds other URLs, and runs `arrived` once it loads.
 * Returns the function that stops waiting for it. A load that fails warns once.
 */
export function onDefaultFont(urls: FontAtlasUrls | undefined, arrived: () => void): () => void {
  return arrivalOf(registerDefaultFont(urls)).subscribe(arrived);
}

/** How many are waiting on `load`. @internal */
export function waitingOn(load: Promise<void>): number {
  return arrivalOf(load).size;
}

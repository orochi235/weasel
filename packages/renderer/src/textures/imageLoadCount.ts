import { createPart } from '@weasel-js/registry';
import { notifyImageReady } from '../images/imageReady';
import { textureRegistry } from './registerTexture';

interface Loads { count: number; counted: Event | undefined }

const loadsOf = createPart((image: HTMLImageElement): Loads => {
  const loads: Loads = { count: 0, counted: undefined };
  image.addEventListener('load', (event) => {
    countOnce(loads, event);
    // A draw between the pixels changing and this count kept the old ones.
    if (textureRegistry.entries().some(({ value }) => value.source === image)) notifyImageReady();
  }, { capture: true });
  return loads;
});

/** Observe an image even while it has no decoded pixels to count. */
export function observeImageLoads(image: HTMLImageElement): void {
  loadsOf(image);
}

function countOnce(loads: Loads, event: Event): void {
  if (loads.counted === event) return;
  loads.counted = event;
  loads.count++;
}

/** The `load` event `image` is dispatching now. The window whose listener is running holds it: this one, or the
 *  image's own. */
function loadUnderway(image: HTMLImageElement): Event | undefined {
  return [globalThis.event, image.ownerDocument.defaultView?.event]
    .find((event) => event?.type === 'load' && event.target === image);
}

/** How many loads `image` has finished since this was first asked of it, one whose `load` event is being dispatched
 *  included, whichever listener asks. */
export function imageLoadCount(image: HTMLImageElement): number {
  const loads = loadsOf(image);
  const event = loadUnderway(image);
  if (event) countOnce(loads, event);
  return loads.count;
}

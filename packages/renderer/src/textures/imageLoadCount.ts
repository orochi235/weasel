import { createPart } from '@weasel-js/registry';
import { notifyImageReady } from '../images/imageReady';
import { textureRegistry } from './registerTexture';

interface Loads {
  count: number;
  counted: Event | undefined;
  shadow?: { observer: MutationObserver; pending?: object };
}

const loadsOf = createPart((image: HTMLImageElement): Loads => {
  const loads: Loads = { count: 0, counted: undefined };
  if (image.getRootNode().nodeType === 11 && typeof image.decode === 'function') {
    const observer = new MutationObserver(() => beginDecode(image, loads));
    observer.observe(image, { attributes: true, attributeFilter: ['src', 'srcset', 'sizes'] });
    loads.shadow = { observer };
    image.addEventListener('error', () => endDecode(loads), { capture: true });
  }
  image.addEventListener('load', (event) => {
    endDecode(loads);
    countOnce(loads, event);
    // A draw between the pixels changing and this count kept the old ones.
    if (textureRegistry.entries().some(({ value }) => value.source === image)) notifyImageReady();
  }, { capture: true });
  return loads;
});

function beginDecode(image: HTMLImageElement, loads: Loads): void {
  const shadow = loads.shadow!;
  const pending = {};
  shadow.pending = pending;
  void image.decode().then(() => {
    if (shadow.pending !== pending) return;
    shadow.pending = undefined;
    loads.count++;
  }, () => {
    if (shadow.pending === pending) shadow.pending = undefined;
  });
}

function endDecode(loads: Loads): void {
  if (loads.shadow) {
    loads.shadow.observer.takeRecords();
    loads.shadow.pending = undefined;
  }
}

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
  else if (loads.shadow) {
    if (loads.shadow.observer.takeRecords().length > 0) beginDecode(image, loads);
    if (loads.shadow.pending && image.complete) loads.count++;
  }
  return loads.count;
}

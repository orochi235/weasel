import { listenToCaptureEvents, type CaptureEvent } from './captureEvents';
import { laidOutPx } from './captureBaseline';

/** `source` drawn at its natural size; undefined when it taints the canvas (another origin's), which then refuses to be read. */
function pixelsOf(source: HTMLImageElement | HTMLVideoElement, width: number, height: number): string | undefined {
  const canvas = source.ownerDocument.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(source, 0, 0, width, height);
    return canvasPixels(canvas);
  } catch {
    return;
  }
}

/**
 * Writes `el`'s laid-out size on `out`, whose natural size the picture loses: a video's comes with its source, and
 * where no script runs, as in an SVG drawn as an image, a `<canvas>` is an inline element of no size at all.
 */
export function holdBox(el: HTMLElement, out: HTMLElement): void {
  const computed = getComputedStyle(el);
  if (computed.display === 'inline') out.style.setProperty('display', 'inline-block', 'important');
  for (const side of ['width', 'height']) {
    const used = computed.getPropertyValue(side);
    if (used && used !== 'auto') out.style.setProperty(side, laidOutPx(used), 'important');
  }
}

/** The source of a readable canvas, including a blank bitmap, or undefined if the bitmap cannot be drawn. */
function canvasPixels(el: HTMLCanvasElement): string | undefined {
  if (el.width === 0 || el.height === 0) return;
  try {
    const source = el.toDataURL();
    return source === 'data:,' ? undefined : source;
  } catch {
    return;
  }
}

export function copyMedia(el: Element, inert: Document): Element | undefined {
  if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
  const pixels = el.localName === 'canvas' ? canvasPixels(el as HTMLCanvasElement)
    : el.localName === 'video' ? videoPixels(el as HTMLVideoElement) : undefined;
  if (!pixels) return;
  const img = inert.createElement('img');
  for (const { namespaceURI, name, value } of el.attributes) {
    img.setAttributeNS(namespaceURI, name, value);
  }
  for (const name of ['poster', 'autoplay', 'controls', 'loading', 'srcset', 'sizes', 'crossorigin']) img.removeAttribute(name);
  img.src = pixels;
  return img;
}

export interface ImageSource {
  readonly url: string;
  readonly density: number;
}

const settledImages = new WeakMap<HTMLImageElement, ImageSource>();

export function settledImage(img: HTMLImageElement): ImageSource | undefined {
  return settledImages.get(img);
}

function responsive(el: HTMLImageElement): boolean {
  return !!el.srcset || !!el.parentElement?.matches('picture:has(> source)');
}

function fullSizeImage(el: HTMLImageElement, url: string): HTMLImageElement {
  const whole = el.ownerDocument.createElement('img');
  whole.crossOrigin = el.crossOrigin;
  whole.referrerPolicy = el.referrerPolicy;
  whole.src = url;
  return whole;
}

interface ImageChoice {
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly whole: HTMLImageElement;
}

const pendingImages = new WeakMap<HTMLImageElement, ImageChoice>();

export function pendingImage(img: HTMLImageElement): ImageChoice | undefined {
  return pendingImages.get(img);
}

export function selectedImage(el: HTMLImageElement): ImageChoice | undefined {
  if (!el.currentSrc || !el.naturalWidth || !el.naturalHeight) return undefined;
  return { url: el.currentSrc, width: el.naturalWidth, height: el.naturalHeight, whole: fullSizeImage(el, el.currentSrc) };
}

/** A selected source and the density at which the browser lays it out. */
export function imageSource({ url, width, height, whole }: ImageChoice): ImageSource | undefined {
  if (!whole.complete || !whole.naturalWidth || !whole.naturalHeight) return undefined;
  // Layout exposes whole natural pixels. The longer side gives the closer density.
  const density = width >= height ? whole.naturalWidth / width : whole.naturalHeight / height;
  return { url, density };
}

export function writeImageSource(img: HTMLImageElement, source: ImageSource): void {
  for (const name of ['src', 'srcset', 'sizes', 'loading']) img.removeAttribute(name);
  for (const choice of Array.from(img.parentElement?.matches('picture') ? img.parentElement.querySelectorAll(':scope > source') : [])) {
    choice.remove();
  }
  if (source.density === 1) img.setAttribute('src', source.url);
  else img.setAttribute('srcset', `${source.url.replace(/\s|,$/g, encodeURIComponent)} ${source.density}x`);
  pendingImages.delete(img);
  settledImages.set(img, source);
}

/** Records a decoded choice, or leaves its candidates for embedding to resolve. */
export function keepImage(el: HTMLImageElement, out: HTMLImageElement): void {
  if (!responsive(el)) {
    const url = el.currentSrc || el.src;
    if (!url) return;
    const pixels = !url.startsWith('data:') && el.complete && el.naturalWidth
      ? pixelsOf(el, el.naturalWidth, el.naturalHeight) : undefined;
    writeImageSource(out, { url: pixels ?? url, density: 1 });
    return;
  }
  const choice = selectedImage(el);
  if (!choice) return;
  const source = imageSource(choice);
  if (source) writeImageSource(out, source);
  else pendingImages.set(out, choice);
}

const dismissedPosters = new WeakSet<HTMLVideoElement>();

function trackPoster(event: Event): void {
  const video = event.target;
  if (!(video instanceof HTMLVideoElement)) return;
  if (event.type === 'emptied') dismissedPosters.delete(video);
  else dismissedPosters.add(video);
}

export const posterEvents: readonly CaptureEvent[] = [
  ['seeking', trackPoster], ['play', trackPoster], ['emptied', trackPoster],
];

export function trackVideoPosters(target: Window): () => void {
  return listenToCaptureEvents(target, posterEvents);
}

/** What a video shows now: its poster until it first plays or seeks, then its current frame. Undefined while neither is decoded. */
function videoPixels(el: HTMLVideoElement): string | undefined {
  if (el.poster && !dismissedPosters.has(el) && el.paused && el.currentTime === 0 && el.played.length === 0) {
    // The browser holds the poster it is showing, so an image of it is complete at once.
    const poster = el.ownerDocument.createElement('img');
    poster.src = el.poster;
    if (poster.complete && poster.naturalWidth > 0) {
      return pixelsOf(poster, poster.naturalWidth, poster.naturalHeight) ?? el.poster;
    }
  }
  if (el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || el.videoWidth === 0) return;
  return pixelsOf(el, el.videoWidth, el.videoHeight);
}

/** Where no script runs, as in an SVG drawn as an image, a video shows controls whether or not it asks for them. */
export const REPLACED_CSS = 'video:not([controls])::-webkit-media-controls{display:none !important}';

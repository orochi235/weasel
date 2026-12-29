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

/** How many of `src`'s pixels `el`, showing it, lays out as one, as its `srcset` or `sizes` chose; undefined where `src` is not decoded. */
function densityOf(el: HTMLImageElement, src: string): number | undefined {
  if (!el.srcset && el.parentElement?.localName !== 'picture') return 1;
  // The browser holds the image it is showing, so another of it is complete at once.
  const whole = el.ownerDocument.createElement('img');
  whole.src = src;
  if (!whole.complete || whole.naturalWidth === 0) return;
  const [across, down] = [whole.naturalWidth / el.naturalWidth, whole.naturalHeight / el.naturalHeight];
  // Natural sizes are whole pixels, so the longer side gives the closer answer.
  return el.naturalWidth >= el.naturalHeight ? across : down;
}

/** The attributes that show what `el` shows, at its natural size, with nothing left to load; undefined where it can't be read. */
function shownSource(el: HTMLImageElement): { name: 'src' | 'srcset'; value: string } | undefined {
  const selected = el.currentSrc || el.src;
  const density = selected.startsWith('data:') ? densityOf(el, selected) : undefined;
  if (density === 1) return { name: 'src', value: selected };
  // With a `src` beside it, a denser candidate is passed over on a screen of one pixel to the pixel.
  if (density) return { name: 'srcset', value: `${selected.replace(/\s|,$/g, encodeURIComponent)} ${density}x` };
  const src = pixelsOf(el, el.naturalWidth, el.naturalHeight);
  return src === undefined ? undefined : { name: 'src', value: src };
}

/**
 * Swaps an `<img>`'s source for a data URL of its decoded pixels, since an SVG drawn as an image loads no URL it names.
 * An image not yet decoded, or one that taints a canvas, names the one source it would show, for its file to be embedded.
 */
export function keepImage(el: HTMLImageElement, out: HTMLImageElement): void {
  // One that has not begun to load has chosen nothing from its set, which `embedResources` has it do.
  const chosen = el.currentSrc || (el.srcset || el.parentElement?.localName === 'picture' ? '' : el.src);
  const source = (el.complete && el.naturalWidth > 0 && shownSource(el)) || (chosen && { name: 'src', value: chosen });
  if (!source) return;
  for (const name of ['src', 'srcset', 'sizes', 'loading']) out.removeAttribute(name);
  out.setAttribute(source.name, source.value);
  // A `<picture>`'s sources would choose again over the new source.
  if (out.parentElement?.localName === 'picture') {
    for (const choice of Array.from(out.parentElement.querySelectorAll(':scope > source'))) choice.remove();
  }
}

const dismissedPosters = new WeakSet<HTMLVideoElement>();

export function trackVideoPosters(target: Window): () => void {
  const track = (event: Event) => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    if (event.type === 'emptied') dismissedPosters.delete(video);
    else dismissedPosters.add(video);
  };
  const events = ['seeking', 'play', 'emptied'];
  for (const event of events) target.addEventListener(event, track, true);
  return () => {
    for (const event of events) target.removeEventListener(event, track, true);
  };
}

/** What a video shows now: its poster until it first plays or seeks, then its current frame. Undefined while neither is decoded. */
function videoPixels(el: HTMLVideoElement): string | undefined {
  // Media events in a shadow root do not reach the window listener.
  if (el.poster && !dismissedPosters.has(el) && el.paused && el.currentTime === 0 && el.played.length === 0) {
    // The browser holds the poster it is showing, so an image of it is complete at once.
    const poster = el.ownerDocument.createElement('img');
    poster.src = el.poster;
    if (poster.complete && poster.naturalWidth > 0) {
      const pixels = pixelsOf(poster, poster.naturalWidth, poster.naturalHeight);
      if (pixels) return pixels;
    }
  }
  if (el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || el.videoWidth === 0) return;
  return pixelsOf(el, el.videoWidth, el.videoHeight);
}

/** Where no script runs, as in an SVG drawn as an image, a video shows controls whether or not it asks for them. */
export const REPLACED_CSS = 'video:not([controls])::-webkit-media-controls{display:none !important}';

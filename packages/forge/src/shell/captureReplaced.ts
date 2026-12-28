import { splitTopLevel } from '@weasel-js/svg';
import { laidOutPx } from './captureBaseline';

/** What a replaced element shows: an image as a data URL, and its natural size. */
interface Pixels {
  src: string;
  width: number;
  height: number;
}

/** `source` drawn at its natural size; undefined when it taints the canvas (another origin's), which then refuses to be read. */
function pixelsOf(source: HTMLImageElement | HTMLVideoElement, width: number, height: number): Pixels | undefined {
  const canvas = source.ownerDocument.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(source, 0, 0, width, height);
    return { src: canvas.toDataURL(), width, height };
  } catch {
    return;
  }
}

/** The `background-size` that sizes an image of `width × height` in `el`'s content box as `el`'s `object-fit` does. */
function fittedSize(el: Element, computed: CSSStyleDeclaration, { width, height }: Pixels): string {
  const natural = `${width}px ${height}px`;
  switch (computed.objectFit) {
    case 'contain':
    case 'cover':
      return computed.objectFit;
    case 'none':
      return natural;
    case 'scale-down': {
      const across = el.clientWidth - parseFloat(computed.paddingLeft) - parseFloat(computed.paddingRight);
      const down = el.clientHeight - parseFloat(computed.paddingTop) - parseFloat(computed.paddingBottom);
      return width <= across && height <= down ? natural : 'contain';
    }
    default:
      return '100% 100%';
  }
}

/**
 * Paints `pixels` on `out` where `el` shows its content: in the content box, by its `object-fit` and `object-position`,
 * over its own background. The copy stays an element of its tag, so the story's rules for it still match.
 */
function paintContent(el: HTMLElement, out: HTMLElement, pixels: Pixels): void {
  const computed = getComputedStyle(el);
  const image = computed.backgroundImage || 'none';
  const layers = splitTopLevel(image, ',').length;
  out.style.setProperty('background-image', `url("${pixels.src}"), ${image}`, 'important');
  for (const [name, painted, fallback] of [
    ['background-origin', 'content-box', 'padding-box'],
    ['background-clip', 'content-box', 'border-box'],
    ['background-size', fittedSize(el, computed, pixels), 'auto'],
    ['background-repeat', 'no-repeat', 'repeat'],
    ['background-position', computed.objectPosition || '50% 50%', '0% 0%'],
    ['background-attachment', 'scroll', 'scroll'],
    ['background-blend-mode', 'normal', 'normal'],
  ] as const) {
    const values = splitTopLevel(computed.getPropertyValue(name) || fallback, ',');
    const original = Array.from({ length: layers }, (_, i) => values[i % values.length]);
    out.style.setProperty(name, [painted, ...original].join(', '), 'important');
  }
}

/**
 * Writes `el`'s laid-out size on `out`, whose natural size the picture loses: a video's comes with its source, and
 * where no script runs, as in an SVG drawn as an image, a `<canvas>` is an inline element of no size at all.
 */
function holdBox(el: HTMLElement, out: HTMLElement): void {
  const computed = getComputedStyle(el);
  if (computed.display === 'inline') out.style.setProperty('display', 'inline-block', 'important');
  for (const side of ['width', 'height']) {
    const used = computed.getPropertyValue(side);
    if (used && used !== 'auto') out.style.setProperty(side, laidOutPx(used), 'important');
  }
}

/** Paints a canvas's bitmap, which a clone does not carry. One that refuses to be read (drawn from another origin) stays blank. */
export function keepCanvas(el: HTMLCanvasElement, out: HTMLCanvasElement): void {
  holdBox(el, out);
  let src: string;
  try {
    src = el.toDataURL();
  } catch {
    return;
  }
  paintContent(el, out, { src, width: el.width, height: el.height });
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
  const src = pixelsOf(el, el.naturalWidth, el.naturalHeight)?.src;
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

/** What a video shows now: its poster until it first plays or seeks, then its current frame. Undefined while neither is decoded. */
function videoPixels(el: HTMLVideoElement): Pixels | undefined {
  if (el.poster && el.paused && el.currentTime === 0 && el.played.length === 0) {
    // The browser holds the poster it is showing, so an image of it is complete at once.
    const poster = el.ownerDocument.createElement('img');
    poster.src = el.poster;
    return poster.complete && poster.naturalWidth > 0 ? pixelsOf(poster, poster.naturalWidth, poster.naturalHeight) : undefined;
  }
  if (el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || el.videoWidth === 0) return;
  return pixelsOf(el, el.videoWidth, el.videoHeight);
}

/** Paints what a video shows, and drops its sources, which the picture could not load, and its controls, which would cover it. */
export function keepVideo(el: HTMLVideoElement, out: HTMLVideoElement): void {
  holdBox(el, out);
  const pixels = videoPixels(el);
  if (!pixels) return;
  paintContent(el, out, pixels);
  for (const name of ['src', 'poster', 'autoplay', 'controls']) out.removeAttribute(name);
  for (const source of Array.from(out.querySelectorAll(':scope > source'))) source.remove();
}

/** Where no script runs, as in an SVG drawn as an image, a video shows controls whether or not it asks for them. */
export const REPLACED_CSS = 'video:not([controls])::-webkit-media-controls{display:none !important}';

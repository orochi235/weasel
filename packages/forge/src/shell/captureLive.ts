import { splitTopLevel } from '@weasel-js/svg';
import { FLAT } from './captureBaseline';

function keepInput(el: HTMLInputElement, out: HTMLInputElement): void {
  if (el.type === 'checkbox' || el.type === 'radio') keepChecked(el, out);
  else if (el.type === 'password') out.removeAttribute('value');
  else if (el.type !== 'file') out.setAttribute('value', el.value);
}

/** A single select with nothing picked picks its first option once it is markup again; a hidden blank one keeps it blank. */
function keepSelect(el: HTMLSelectElement, out: HTMLSelectElement): void {
  if (el.multiple || el.size > 1 || el.selectedIndex !== -1) return;
  const blank = out.ownerDocument.createElement('option');
  blank.setAttribute('selected', '');
  blank.setAttribute('disabled', '');
  blank.setAttribute('hidden', '');
  out.prepend(blank);
}

/** Records live state that cloning and serialization omit. */
export function keepLive(el: Element, out: Element): void {
  switch (el.localName) {
    case 'input': return keepInput(el as HTMLInputElement, out as HTMLInputElement);
    case 'textarea': out.textContent = (el as HTMLTextAreaElement).value; return;
    case 'option': out.toggleAttribute('selected', (el as HTMLOptionElement).selected); return;
    case 'select': return keepSelect(el as HTMLSelectElement, out as HTMLSelectElement);
    case 'canvas': return keepCanvas(el as HTMLCanvasElement, out as HTMLCanvasElement);
    case 'img': return keepImage(el as HTMLImageElement, out as HTMLImageElement);
  }
}

const MIXED = 'data-fg-indeterminate';

/** A checkbox or radio's `checked`, and a checkbox's mixed state, which only a property holds, as a mark `liveCss` reads. */
function keepChecked(el: HTMLInputElement, out: HTMLInputElement): void {
  out.toggleAttribute('checked', el.checked);
  if (el.type !== 'checkbox' || !el.indeterminate) return;
  const style = getComputedStyle(el);
  const native = style.appearance !== 'none';
  out.setAttribute(MIXED, native ? 'native' : '');
  if (native && out.hasAttribute(FLAT)) out.style.setProperty('appearance', 'none', 'important');
  if (style.accentColor && style.accentColor !== 'auto') out.style.setProperty('--fg-mixed', style.accentColor);
}

const MIXED_SELECTOR_TOKEN = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|(:indeterminate)(?![-\w\u0080-\uFFFF\\])/gi;

/** Only selectors can refer to the live pseudo-class. */
export function liveCss(rule: CSSRule): string {
  const text = rule.cssText;
  const selector = rule instanceof CSSStyleRule ? rule.selectorText : '';
  const rewritten = selector.replace(MIXED_SELECTOR_TOKEN, (token, mixed) =>
    mixed ? `:is(${token}, [${MIXED}])` : token,
  );
  let end = selector.length;
  let result = rewritten;
  if ('cssRules' in rule) {
    for (const child of Array.from(rule.cssRules as CSSRuleList)) {
      const start = text.indexOf(child.cssText, end);
      if (start < 0) continue;
      result += text.slice(end, start) + liveCss(child);
      end = start + child.cssText.length;
    }
  }
  return result + text.slice(end);
}

/** A stand-in for the platform's own mixed checkbox, which no markup can ask for, under any rule the story writes. */
const mixedSelector = `[${MIXED}='native']`;
const mixedStyle = [
  ['appearance', 'none'],
  ['box-sizing', 'border-box'],
  ['width', '13px'],
  ['height', '13px'],
  ['margin', '3px 3px 3px 4px'],
  ['border-radius', '2px'],
  ['background', 'var(--fg-mixed, AccentColor) linear-gradient(Canvas, Canvas) center / 7px 2px no-repeat'],
];
const mixedBody = (priority = '') => mixedStyle.map(([name, value]) => `${name}:${value}${priority};`).join('');
export const LIVE_STATE_CSS = `:where(${mixedSelector}){${mixedBody()}}`;
export const FLAT_LIVE_STATE_CSS = `[${FLAT}]${mixedSelector}{${mixedBody(' !important')}}`;

const CANVAS_BACKGROUND = [
  ['background-origin', 'content-box', 'padding-box'],
  ['background-clip', 'content-box', 'border-box'],
  ['background-size', '100% 100%', 'auto'],
  ['background-repeat', 'no-repeat', 'repeat'],
  ['background-position', '0% 0%', '0% 0%'],
  ['background-attachment', 'scroll', 'scroll'],
  ['background-blend-mode', 'normal', 'normal'],
] as const;

/**
 * Paints each canvas in `copy` with its source's pixels, since a clone carries no bitmap. The copy stays a canvas, so
 * the story's rules for it, and its box, are as they were; the pixels fill its content box. A canvas that refuses to
 * be read (drawn from another origin) stays blank.
 */
function keepCanvas(el: HTMLCanvasElement, out: HTMLCanvasElement): void {
  let src: string;
  try {
    src = el.toDataURL();
  } catch {
    return;
  }
  const computed = getComputedStyle(el);
  const image = computed.backgroundImage || 'none';
  const layers = splitTopLevel(image, ',').length;
  out.style.setProperty('background-image', `url("${src}"), ${image}`, 'important');
  for (const [name, bitmap, fallback] of CANVAS_BACKGROUND) {
    const values = splitTopLevel(computed.getPropertyValue(name) || fallback, ',');
    const original = Array.from({ length: layers }, (_, i) => values[i % values.length]);
    out.style.setProperty(name, [bitmap, ...original].join(', '), 'important');
  }
}

/**
 * Swaps each `<img>` source in `copy` for a data URL of its decoded pixels, since an SVG drawn as an image loads no
 * URL it names. An image not yet decoded, or one that taints a canvas (another origin's), is left as it was.
 */
function keepImage(el: HTMLImageElement, out: HTMLImageElement): void {
  if (!el.complete || el.naturalWidth === 0) return;
  const selected = el.currentSrc || el.src;
  const src = selected.startsWith('data:') ? selected : imagePixels(el);
  if (src === undefined) return;
  out.setAttribute('src', src);
  out.removeAttribute('srcset');
  out.removeAttribute('sizes');
  // A `<picture>`'s sources would choose again over the new source.
  if (out.parentElement?.localName === 'picture') {
    for (const choice of Array.from(out.parentElement.querySelectorAll(':scope > source'))) choice.remove();
  }
}

function imagePixels(el: HTMLImageElement): string | undefined {
  const canvas = el.ownerDocument.createElement('canvas');
  canvas.width = el.naturalWidth;
  canvas.height = el.naturalHeight;
  try {
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(el, 0, 0);
    return canvas.toDataURL();
  } catch {
    return;
  }
}

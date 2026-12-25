import { splitTopLevel } from '@weasel-js/svg';
import { cssRulesOf } from '../frame/cssVarUse';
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

/** Whether a media query list holds where the story is shown. */
export type MediaMatch = (media: string) => boolean;

/** `doc`'s window's answer to a media query list; every list holds where it has no `matchMedia`. */
export function liveMedia(doc: Document): MediaMatch {
  const view = doc.defaultView;
  return (media) => {
    const query = media.trim();
    if (!query || query === 'all' || typeof view?.matchMedia !== 'function') return true;
    return view.matchMedia(query).matches;
  };
}

/**
 * `sheet`'s rules as the live document applies them, for a copy in another document with another viewport: nothing
 * when its media do not hold, its imports followed, and every media condition answered already.
 */
export function liveSheetCss(sheet: CSSStyleSheet, matches: MediaMatch): string {
  if (!matches(sheet.media?.mediaText ?? '')) return '';
  const rules = cssRulesOf(sheet);
  return rules ? Array.from(rules, (rule) => liveCss(rule, matches)).filter(Boolean).join('\n') : '';
}

/** An `@import`'s rules where it stood: wrapped in its layer and its `@supports` condition, and dropped when its media do not hold. */
function importedCss(rule: CSSImportRule, matches: MediaMatch): string {
  // A cross-origin sheet refuses to be read, and is skipped.
  if (!rule.styleSheet || !matches(rule.media?.mediaText ?? '')) return '';
  let body = liveSheetCss(rule.styleSheet, matches);
  const supports = (rule as CSSImportRule & { supportsText?: string | null }).supportsText;
  if (supports) body = `@supports ${supports}{${body}}`;
  const layer = (rule as CSSImportRule & { layerName?: string | null }).layerName;
  if (layer != null) body = `@layer${layer ? ` ${layer}` : ''}{${body}}`;
  return body;
}

/**
 * `rule` as the copy of a story needs it. Only selectors can refer to the live pseudo-class, which is rewritten to the
 * mark `keepChecked` leaves. A media condition is answered by `matches`, the live window's, since the copy is drawn in
 * a document whose viewport is the picture: a rule under one that holds stays, under `@media all`, and the rest go.
 */
export function liveCss(rule: CSSRule, matches: MediaMatch = () => true): string {
  if (typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule) return importedCss(rule, matches);
  if (typeof CSSMediaRule !== 'undefined' && rule instanceof CSSMediaRule) {
    if (!matches(rule.media?.mediaText ?? '')) return '';
    return `@media all{${Array.from(rule.cssRules, (child) => liveCss(child, matches)).join('\n')}}`;
  }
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
      result += text.slice(end, start) + liveCss(child, matches);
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

/**
 * Shows the copy of `el`'s content where `el`'s scroll offset left it, which markup cannot hold. `children` pairs each
 * child `el` shows with its copy: each element copy is translated back by the offset, on top of its own translate, and
 * each text copy wrapped in an inline box offset the same way. Layout is unchanged; only where the content paints
 * moves, as scrolling moves it.
 */
export function keepScroll(el: Element, children: readonly (readonly [Node, Node])[]): void {
  const [dx, dy] = [-el.scrollLeft, -el.scrollTop];
  if (!dx && !dy) return;
  for (const [source, copy] of children) {
    if (copy.nodeType === Node.TEXT_NODE) {
      if (!copy.textContent?.trim() || !copy.parentNode) continue;
      const box = copy.ownerDocument!.createElement('fg-scrolled');
      box.setAttribute('style', `position:relative !important;left:${dx}px !important;top:${dy}px !important`);
      copy.parentNode.replaceChild(box, copy);
      box.append(copy);
      continue;
    }
    if (!(source instanceof Element) || !(copy instanceof Element) || !('style' in copy)) continue;
    const own = getComputedStyle(source).translate;
    const [x = '0px', y = '0px', z] = own && own !== 'none' ? splitTopLevel(own, ' ').filter(Boolean) : [];
    const moved = [`calc(${x} + ${dx}px)`, `calc(${y} + ${dy}px)`, ...(z ? [z] : [])].join(' ');
    (copy as HTMLElement).style.setProperty('translate', moved, 'important');
  }
}

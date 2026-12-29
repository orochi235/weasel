import { laidOutPx } from './captureBaseline';
import { keepCanvas, keepImage, keepVideo } from './captureReplaced';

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
    case 'video': return keepVideo(el as HTMLVideoElement, out as HTMLVideoElement);
  }
}

/** A checkbox or radio's `checked`, and a checkbox's mixed state, which only a property holds. */
function keepChecked(el: HTMLInputElement, out: HTMLInputElement): void {
  out.toggleAttribute('checked', el.checked);
  if (el.type === 'radio') out.removeAttribute('name');
  if (el.type !== 'checkbox' || !el.indeterminate) return;
  const style = getComputedStyle(el);
  // One the story draws itself has its mixed look restated.
  if (style.appearance !== 'none') drawMixed(style, el.matches(':disabled'), out);
}

/**
 * Draws the platform's own mixed checkbox, which no markup can ask for: a dash on a square as wide as the box's shorter
 * side, in the middle of the box the checkbox laid out. Only what the platform draws is written; the
 * rest is restated.
 */
function drawMixed(style: CSSStyleDeclaration, disabled: boolean, out: HTMLInputElement): void {
  const contentBox = style.boxSizing === 'content-box';
  const px = (value: string) => parseFloat(value) || 0;
  const width = parseFloat(style.width) + (contentBox ? px(style.paddingLeft) + px(style.paddingRight) + px(style.borderLeftWidth) + px(style.borderRightWidth) : 0);
  const height = parseFloat(style.height) + (contentBox ? px(style.paddingTop) + px(style.paddingBottom) + px(style.borderTopWidth) + px(style.borderBottomWidth) : 0);
  const side = Math.min(width, height);
  // An unrendered box computes `auto`, and shows nothing.
  if (Number.isNaN(side)) return;
  const accent = style.accentColor && style.accentColor !== 'auto' ? style.accentColor : 'AccentColor';
  const fill = disabled ? 'color-mix(in srgb, GrayText 35%, Canvas)' : accent;
  const solid = (color: string) => `linear-gradient(${color}, ${color})`;
  const drawn: [string, string][] = [
    ['appearance', 'none'],
    ['width', laidOutPx(style.width)],
    ['height', laidOutPx(style.height)],
    ...['top', 'right', 'bottom', 'left'].map((edge): [string, string] => [`margin-${edge}`, style.getPropertyValue(`margin-${edge}`)]),
    ['border-color', 'transparent'],
    ['border-radius', `${side * 0.15}px`],
    ['background', 'none'],
    ['background-image', `${solid('Canvas')}, ${solid(fill)}`],
    ['background-origin', 'border-box'],
    ['background-position', 'center'],
    ['background-repeat', 'no-repeat'],
    ['background-size', `${side * 0.54}px ${side * 0.15}px, ${side}px ${side}px`],
  ];
  for (const [name, value] of drawn) out.style.setProperty(name, value, 'important');
}

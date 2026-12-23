import { stillLoads } from './frameCopy';
import type { TopLayerCopies } from './topLayerCopy';

export function matching<K extends keyof HTMLElementTagNameMap>(
  root: Element,
  selector: K,
): HTMLElementTagNameMap[K][];
export function matching(root: Element, selector: string): Element[];
export function matching(root: Element, selector: string): Element[] {
  return [...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)];
}

/** Paints each canvas in `copy` with what the canvas at the same place in `root` shows now. */
export function copyCanvases(root: Element, copy: Element): void {
  const from = matching(root, 'canvas');
  const to = matching(copy, 'canvas');
  from.forEach((source, i) => {
    const target = to[i];
    if (!target || source.width === 0 || source.height === 0) return;
    if (target.width !== source.width) target.width = source.width;
    if (target.height !== source.height) target.height = source.height;
    const ctx = target.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(source, 0, 0);
  });
}

const isInput = (el: Element): el is HTMLInputElement => el.localName === 'input';
const isTextArea = (el: Element): el is HTMLTextAreaElement => el.localName === 'textarea';
const isOption = (el: Element): el is HTMLOptionElement => el.localName === 'option';

/** Gives each element in `copy` the scroll offsets of the element at the same place in `root`, and its place in the top
 *  layer: neither is in the markup a clone copies, and neither changes it. */
export function mirrorState(root: Element, copy: Element, topLayer: TopLayerCopies): void {
  const from = matching(root, '*');
  const to = matching(copy, '*');
  from.forEach((source, i) => {
    const target = to[i];
    if (!target) return;
    if (target.scrollTop !== source.scrollTop) target.scrollTop = source.scrollTop;
    if (target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
    topLayer.mirror(source, target);
  });
}

const CONTROLS = 'input, textarea, option';

export function controlMirror(root: Element, copy: Element): (() => void) | null {
  const sources = matching(root, CONTROLS);
  if (!sources.length) return null;
  const targets = matching(copy, CONTROLS);
  return () =>
    sources.forEach((source, i) => {
      const target = targets[i];
      if (!target) return;
      if (isInput(source) && isInput(target)) {
        if (source.type.toLowerCase() !== 'file' && target.value !== source.value)
          target.value = source.value;
        if (target.checked !== source.checked) target.checked = source.checked;
        if (target.indeterminate !== source.indeterminate)
          target.indeterminate = source.indeterminate;
      } else if (isTextArea(source) && isTextArea(target)) {
        if (target.value !== source.value) target.value = source.value;
      } else if (isOption(source) && isOption(target)) {
        if (target.selected !== source.selected) target.selected = source.selected;
      }
    });
}

/** Events after which a root's scroll offsets, control state or top layer may differ from its copy's. */
export const STATE_EVENTS = [
  'scroll',
  'input',
  'change',
  'toggle',
  // What opens into the top layer can still be on its way there when it says it has opened.
  'transitionend',
  'animationend',
] as const;

/**
 * Takes the live behavior out of a copy before it is connected: a name would answer the trial's `getElementsByName`
 * and `document[name]` lookups, put a radio in the trial's radio group (unchecking its checked one) and a `<details>`
 * in its accordion, a control naming a form by `form` would be submitted with the trial's, an id would answer the
 * trial's own `getElementById`, `for` and `url(#…)` lookups, and what {@link stillLoads} takes out would load or play
 * a second time.
 */
export function stillCopy(copy: Element): void {
  for (const el of matching(copy, '[id]')) el.removeAttribute('id');
  for (const el of matching(copy, '[name]'))
    if (el.localName !== 'slot') el.removeAttribute('name');
  for (const control of matching(copy, '[form]')) control.removeAttribute('form');
  stillLoads(copy);
}

import type { ElementPair } from './copyTree';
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

const isCanvas = (el: Element): el is HTMLCanvasElement => el.localName === 'canvas';

export function canvasMirror(pairs: readonly ElementPair[]): (() => void) | null {
  const canvases = pairs.filter(
    (pair): pair is readonly [HTMLCanvasElement, HTMLCanvasElement] =>
      isCanvas(pair[0]) && isCanvas(pair[1]),
  );
  if (!canvases.length) return null;
  return () => {
    for (const [source, target] of canvases) {
      if (source.width === 0 || source.height === 0) continue;
      if (target.width !== source.width) target.width = source.width;
      if (target.height !== source.height) target.height = source.height;
      const ctx = target.getContext('2d');
      if (!ctx) continue;
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(source, 0, 0);
    }
  };
}

const isInput = (el: Element): el is HTMLInputElement => el.localName === 'input';
const isTextArea = (el: Element): el is HTMLTextAreaElement => el.localName === 'textarea';
const isOption = (el: Element): el is HTMLOptionElement => el.localName === 'option';

/** Gives each element in `copy` the scroll offsets of the element at the same place in `root`, and its place in the top
 *  layer: neither is in the markup a clone copies, and neither changes it. */
export function mirrorState(pairs: readonly ElementPair[], topLayer: TopLayerCopies): void {
  for (const [source, target] of pairs) {
    if (target.scrollTop !== source.scrollTop) target.scrollTop = source.scrollTop;
    if (target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
    topLayer.mirror(source, target);
  }
  topLayer.restack();
}

const CONTROLS = 'input, textarea, option';

export function controlMirror(pairs: readonly ElementPair[]): (() => void) | null {
  const controls = pairs.filter(([source]) => source.matches(CONTROLS));
  if (!controls.length) return null;
  return () =>
    controls.forEach(([source, target]) => {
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
  'beforetoggle',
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

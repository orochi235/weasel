import { FLAT_PSEUDOS } from './captureFlat';

/** Stops everything in a picture, which would start each animation over. What was animating is held by `holdFrame`. */
export const STILL_CSS = ['', ...FLAT_PSEUDOS.map(({ name }) => name)]
  .map((pseudo) => `[data-fg-capture] *${pseudo}{animation:none !important;transition:none !important}`)
  .join('');

/** The properties animations hold on an element, and on each of its pseudo-elements, by its name ('' for the element). */
type Animated = Map<string, Set<string>>;

const NOT_PROPERTIES = new Set(['offset', 'computedOffset', 'easing', 'composite']);
const RENAMED = new Map([['cssFloat', 'float'], ['cssOffset', 'offset']]);

/** The CSS name of a keyframe's `key`. */
const propertyOf = (key: string) =>
  RENAMED.get(key) ?? (key.startsWith('--') ? key : key.replace(/^webkit/, 'Webkit').replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));

/** What every animation and transition in effect on `root`, or inside it, sets. */
export function animatedIn(root: Element): ReadonlyMap<Element, Animated> {
  const byElement = new Map<Element, Animated>();
  if (typeof root.getAnimations !== 'function') return byElement;
  for (const { effect } of root.getAnimations({ subtree: true })) {
    if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
    const animated: Animated = byElement.get(effect.target) ?? new Map();
    byElement.set(effect.target, animated);
    const pseudo = effect.pseudoElement ?? '';
    const names = animated.get(pseudo) ?? new Set();
    animated.set(pseudo, names);
    for (const key of effect.getKeyframes().flatMap(Object.keys)) if (!NOT_PROPERTIES.has(key)) names.add(propertyOf(key));
  }
  return byElement;
}

/**
 * Writes on `out`, a copy of `el` the story's own rules still reach, what `el`'s animations have each property at now.
 * `rule` writes a rule for one of `out`'s pseudo-elements.
 */
export function holdFrame(el: Element, out: Element, animated: Animated | undefined, rule: (pseudo: string, body: string) => void): void {
  if (!('style' in out)) return;
  const { style } = out as HTMLElement;
  // An important inline declaration beats the rule that stops the rest.
  for (const name of ['animation', 'transition']) {
    if (style.getPropertyPriority(name)) style.setProperty(name, 'none', 'important');
  }
  for (const [pseudo, names] of animated ?? []) {
    const computed = getComputedStyle(el, pseudo || null);
    const held = Array.from(names, (name) => [name, computed.getPropertyValue(name)] as const).filter(([, value]) => value !== '');
    if (pseudo) rule(pseudo, held.map(([name, value]) => `${name}:${value} !important;`).join(''));
    else for (const [name, value] of held) style.setProperty(name, value, 'important');
  }
}

/** An element's CSS animations as the cascade leaves their longhands, one record per animation. */
import { specifiedOf } from '../cascade/specified';
import { instanceParentOf } from '../cascade/useInstances';
import { nameOf } from '../stylesheets/cssScan';
import type { InheritedTiming } from './cssKeyframes';
import {
  cssDuration, cssEasing, cssTime, DIRECTIONS, FILLS, iterationCount, longhandOf, NAMED_EASE, PLAY_STATES, readComposition, splitList,
  type CssAnimation, type CssComposition, type CssDirection, type CssEasing, type CssFillMode,
} from './cssTiming';

/** Item `i` of `el`'s list of easings; `ease` where it gives none that can be read. */
function easingAt(el: Element, i: number): CssEasing | undefined {
  const raw = longhandOf(specifiedOf(el, 'animation-timing-function'), i);
  const easing = raw === undefined ? null : cssEasing(raw);
  return easing === null ? NAMED_EASE : easing;
}

/** Item `i` of `el`'s list of compositions; `replace` where it gives none that can be read. */
const compositionAt = (el: Element, i: number): CssComposition =>
  readComposition(longhandOf(specifiedOf(el, 'animation-composition'), i) ?? '') ?? 'replace';

/** What a keyframe on `el` that sets an animation longhand to `inherit` takes from `el`'s parent. */
export const inheritedTimingOf = (el: Element): InheritedTiming => {
  const parent = instanceParentOf(el);
  return { easing: () => (parent ? easingAt(parent, 0) : NAMED_EASE), composition: () => (parent ? compositionAt(parent, 0) : 'replace') };
};

/** `el`'s animations, in the order its `animation-name` lists them; none for `none`. */
export function animationsOf(el: Element): CssAnimation[] {
  const names = specifiedOf(el, 'animation-name');
  if (names === null) return [];
  const declared = (l: string) => specifiedOf(el, `animation-${l}`);
  return splitList(names).flatMap((item, i): CssAnimation[] => {
    const name = nameOf(item);
    if (!name || (!name.quoted && name.value.toLowerCase() === 'none')) return [];
    const read = <T>(l: string, parse: (raw: string) => T | null): T | undefined => {
      const raw = longhandOf(declared(l), i);
      const v = raw === undefined ? null : parse(raw.trim());
      return v === null ? undefined : v;
    };
    const word = <T extends string>(set: ReadonlySet<string>) => (v: string): T | null => (set.has(v.toLowerCase()) ? v.toLowerCase() as T : null);
    return [{
      name: name.value,
      duration: read('duration', cssDuration) ?? 0,
      delay: read('delay', cssTime) ?? 0,
      easing: easingAt(el, i),
      iterations: read('iteration-count', iterationCount) ?? 1,
      direction: read('direction', word<CssDirection>(DIRECTIONS)) ?? 'normal',
      fill: read('fill-mode', word<CssFillMode>(FILLS)) ?? 'none',
      composition: compositionAt(el, i),
      paused: read('play-state', word(PLAY_STATES)) === 'paused',
    }];
  });
}

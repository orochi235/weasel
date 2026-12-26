/** An element's CSS animations as the cascade leaves their longhands, one record per animation. */
import { declaredOf } from '../cascade/cascade';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';
import { nameOf } from '../stylesheets/cssScan';
import {
  COMPOSITIONS, cssEasing, cssTime, DIRECTIONS, FILLS, iterationCount, longhandOf, NAMED_EASE, nonNegativeTime, PLAY_STATES, splitList,
  type CssAnimation, type CssComposition, type CssDirection, type CssFillMode,
} from './cssTiming';

/** `el`'s animations, in the order its `animation-name` lists them; none for `none`. */
export function animationsOf(el: Element): CssAnimation[] {
  const names = declaredOf(el, 'animation-name');
  // `inherit` is not followed, and the initial value every other CSS-wide keyword comes to is none.
  if (names === null || CSS_WIDE_KEYWORDS.has(names.trim().toLowerCase())) return [];
  const declared = (l: string) => declaredOf(el, `animation-${l}`);
  return splitList(names).flatMap((item, i): CssAnimation[] => {
    const name = nameOf(item);
    if (!name || (!name.quoted && name.value.toLowerCase() === 'none')) return [];
    const read = <T>(l: string, parse: (raw: string) => T | null): T | undefined => {
      const raw = longhandOf(declared(l), i);
      const v = raw === undefined ? null : parse(raw.trim());
      return v === null ? undefined : v;
    };
    const easingRaw = longhandOf(declared('timing-function'), i);
    const easing = easingRaw === undefined ? null : cssEasing(easingRaw);
    const word = <T extends string>(set: ReadonlySet<string>) => (v: string): T | null => (set.has(v.toLowerCase()) ? v.toLowerCase() as T : null);
    return [{
      name: name.value,
      duration: read('duration', nonNegativeTime) ?? 0,
      delay: read('delay', cssTime) ?? 0,
      easing: easing !== null ? easing : NAMED_EASE,
      iterations: read('iteration-count', iterationCount) ?? 1,
      direction: read('direction', word<CssDirection>(DIRECTIONS)) ?? 'normal',
      fill: read('fill-mode', word<CssFillMode>(FILLS)) ?? 'none',
      composition: read('composition', word<CssComposition>(COMPOSITIONS)) ?? 'replace',
      paused: read('play-state', word(PLAY_STATES)) === 'paused',
    }];
  });
}

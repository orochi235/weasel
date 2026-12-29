import type { GradStop, GradientPaint } from '@weasel-js/paint';
import type { EditPart } from '@weasel-js/ui-input';

/** One field of stop `index`, as an edit's part: gone once the list changes length, as a stop has no id to find it by.
 *  Written null, the stop is removed. */
export function stopPart<K extends 'offset' | 'color'>(
  stops: readonly GradStop[], index: number, key: K,
): EditPart<GradientPaint, GradStop[K] | null> {
  const count = stops.length;
  return {
    read: (paint) => (paint.stops.length === count ? paint.stops[index]?.[key] : undefined),
    write: (paint, part) => ({
      ...paint,
      stops: part === null
        ? paint.stops.filter((_, i) => i !== index)
        : paint.stops.map((stop, i) => (i === index ? { ...stop, [key]: part } : stop)),
    }),
  };
}

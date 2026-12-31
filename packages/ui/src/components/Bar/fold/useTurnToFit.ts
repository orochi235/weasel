import { useCallback, useLayoutEffect, useState } from 'react';
import { cssPx, watchResize } from '@weasel-js/react';
import { capPx, layoutWidth } from '../../Along/layoutWidth';

/**
 * Whether a field down a side bar is too wide for it, and so turns to read
 * along the bar: its upright width past the room inside the bar's `max-inline-size`, less the padding and border a
 * `border-box` bar draws inside it. A wrapping bar's cap is one column's, its `--bar-side-max`, since the bar itself
 * may take several. `barClass` finds the bar; outside one, or with no cap, nothing turns. The
 * field's turned styles must all key on its `data-turned` attribute.
 */
export function useTurnToFit(on: boolean, barClass: string): { ref: (el: HTMLElement | null) => void; turned: boolean } {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [wide, setWide] = useState(false);
  const ref = useCallback((node: HTMLElement | null) => setEl(node), []);

  useLayoutEffect(() => {
    if (!on || !el) return undefined;
    const bar = el.closest<HTMLElement>(`.${barClass}`);
    if (!bar) return undefined;
    const measure = () => {
      const { scrollLeft, scrollTop } = bar;
      const cap = roomInside(bar);
      // Every turned rule keys on the attribute, so dropping it for one synchronous read gives the upright width,
      // which is what decides; a turned field can be shorter than the cap and still too wide upright.
      const had = el.hasAttribute('data-turned');
      if (had) el.removeAttribute('data-turned');
      const width = layoutWidth(el);
      if (had) el.setAttribute('data-turned', '');
      // Lay the bar out settled again before the next field's observer reads it: an observer records the last laid-out
      // size, and one taken while measuring makes the settled bar look resized, a ResizeObserver loop.
      void el.offsetWidth;
      // A bar laid out shorter or wider to measure scrolls back to the end it then had.
      if (bar.scrollLeft !== scrollLeft) bar.scrollLeft = scrollLeft;
      if (bar.scrollTop !== scrollTop) bar.scrollTop = scrollTop;
      setWide(width > cap + 0.5);
    };
    measure();
    return watchResize([el, bar, bar.parentElement], measure);
  }, [on, el, barClass]);

  return { ref, turned: on && wide };
}

/** The px a field may be across inside `bar`: its cap, or one column's where it wraps, less what its frame takes there. */
function roomInside(bar: HTMLElement): number {
  const style = getComputedStyle(bar);
  const cap = style.flexWrap === 'wrap' ? columnCap(bar) : capPx(bar);
  if (style.boxSizing !== 'border-box') return cap;
  return cap - cssPx(style.paddingLeft) - cssPx(style.paddingRight) - cssPx(style.borderLeftWidth) - cssPx(style.borderRightWidth);
}

/** A wrapping side bar's one column, `--bar-side-max`, read as a cap for one synchronous read and its inline style put
 *  back. */
function columnCap(bar: HTMLElement): number {
  const had = bar.getAttribute('style');
  bar.style.setProperty('max-inline-size', 'var(--bar-side-max)', 'important');
  const cap = capPx(bar);
  if (had === null) bar.removeAttribute('style');
  else bar.setAttribute('style', had);
  return cap;
}

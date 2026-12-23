import { useCallback, useLayoutEffect, useState } from 'react';
import { watchResize } from '@weasel-js/react';
import { layoutWidth } from '../Along/layoutWidth';

/**
 * Whether a field down a side bar is too wide for it, and so turns to read
 * along the bar: its upright width past the bar's `max-inline-size`.
 * `barClass` finds the bar; outside one, or with no cap, nothing turns. The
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
      const cap = parseFloat(getComputedStyle(bar).maxInlineSize);
      // Every turned rule keys on the attribute, so dropping it for one synchronous read gives the upright width,
      // which is what decides; a turned field can be shorter than the cap and still too wide upright.
      const had = el.hasAttribute('data-turned');
      if (had) el.removeAttribute('data-turned');
      const width = layoutWidth(el);
      if (had) {
        el.setAttribute('data-turned', '');
        // Lay the bar out turned again before the next field's observer reads it: an observer records the last laid-out
        // size, and one taken from the upright reading makes the settled bar look resized, a ResizeObserver loop.
        void el.offsetWidth;
      }
      setWide(Number.isFinite(cap) && width > cap + 0.5);
    };
    measure();
    return watchResize([el, bar], measure);
  }, [on, el, barClass]);

  return { ref, turned: on && wide };
}

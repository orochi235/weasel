import { useLayoutEffect, useState } from 'react';
import { borderBoxOf, watchResize } from '@weasel-js/react';

/**
 * Live CSS-pixel size of the SVG `el` belongs to; an outermost `<svg>` is its own. Pass the element itself, held in
 * state through a callback ref, so a remounted SVG is watched in place of the one it replaced.
 * `when` both gates the measurement and re-measures whenever its identity changes.
 */
export function useSvgBox(el: SVGElement | null, when: unknown = true): { width: number; height: number } {
  const [box, setBox] = useState({ width: 100, height: 100 });

  useLayoutEffect(() => {
    const at = when ? el : null;
    const svg = at?.ownerSVGElement ?? at;
    if (!svg) return;
    const set = (w: number, h: number) => {
      if (w > 0 && h > 0) setBox((was) => (was.width === w && was.height === h ? was : { width: w, height: h }));
    };
    const r = svg.getBoundingClientRect();
    set(r.width, r.height);
    // The observer's size is the layout's own, where a bounding rect is scaled by any transform.
    return watchResize(svg, ([entry]) => {
      if (!entry?.borderBoxSize?.[0]) return;
      const size = borderBoxOf(entry);
      set(size.width, size.height);
    });
  }, [el, when]);

  return box;
}

import { matchQuery } from '@weasel-js/registry';
import { arrowDir } from '@weasel-js/ui-input';
import type { IconEntry } from '@weasel-js/icons';

export interface IconGroup {
  group: string;
  entries: readonly IconEntry[];
}

/** The entries a query finds, by qualified name, group or tag, gathered under their group in first-seen order. */
export function groupIcons(entries: readonly IconEntry[], query: string): IconGroup[] {
  const groups = new Map<string, IconEntry[]>();
  for (const e of entries) {
    if (!matchQuery(query, { text: [e.ref, e.glyph.group], tags: e.glyph.tags })) continue;
    const held = groups.get(e.glyph.group);
    if (held) held.push(e);
    else groups.set(e.glyph.group, [e]);
  }
  return [...groups].map(([group, list]) => ({ group, entries: list }));
}

interface Box { top: number; left: number; width: number }

const center = (r: Box) => r.left + r.width / 2;

/** The index reached by one arrow step from `from`: along the order for left and right (swapped under `'rtl'`), to
 *  the nearest center in the next row up or down otherwise. `null` where there is nowhere to go. */
export function stepIndex(boxes: readonly Box[], from: number, key: string, dir: 'ltr' | 'rtl' = 'ltr'): number | null {
  const along = arrowDir(key, { orientation: 'horizontal', dir });
  if (along !== 0) return from + along >= 0 && from + along < boxes.length ? from + along : null;
  const down = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
  if (down === 0) return null;
  const here = boxes[from]!;
  let row: number | null = null;
  let best: number | null = null;
  boxes.forEach((b, i) => {
    if (down * (b.top - here.top) <= 0.5) return;
    if (row === null || down * (b.top - row) < -0.5) { row = b.top; best = null; }
    if (Math.abs(b.top - row) > 0.5) return;
    if (best === null || Math.abs(center(b) - center(here)) < Math.abs(center(boxes[best]!) - center(here))) best = i;
  });
  return best;
}

/** The index reached by PageUp or PageDown from `from`: as many rows as `height` holds, and at least one, keeping
 *  to the nearest center. `null` where there is no row to move to, or for any other key. */
export function pageIndex(boxes: readonly Box[], from: number, key: string, height: number): number | null {
  const arrow = key === 'PageDown' ? 'ArrowDown' : key === 'PageUp' ? 'ArrowUp' : null;
  if (arrow === null) return null;
  let at = from;
  for (let next = stepIndex(boxes, at, arrow); next !== null; next = stepIndex(boxes, at, arrow)) {
    if (at !== from && Math.abs(boxes[next]!.top - boxes[from]!.top) > height) break;
    at = next;
  }
  return at === from ? null : at;
}

/** The element id of the option for icon `ref` under `base`, distinct for every distinct `ref`: each character but an
 *  ASCII letter or digit is written as `_`, its code in hex, and `_`. */
export function optionIdFor(base: string, ref: string): string {
  return `${base}-${ref.replace(/[^a-zA-Z0-9]/g, (c) => `_${c.charCodeAt(0).toString(16)}_`)}`;
}

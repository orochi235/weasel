import { useMemo } from 'react';
import { nodeGates, pageNodeOf, type PlacedPage, type Scene } from '@weasel-js/core';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

/** The pages to draw paper under and to caption: those whose node is shown. A page node draws nothing, so its paper
 *  and caption have to be left out with it when it is hidden. The array is the same one until a page changes or is
 *  hidden or shown, because the paper's layer caches what it draws on it. */
export function useShownPages(scene: Scene<StoatData, StoatLayer>, pages: readonly PlacedPage[]): readonly PlacedPage[] {
  const gates = nodeGates(scene);
  const hidden = JSON.stringify(pages.map((page) => page.id).filter((id) => {
    const node = pageNodeOf(scene, id);
    return node !== null && gates.hidden(node);
  }));
  return useMemo(() => {
    const ids = new Set(JSON.parse(hidden) as string[]);
    return ids.size === 0 ? pages : pages.filter((page) => !ids.has(page.id));
  }, [pages, hidden]);
}

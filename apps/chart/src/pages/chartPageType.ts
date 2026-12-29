import { placedPagesOf } from '@weasel-js/core';
import { graphPageTypeOf } from '@weasel-js/diagram-formats';
import type { ChartScene } from '../chartDocument';

export function chartPageTypeOf(scene: ChartScene, id: string | null) {
  return graphPageTypeOf(scene, id === null ? undefined : placedPagesOf(scene).find((page) => page.id === id));
}

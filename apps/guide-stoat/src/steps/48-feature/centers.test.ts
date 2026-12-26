import { expect, it } from 'vitest';
import type { SnapCollect } from '@weasel-js/core';
import { BOX_CENTERS } from './centers';

/** Three boxes in a row and a link; Work's center is at (150, 50). */
const NODES = [
  { id: 'start', data: { role: 'box' }, box: { x: 0, y: 0, width: 100, height: 100 } },
  { id: 'work', data: { role: 'box' }, box: { x: 100, y: 0, width: 100, height: 100 } },
  { id: 'done', data: { role: 'box' }, box: { x: 200, y: 0, width: 100, height: 100 } },
  { id: 'link', data: { role: 'link' }, box: { x: 0, y: 0, width: 300, height: 10 } },
];

/** What the source offers a move of `ids` whose center probe stands right on Work's center. */
function offered(ids: readonly string[]) {
  const q = {
    scene: {
      get: (id: string) => NODES.find((n) => n.id === id),
      renderOrderNodes: () => NODES,
    },
    drawnBox: (id: string) => NODES.find((n) => n.id === id)?.box,
    probes: [{ id: 'box.center', role: 'box', at: { x: 150, y: 50 } }],
    ids,
    exclude: ids,
    inReach: () => true,
  } as unknown as SnapCollect<{ x: number; y: number }>;
  return [...BOX_CENTERS.collect(q)].map((c) => c.locus);
}

it('offers another box\'s center to one dragged box', () => {
  expect(offered(['start'])).toContainEqual({ at: { x: 150, y: 50 }, dirs: [] });
});

it('offers nothing to the middle of several dragged boxes', () => {
  expect(offered(['start', 'done'])).toEqual([]);
});

it('offers nothing to one dragged node that is not a box', () => {
  expect(offered(['link'])).toEqual([]);
});

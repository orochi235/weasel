import { describe, expect, it } from 'vitest';
import { DIAGRAM_THEMES } from '@weasel-js/diagram';
import { effectivePose } from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import type { GraphPage } from './document';
import { PAGE_MARGIN, laidOutPage } from './pageLayout';
import { documentSpecs } from './toScene';
import { MEASURE, drawnScene } from './testing/docScene';

const theme = DIAGRAM_THEMES.paper;

const inside = (page: GraphPage, p: Vec2): boolean =>
  p.x >= PAGE_MARGIN && p.y >= PAGE_MARGIN && p.x <= page.width - PAGE_MARGIN && p.y <= page.height - PAGE_MARGIN;

describe('laidOutPage', () => {
  it('sizes and shifts the page to hold every laid-out route, not only the boxes', () => {
    const page: GraphPage = {
      kind: 'graph', id: 'p', width: 0, height: 0,
      data: {
        nodes: [{ id: 'a', lines: ['A'] }, { id: 'b', lines: ['B'] }, { id: 'c', lines: ['C'] }],
        edges: [
          { id: 'ab', from: 'a', to: 'b' }, { id: 'bc', from: 'b', to: 'c' }, { id: 'ac', from: 'a', to: 'c', router: 'orthogonal' },
          { id: 'ca', from: 'c', to: 'a', router: 'orthogonal', label: 'back', endLabels: { from: '1', to: '0..*' } },
        ],
      },
    };
    const laid = laidOutPage(page, { theme, measure: MEASURE });
    const routes = laid.data.edges.flatMap((e) => e.routed ?? []);
    expect(routes.length).toBeGreaterThan(0);
    for (const p of routes) expect(inside(laid, p), JSON.stringify(p)).toBe(true);
    const scene = drawnScene(documentSpecs({ pages: [laid] }, { measure: MEASURE, theme }));
    for (const id of ['ca/label', 'ca/label:from', 'ca/label:to']) {
      const { x, y, width, height } = effectivePose(scene, scene.get(id as never)!);
      expect(inside(laid, { x, y }) && inside(laid, { x: x + width, y: y + height }), id).toBe(true);
    }
  });
});

import { expect, it } from 'vitest';
import { graphOf } from './graph';
import { COMPASS } from './ports';
import { layeredPorts } from './route';

it('uses each available compass face in the direction the edge runs', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 50 };
  const graph = graphOf([
    { id: 'top', bounds, pinned: false, ports: [{ id: 's', at: COMPASS.s }] },
    { id: 'bottom', bounds, pinned: false, ports: [{ id: 's', at: COMPASS.s }] },
  ], [
    { id: 'down', from: 'top', to: 'bottom' },
    { id: 'up', from: 'bottom', to: 'top' },
  ]);
  expect(layeredPorts(graph, new Map([['top', 0], ['bottom', 1]]))).toEqual(new Map([
    ['down', { from: 's' }],
    ['up', { to: 's' }],
  ]));
});

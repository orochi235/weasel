import { describe, expect, it } from 'vitest';
import { boundsOfPath, pathFromD, type PolygonPath } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { ChromeState } from 'core/selection/chromeState';
import { hitAffordanceRegions } from 'affordances/hitAffordanceRegions';
import { createPathAnchorAffordances } from 'affordances/pathAnchors';
import { createSlopsDebugLayer } from './slopsDebugLayer';

const LINE = pathFromD('M0 0 L100 0');

describe('the slops overlay and path-edit extension parts', () => {
  // The parts at 40 and 50 crowd each other under 20 px, as fillet widgets do; the one at 90 has a chrome id.
  const extension = {
    id: 'probe',
    parts: ({ scale }: { scale?: { x: number; y: number } }) => [
      ...(scale && 10 * scale.x < 20 ? [] : [40, 50]).map((x) => ({ x, y: 20, hitKind: `probe:${x}` })),
      { x: 70, y: 20, hitKind: 'probe:70' },
      { x: 90, y: 20, hitKind: 'probe:90', chromeId: 'probe.hidden' },
    ],
  };
  const [, parts] = createPathAnchorAffordances(() => ({
    editingId: 'p', getPose: () => LINE, getNode: () => ({ pose: LINE, data: {} }), extensions: [extension],
  }), { hitRadius: 4 });
  const state = { selection: ['p'], boundsOf: () => null } as unknown as ChromeState;
  const isVisible = (id: string) => id !== 'probe.hidden';
  const layer = createSlopsDebugLayer({ getAffordances: () => [parts!] });

  it.each([1, 4])('draws exactly the parts a press can hit, at scale %d', (k) => {
    const view = { x: 0, y: 0, scale: { x: k, y: k } };
    const halos = layer.draw({ getChromeState: () => state, getIsVisible: () => isVisible }, view, { width: 1, height: 1, dpr: 1 });
    const drawn = (halos as Extract<DrawCommand, { kind: 'path' }>[]).map((c) => {
      const b = boundsOfPath(c.path as PolygonPath);
      return (b.x + b.width / 2) / k;
    });
    const hit = [40, 50, 70, 90].filter((x) => hitAffordanceRegions([parts!], x, 20, state, view, isVisible) !== null);
    expect(drawn).toEqual(hit);
    expect(hit).toEqual(k === 1 ? [70] : [40, 50, 70]);
  });
});

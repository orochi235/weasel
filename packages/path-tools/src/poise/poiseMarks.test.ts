import { describe, expect, it } from 'vitest';
import { pathFromD, pathToAnchors, type AnchorSet, type PolygonPath, type View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { createPathEditingOverlayLayer } from '@weasel-js/core';
import { createPoiseExtension } from './poiseMarks';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
// One curved segment, with both handles off their anchors, and one straight.
const PATH = pathFromD('M0 0 C20 20 60 40 100 0 L200 0') as PolygonPath;
const extension = createPoiseExtension();

function draw(shown: readonly string[]) {
  const layer = createPathEditingOverlayLayer({
    getEditingId: () => 'p',
    getPose: () => PATH,
    getNode: () => ({ pose: PATH, data: {} }),
    getExtensions: () => [extension],
  });
  const envelope = { getIsVisible: () => (id: string) => id === 'path-edit.anchors' || shown.includes(id) };
  return layer.draw(envelope as never, VIEW, { width: 400, height: 400, dpr: 1 }) as DrawCommand[];
}

describe('path-edit overlay poise lines', () => {
  it('draws the curved segment\'s poise line and grip only while chrome-caps shows them', () => {
    const plain = draw([]).length;
    const shown = draw(['path-edit.poise']);
    expect(shown.length).toBe(plain + 2);
    const line = shown[0];
    if (line.kind !== 'path' || line.path.kind !== 'polygon') throw new Error('expected a line path');
    expect([...line.path.coords.slice(0, 4)]).toEqual([20, 20, 60, 40]);
  });

  it('neither draws nor presses a grip wholly under the handles beside it, until the view zooms in', () => {
    // The handle tips are 12 apart, so at 1x their 8px reaches cover all of the grip between them.
    const path = pathFromD('M0 0 C40 50 52 50 100 0') as PolygonPath;
    const anchors = pathToAnchors(path) as AnchorSet;
    const shown = (scale: number, anchorHitPx: number | undefined) => {
      const view = { x: 0, y: 0, scale: { x: scale, y: scale } };
      const target = {
        id: 'p', node: { pose: path, data: {} }, path, anchors, scale: view.scale,
        ...(anchorHitPx === undefined ? {} : { anchorHitPx }),
      };
      const marks = extension.marks!({
        ...target, drawnPath: path, view, toScreen: (p) => p, selected: null, isVisible: () => true, color: (role) => role.fallback,
      });
      return { marks: marks.length, parts: extension.parts!(target).map((p) => p.hitKind) };
    };
    // The line between the tips is drawn either way.
    expect(shown(1, 8)).toEqual({ marks: 1, parts: [] });
    expect(shown(3, 8)).toEqual({ marks: 2, parts: ['poise:0'] });
    expect(shown(3, 20)).toEqual({ marks: 1, parts: [] });
    expect(shown(1, undefined)).toEqual({ marks: 2, parts: ['poise:0'] });
  });

  it('lays a grip midway along the line, pressed as poise:N under its own chrome id', () => {
    const anchors = pathToAnchors(PATH) as AnchorSet;
    const parts = extension.parts!({ id: 'p', node: { pose: PATH, data: {} }, path: PATH, anchors });
    expect(parts).toEqual([{ x: 40, y: 30, hitKind: 'poise:0', chromeId: 'path-edit.poise' }]);
  });

  it('presses a grip given the default radius as it presses one left at the default, and a large one to its rim', () => {
    const anchors = pathToAnchors(PATH) as AnchorSet;
    const target = { id: 'p', node: { pose: PATH, data: {} }, path: PATH, anchors, scale: VIEW.scale, anchorHitPx: 8 };
    const reach = (style?: { gripRadiusPx: number }) => createPoiseExtension(style).parts!(target)[0]!.hitRadiusPx;
    expect(reach()).toBe(8);
    expect(reach({ gripRadiusPx: 4 })).toBe(8);
    expect(reach({ gripRadiusPx: 20 })).toBe(20);
  });
});

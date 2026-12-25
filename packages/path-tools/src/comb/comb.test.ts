import { describe, expect, it } from 'vitest';
import { pathFromD, type View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { createPathEditingOverlayLayer, pathEditPathOf } from '@weasel-js/core';
import { createCombExtension, type PathEditCombOptions } from './comb';
import { spiroNodeData } from '../spiro/spiroShape';
import { spiroExtension } from '../spiro/spiroRepresentation';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
// One curved segment, with both handles off their anchors, and one straight.
const PATH = pathFromD('M0 0 C20 20 60 40 100 0 L200 0');

function draw(shown: readonly string[], comb?: PathEditCombOptions) {
  const extensions = [createCombExtension(() => comb)];
  const layer = createPathEditingOverlayLayer({
    getEditingId: () => 'p',
    getPose: () => PATH,
    getNode: () => ({ pose: PATH, data: {} }),
    getExtensions: () => extensions,
  });
  const envelope = { getIsVisible: () => (id: string) => id === 'path-edit.anchors' || shown.includes(id) };
  return layer.draw(envelope as never, VIEW, { width: 400, height: 400, dpr: 1 }) as DrawCommand[];
}

describe('path-edit overlay curvature comb', () => {
  it('combs a spiro\'s drawn curve, not the straight-sided control polygon path edit shows', () => {
    const data = spiroNodeData([{
      points: [{ x: 0, y: 0, kind: 'smooth' }, { x: 60, y: 40, kind: 'smooth' }, { x: 120, y: 0, kind: 'smooth' }],
      closed: false,
    }]);
    const node = { pose: data.path, data: { representation: data.representation } };
    const controls = pathEditPathOf(node, [spiroExtension])!;
    expect(controls.coords).toHaveLength(6);
    const extensions = [createCombExtension(() => ({ scale: 100, samplesPerSegment: 5 }))];
    const envelope = { getIsVisible: () => (id: string) => id === 'path-edit.anchors' || id === 'path-edit.comb' };
    const drawWith = (getDrawnPose?: () => typeof data.path) => createPathEditingOverlayLayer({
      getEditingId: () => 'p',
      getPose: () => controls,
      ...(getDrawnPose ? { getDrawnPose } : {}),
      getNode: () => node,
      getExtensions: () => extensions,
    }).draw(envelope as never, VIEW, { width: 400, height: 400, dpr: 1 }) as DrawCommand[];
    const without = createPathEditingOverlayLayer({
      getEditingId: () => 'p', getPose: () => controls, getNode: () => node, getExtensions: () => [],
    }).draw(envelope as never, VIEW, { width: 400, height: 400, dpr: 1 }).length;
    // Through the control polygon, the comb finds no curve.
    expect(drawWith().length).toBe(without);
    expect(drawWith(() => data.path).length).toBeGreaterThan(without);
  });

  it('draws the comb only while chrome-caps shows it', () => {
    const plain = draw([], { scale: 100, samplesPerSegment: 5 }).length;
    // Teeth plus the line through their tips, for the one curved segment.
    expect(draw(['path-edit.comb'], { scale: 100, samplesPerSegment: 5 }).length).toBe(plain + 6);
  });

  it('stands the comb teeth as long as the configured scale makes them', () => {
    const shown = draw(['path-edit.comb'], { scale: 100, samplesPerSegment: 5 });
    const tooth = shown[2];
    if (tooth.kind !== 'path' || tooth.path.kind !== 'polygon') throw new Error('expected a tooth path');
    const [x0, y0, x1, y1] = tooth.path.coords;
    expect(Math.hypot(x1 - x0, y1 - y0)).toBeGreaterThan(0);
    const longer = draw(['path-edit.comb'], { scale: 200, samplesPerSegment: 5 })[2];
    if (longer.kind !== 'path' || longer.path.kind !== 'polygon') throw new Error('expected a tooth path');
    const [a0, b0, a1, b1] = longer.path.coords;
    expect(Math.hypot(a1 - a0, b1 - b0)).toBeCloseTo(2 * Math.hypot(x1 - x0, y1 - y0), 3);
  });

  it('takes the default for a setting given as undefined or a count that is not finite, and bounds a huge count', () => {
    const plain = draw([]).length;
    const shown = draw(['path-edit.comb'], { scale: undefined, samplesPerSegment: 5 });
    for (const cmd of shown) {
      if (cmd.kind === 'path' && cmd.path.kind === 'polygon') expect(Array.from(cmd.path.coords).every(Number.isFinite)).toBe(true);
    }
    expect(draw(['path-edit.comb'], { samplesPerSegment: Infinity }).length).toBe(plain + 25);
    expect(draw(['path-edit.comb'], { samplesPerSegment: 1e9 }).length).toBe(plain + 257);
  });
});

import { describe, expect, it } from 'vitest';
import { labWorldToScreen } from '../../canvas/canvasCoords';
import { resolveFrame, type WorldSpec } from '../../canvas/worldSpec';
import type { TrialInfo } from '../../state/types';
import { contentView, declaredTargets } from './canvasTarget';

const BOUNDS = { x: -40, y: 10, width: 200, height: 100 };
const VIEW = { zoom: 2, pan: { x: 7, y: -3 } };

describe('contentView', () => {
  it.each<[string, WorldSpec | undefined]>([
    ['the default world', undefined],
    ['a world centered in its viewport', { origin: { x: 0.5, y: 0.5 } }],
    ['a world whose y runs up', { origin: { x: 0, y: 1 }, yAxis: 'up' }],
  ])("puts the content box's corners on the bounds' in %s", (_, spec) => {
    const frame = resolveFrame(spec, { width: 640, height: 480 });
    const view = contentView(VIEW, BOUNDS, frame);
    const corner = (x: number, y: number) => labWorldToScreen({ x, y }, VIEW, frame);
    const up = frame.yDir === -1;
    const topLeft = corner(BOUNDS.x, up ? BOUNDS.y + BOUNDS.height : BOUNDS.y);
    const bottomRight = corner(BOUNDS.x + BOUNDS.width, up ? BOUNDS.y : BOUNDS.y + BOUNDS.height);
    expect(view.pan.x).toBeCloseTo(topLeft.x);
    expect(view.pan.y).toBeCloseTo(topLeft.y);
    expect(view.pan.x + view.zoom * BOUNDS.width).toBeCloseTo(bottomRight.x);
    expect(view.pan.y + view.zoom * BOUNDS.height).toBeCloseTo(bottomRight.y);
  });
});

describe('declaredTargets', () => {
  const trial: TrialInfo = { id: 't', mount: {}, view: VIEW };

  it('fills a canvas target in with the element, the camera and the content box', () => {
    const ref = { current: null };
    const [target] = declaredTargets(
      { targets: () => [{ id: 'pic', canvas: BOUNDS, positionDependsOn: ['a'] }] },
      {},
      {},
      trial,
      { ref, layers: () => [] },
    );
    expect(target).toMatchObject({
      id: 'pic',
      content: { width: 200, height: 100 },
      view: { zoom: 2, pan: { x: 7 - 80, y: -3 + 20 } },
      positionDependsOn: ['a'],
    });
    expect(target?.ref).toBe(ref);
  });

  it('throws for an instrument with no canvas, naming the target', () => {
    const capability = { targets: () => [{ id: 'pic', canvas: BOUNDS }] };
    expect(() => declaredTargets(capability, {}, {}, trial, null)).toThrow(/'pic'.*canvas/);
  });

  it('hands any other target on as it is', () => {
    const pane = { id: 'pane', ref: { current: null }, content: { width: 1, height: 1 } };
    expect(declaredTargets({ targets: () => [pane] }, {}, {}, trial, null)[0]).toBe(pane);
  });
});

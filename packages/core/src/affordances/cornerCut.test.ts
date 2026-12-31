/** A `cornerOf` point gives up the part of its square that lies over a small body, however the body lands on screen. */
import { describe, expect, it } from 'vitest';
import { pathContainsPoint, type Affine, type Path } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Bounds, ChromeState } from 'core/selection/chromeState';
import { createSlopsDebugLayer } from 'canvas/layers/slopsDebugLayer';
import { targetTransformOf, worldToLocal } from 'core/geometry/targetFrame';
import type { View } from 'core/viewport/view';
import { composeAffordanceLayer } from './composeAffordanceLayer';
import { hitAffordanceRegions } from './hitAffordanceRegions';
import type { Affordance } from './types';

const DIMS = { width: 1, height: 1, dpr: 1 };
const R = 8;
const viewAt = (x: number, y: number): View => ({ x: 0, y: 0, scale: { x, y } });

/** One corner of `b`, painted as large as it is hit. */
function corner(b: Bounds, ox: -1 | 1, oy: -1 | 1, turned: boolean): Affordance {
  return {
    id: 'a',
    regions: () => [{
      id: 'c', targetId: 't',
      shape: {
        kind: 'point', x: ox < 0 ? b.x : b.x + b.width, y: oy < 0 ? b.y : b.y + b.height, hitRadiusPx: R, turned,
        cornerOf: { width: b.width, height: b.height, outward: { x: ox, y: oy } },
      },
      paint: { kind: 'square', sizePx: 2 * R, fill: { paint: { color: '#000' } } },
      bind: () => ({}),
    }],
  };
}

const stateOf = (b: Bounds) => ({ selection: ['t'], boundsOf: () => b }) as unknown as ChromeState;

const linear = (a: number, b: number, c: number, d: number) => [a, b, c, d] as const;
const FRAMES: [string, Partial<Bounds>][] = [
  ['plain', {}],
  ['rotated', { rotation: 0.7 }],
  ['mirrored', { transform: linear(-1, 0, 0, 1) }],
  ['sheared', { transform: linear(1, 0, -2, 1) }],
  ['sheared, mirrored, and rotated', { rotation: 2.1, transform: linear(-1, 0.3, 0.8, 1) }],
];
const VIEWS: [string, View][] = [
  ['1:1', viewAt(1, 1)], ['mirrored in x', viewAt(-1, 1)], ['mirrored in both, 2:1', viewAt(-2, -1)],
];
const CASES = FRAMES.flatMap(([f, frame]) => VIEWS.flatMap(([v, view]) => [true, false].map((turned) =>
  ({ name: `${f} frame, ${v} view, ${turned ? 'turned' : 'unturned'}`, frame, view, turned }))));

describe('the cut of a small body\'s corner', () => {
  it.each(CASES)('keeps the outward side and nothing over the body: $name', ({ frame, view, turned }) => {
    // Small across, and tall enough that only the sides cut.
    const b: Bounds = { x: 20, y: 30, width: 5, height: 400, ...frame };
    const xf = targetTransformOf(b);
    const state = stateOf(b);
    for (const ox of [-1, 1] as const) {
      const aff = corner(b, ox, -1, turned);
      const at = { x: ox < 0 ? b.x : b.x + b.width, y: b.y };
      const m: Affine = xf.toWorld;
      const w = { x: m[0] * at.x + m[2] * at.y + m[4], y: m[1] * at.x + m[3] * at.y + m[5] };
      const painted = composeAffordanceLayer('x', 'X', [aff]).draw(state, view, DIMS);
      const halo = createSlopsDebugLayer({ getAffordances: () => [aff] }).draw({ getChromeState: () => state }, view, DIMS);
      const covers = (cmds: readonly DrawCommand[], sx: number, sy: number) =>
        cmds.some((c) => c.kind === 'path' && pathContainsPoint(c.path as Path, sx, sy));
      let outside = 0;
      for (let dx = -11.3; dx < 12; dx += 1.7) {
        for (let dy = -11.3; dy < 12; dy += 1.7) {
          const p = { x: w.x + dx / view.scale.x, y: w.y + dy / view.scale.y };
          const hit = hitAffordanceRegions([aff], p.x, p.y, state, view) !== null;
          const out = (worldToLocal(xf, p.x, p.y)!.x - at.x) * ox;
          if (out < 0) expect(hit, `inside the edge at (${dx}, ${dy})`).toBe(false);
          else if (Math.hypot(dx, dy) < R) { expect(hit, `outside the edge at (${dx}, ${dy})`).toBe(true); outside++; }
          const s = { x: p.x * view.scale.x, y: p.y * view.scale.y };
          expect(covers(painted, s.x, s.y)).toBe(hit);
          expect(covers(halo, s.x, s.y)).toBe(hit);
        }
      }
      expect(outside).toBeGreaterThan(20);
    }
  });

  it('takes a press on the corner itself, both axes cut, at any turn', () => {
    for (let rotation = 0; rotation < 6.3; rotation += 0.1) {
      const b: Bounds = { x: 0, y: 0, width: 5, height: 5, rotation };
      const m = targetTransformOf(b).toWorld;
      expect(hitAffordanceRegions([corner(b, -1, -1, true)], m[4], m[5], stateOf(b), viewAt(1, 1))).not.toBeNull();
    }
  });
});

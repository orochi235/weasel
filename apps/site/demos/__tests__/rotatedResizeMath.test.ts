import { describe, expect, it } from 'vitest';
import { cornerResizeHandles } from '@weasel-js/core';
import {
  fixedCornerWorld, HANDLE, hitCornerAnchor, INITIAL_GREEN, medianPose, PANEL_IDS, PROJECTIONS, runResize,
} from '../rotatedResize/math';

const anchor = { x: 'min', y: 'min' } as const;
const resized = (panel: (typeof PANEL_IDS)[number]) =>
  runResize(PROJECTIONS[panel], INITIAL_GREEN, anchor, 40, 25);

describe('rotated resize math', () => {
  it('pins the fixed corner under the full math', () => {
    const before = fixedCornerWorld(INITIAL_GREEN, anchor);
    const after = fixedCornerWorld(resized('green'), anchor);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
  });

  it('lets it drift when the correction is dropped', () => {
    const before = fixedCornerWorld(INITIAL_GREEN, anchor);
    const after = fixedCornerWorld(resized('purple'), anchor);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(1);
  });

  it('takes the median of each pose component on its own', () => {
    const pose = (n: number) => ({ ...INITIAL_GREEN, x: n, y: -n, width: n * 2, height: 1, rotation: 0 });
    expect(medianPose(pose(3), pose(1), pose(2))).toMatchObject({ x: 2, y: -2, width: 4, height: 1 });
  });

  it('recovers size and rotation as the median of the three broken poses, and not position', () => {
    const green = resized('green');
    const median = medianPose(resized('orange'), resized('purple'), resized('teal'));
    for (const key of ['width', 'height', 'rotation'] as const) {
      expect(median[key]).toBeCloseTo(green[key], 6);
    }
    // Orange and purple both skip the correction, so they outvote teal on x and y.
    expect(Math.hypot(median.x - green.x, median.y - green.y)).toBeGreaterThan(1);
  });

  it('grabs the pressed corner when two hit areas overlap', () => {
    // Narrower than a handle: each center lies in the other's hit area.
    const pose = { x: 0, y: 0, width: HANDLE * 0.75, height: 100 };
    for (const h of cornerResizeHandles(pose)) {
      expect(hitCornerAnchor(pose, { x: h.cx, y: h.cy })).toEqual(h.anchor);
    }
  });

  it.each([
    ['width', 40, 0],
    ['height', 0, 30],
  ] as const)('reopens a rect collapsed to zero %s on the next drag, its fixed corner pinned', (axis, lx, ly) => {
    const corner = { x: 'min', y: 'min' } as const;
    const flat = { ...INITIAL_GREEN, [axis]: 0 };
    // The drag in the rect's own frame, turned into world space by its rotation.
    const c = Math.cos(flat.rotation), s = Math.sin(flat.rotation);
    const reopened = runResize(PROJECTIONS.green, flat, corner, c * lx - s * ly, s * lx + c * ly);
    expect(reopened[axis]).toBeCloseTo(axis === 'width' ? lx : ly, 6);
    const before = fixedCornerWorld(flat, corner), after = fixedCornerWorld(reopened, corner);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
  });
});

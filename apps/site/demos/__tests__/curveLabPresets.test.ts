import { describe, expect, it } from 'vitest';
import { CURVE_REPS, nurbs } from '@weasel-js/geom/curves';
import { CURVE_PRESETS } from '../curveLab/presets';
import { renderHook } from '@testing-library/react';
import { useScene } from '@weasel-js/core';
import { anchorsOf, applyPreset, closesOnSeam, curveSceneOptions, setAnchors, withAnchorAt } from '../curveLab/curveScene';

describe('curve lab presets', () => {
  it('promises an exact circle only where the NURBS panel draws one', () => {
    const preset = CURVE_PRESETS.find((p) => p.id === 'near-circle')!;
    const radii = Array.from({ length: 33 }, (_, i) => {
      const p = nurbs.evaluate(preset.anchors, i / 32);
      return Math.hypot(p.x - 200, p.y - 200);
    });
    const round = Math.max(...radii) - Math.min(...radii) < 1e-6;
    expect(/exact circle/i.test(preset.description)).toBe(round);
  });

  it('bends the S-curve both ways in every representation', () => {
    const { anchors } = CURVE_PRESETS.find((p) => p.id === 'smooth-s')!;
    for (const rep of Object.values(CURVE_REPS)) {
      const signs = new Set(Array.from({ length: 129 }, (_, i) => Math.sign(rep.curvatureAt(anchors, i / 128))));
      expect([signs.has(1), signs.has(-1)], rep.kind).toEqual([true, true]);
    }
  });

  it('keeps the closed loop closed when its seam is dragged', () => {
    const { anchors } = CURVE_PRESETS.find((p) => p.id === 'closed-loop')!;
    const moved = withAnchorAt(anchors, 0, { x: 210, y: 70 }, true);
    expect(moved[0]).toEqual({ x: 210, y: 70 });
    expect(moved[moved.length - 1]).toEqual({ x: 210, y: 70 });
    expect(moved.slice(1, -1)).toEqual(anchors.slice(1, -1));
  });

  it('declares the closed loop, and only it, closed', () => {
    expect(CURVE_PRESETS.filter((p) => p.closed).map((p) => p.id)).toEqual(['closed-loop']);
  });

  it('keeps an open curve\'s ends apart after its last anchor is dropped on its first and moved off', () => {
    const { anchors } = CURVE_PRESETS.find((p) => p.id === 'near-circle')!;
    const last = anchors.length - 1;
    const joined = withAnchorAt(anchors, last, anchors[0]!, false);
    expect(joined[last]).toEqual(anchors[0]);
    const parted = withAnchorAt(joined, last, { x: 80, y: 180 }, false);
    expect(parted[0]).toEqual(anchors[0]);
    expect(parted[last]).toEqual({ x: 80, y: 180 });
    const firstMoved = withAnchorAt(joined, 0, { x: 210, y: 50 }, false);
    expect(firstMoved[last]).toEqual(anchors[0]);
  });

  it('reads a seam from the preset, so an open curve with its ends together still has both handles', () => {
    const { result } = renderHook(() => useScene(curveSceneOptions()));
    const scene = result.current;
    applyPreset(scene, CURVE_PRESETS.find((p) => p.id === 'near-circle')!);
    const anchors = anchorsOf(scene);
    setAnchors(scene, withAnchorAt(anchors, anchors.length - 1, anchors[0]!, closesOnSeam(scene)));
    expect(closesOnSeam(scene)).toBe(false);
    applyPreset(scene, CURVE_PRESETS.find((p) => p.id === 'closed-loop')!);
    expect(closesOnSeam(scene)).toBe(true);
    scene.undo();
    expect(closesOnSeam(scene)).toBe(false);
  });
});

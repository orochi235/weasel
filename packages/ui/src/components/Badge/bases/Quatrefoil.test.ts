import { describe, expect, it } from 'vitest';
import { type BadgeQuatrefoilBaseParams, quatrefoilRadius, quatrefoilVertices } from './Quatrefoil';
import { MAX_SAMPLES } from './polygonSampler';

describe('quatrefoilRadius', () => {
  it('runs from the spike radius to the lobe radius through the valley when the join is sharp', () => {
    const r = quatrefoilRadius({ valleySmooth: 0 });
    expect(r(0)).toBeCloseTo(50, 10);
    expect(r(0.25)).toBeCloseTo(37.5, 10);
    expect(r(0.5)).toBeCloseTo(25, 10);
    expect(r(0.75)).toBeCloseTo(33.5, 10);
    expect(r(1)).toBeCloseTo(42, 10);
  });

  it('lifts the valley by half its smoothing and leaves the tips at their radii', () => {
    const r = quatrefoilRadius();
    expect(r(0)).toBeCloseTo(50, 10);
    expect(r(0.25)).toBeCloseTo(37.5, 10);
    expect(r(0.5)).toBeCloseTo(26.5, 10);
    expect(r(1)).toBeCloseTo(42, 10);
    expect(quatrefoilRadius({ valleySmooth: 20 })(0)).toBeCloseTo(50, 10);
  });

  it('has one slope through the smoothed valley', () => {
    for (const params of [{}, { valleyAt: 0.3, valleySmooth: 6 }, { spikeR: 40, lobeR: 48, valleyR: 10 }] as BadgeQuatrefoilBaseParams[]) {
      const r = quatrefoilRadius(params);
      const at = params.valleyAt ?? 0.5;
      const e = 1e-6;
      expect((r(at + e) - r(at)) / e).toBeCloseTo((r(at) - r(at - e)) / e, 2);
    }
  });

  it('truncates a tip by its erosion', () => {
    expect(quatrefoilRadius({ valleySmooth: 0, spikeTipErosion: 0.2 })(0)).toBeCloseTo(45, 10);
    expect(quatrefoilRadius({ valleySmooth: 0, lobeTipErosion: 0.5 })(1)).toBeCloseTo(33.5, 10);
  });

  it('bulges a segment outward as its curvature rises', () => {
    const r = quatrefoilRadius({ valleySmooth: 0, spikeCurvature: 2 });
    expect(r(0.25)).toBeCloseTo(25 + 25 * Math.sqrt(0.75), 10);
  });

  it('clamps the spike radius to the box and the valley to the lower of the two tips', () => {
    expect(quatrefoilRadius({ valleySmooth: 0, spikeR: 80 })(0)).toBeCloseTo(50, 10);
    expect(quatrefoilRadius({ valleySmooth: 0, spikeR: 20, valleyR: 30 })(0.5)).toBeCloseTo(20, 10);
  });
});

describe('quatrefoilVertices', () => {
  it('places each vertex at the profile radius around the box center', () => {
    const verts = quatrefoilVertices({ valleySmooth: 0, samples: 48 });
    expect(verts).toHaveLength(48);
    expect(verts[0][0]).toBeCloseTo(100, 10);
    expect(verts[0][1]).toBeCloseTo(50, 10);
    expect(verts[6][0]).toBeCloseTo(50 + 42 * Math.SQRT1_2, 10);
    expect(verts[6][1]).toBeCloseTo(50 + 42 * Math.SQRT1_2, 10);
    expect(verts[12][0]).toBeCloseTo(50, 10);
    expect(verts[12][1]).toBeCloseTo(100, 10);
  });

  it('samples every octant alike, so opposite tips match whatever the sample count', () => {
    const verts = quatrefoilVertices({ samples: 25 });
    expect(verts).toHaveLength(32);
    const r = quatrefoilRadius();
    expect(verts[0][0]).toBeCloseTo(50 + r(0), 10);
    expect(verts[16][0]).toBeCloseTo(50 - r(0), 10);
    expect(verts[16][1]).toBeCloseTo(50, 10);
  });

  it('starts its sweep on the rotated axis', () => {
    const verts = quatrefoilVertices({ samples: 48, rotation: 10 });
    const θ = 10 * Math.PI / 180;
    expect(verts[0][0]).toBeCloseTo(50 + 50 * Math.cos(θ), 10);
    expect(verts[0][1]).toBeCloseTo(50 + 50 * Math.sin(θ), 10);
  });

  it('caps a huge sample count', () => {
    expect(quatrefoilVertices({ samples: 1e8 })).toHaveLength(MAX_SAMPLES);
  });
});

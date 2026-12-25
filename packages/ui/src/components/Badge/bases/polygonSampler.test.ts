import { describe, expect, it } from 'vitest';
import { polygonSampler } from './polygonSampler';

describe('polygonSampler', () => {
  it('keeps its perimeter on its own path after the vertex list it was built from is edited', () => {
    const verts: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const sampler = polygonSampler(verts, 100, 100);
    const before = sampler.perimeterAt(150);
    verts[1]![0] = 60;
    verts[1]![1] = 40;
    expect(sampler.perimeterAt(150)).toEqual(before);
    expect(sampler.bodyPath).toContain('L 100 0');
  });
});

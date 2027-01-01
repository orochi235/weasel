import { expect, it } from 'vitest';
import { anchorSymmetry } from './anchorSymmetry';
import { pathToAnchors } from './anchors';
import { pathFromD } from './pathFromD';

it('checks a rounded corner along both edges under a symmetry that swaps the axes', () => {
  const set = pathToAnchors(pathFromD('M0 0 H200 V100 H0 Z'));
  expect(anchorSymmetry(set, [0, 0.5, 2, 0, 0, 0])).not.toBeNull();
  for (const anchor of set.anchors[0]) anchor.corner = { shape: 'round', radius: 10 };
  expect(anchorSymmetry(set, [0, 0.5, 2, 0, 0, 0])).toBeNull();
});

it('pairs mirrored strokes reciprocally when the middle stroke can stay fixed', () => {
  const set = pathToAnchors(pathFromD('M0.6 0 V10 M0.3 0 V10 M-0.6 0 V10'));
  expect(anchorSymmetry(set, [-1, 0, 0, 1, 0, 0], 1)?.partners).toEqual([4, 5, 2, 3, 0, 1]);
});

it('chooses a reciprocal alignment for a half turn of a triply traced square', () => {
  const set = pathToAnchors(pathFromD('M0 0 H10 V10 H0 V0 H10 V10 H0 V0 H10 V10 H0 Z'));
  expect(anchorSymmetry(set, [-1, 0, 0, -1, 10, 10])?.partners)
    .toEqual([6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5]);
});

it('rejects a half turn when the only assignments cycle among three strokes', () => {
  const set = pathToAnchors(pathFromD('M0.65 0 H0.75 M-0.05 0.7 H0.05 M-0.75 -0.7 H-0.65'));
  expect(anchorSymmetry(set, [-1, 0, 0, -1, 0, 0], 1)).toBeNull();
});

it('compares the clamped cuts of oversized corners', () => {
  const set = pathToAnchors(pathFromD('M0 0 H100 V1000 H0 Z'));
  const mirror = [-1, 0, 0, 1, 100, 0] as const;
  for (const a of set.anchors[0]) a.corner = { shape: 'round', radius: a.x === 0 ? 120 : 240 };
  expect(anchorSymmetry(set, mirror)).toBeNull();
  for (const a of set.anchors[0]) a.corner = { shape: 'round', radius: 240 };
  expect(anchorSymmetry(set, mirror)).not.toBeNull();
});

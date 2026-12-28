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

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

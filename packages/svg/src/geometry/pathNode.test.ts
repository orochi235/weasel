import { expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/core';
import type { SvgPathNode } from '../types';

it('a path node takes a rotation or a frame, never both', () => {
  const base = { kind: 'path', path: pathFromD('M0 0L10 0'), fill: { kind: 'none' } } as const;
  const nodes: SvgPathNode[] = [
    base,
    { ...base, rotation: 1 },
    { ...base, frame: [2, 0, 0, 1, 0, 0] },
    // @ts-expect-error — a frame holds any turn.
    { ...base, frame: [2, 0, 0, 1, 0, 0], rotation: 1 },
  ];
  expect(nodes).toHaveLength(4);
});

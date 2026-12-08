import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand } from './DrawCommand';
import { checkCull, IMAGE } from './cullTree.fixture';
import { tally } from './pbt.fixture';

const VIEW = { x: 40, y: 40, width: 20, height: 20 };
const I = mat3.identity();

describe('checkCull', () => {
  it('refuses a cull that drops an image covering the view with every corner outside it', () => {
    const image: DrawCommand = { kind: 'image', image: IMAGE, x: 0, y: 0, width: 100, height: 100 };
    expect(() => checkCull([image], [], I, VIEW, 1, tally())).toThrow(/dropped/);
  });

  it('refuses a cull that drops a fill whose triangles cross the view with every vertex outside it', () => {
    const bar: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 0, y: 45, width: 100, height: 10 }, fill: { paint: { kind: 'solid', color: '#000' } },
    };
    expect(() => checkCull([bar], [], I, VIEW, 1, tally())).toThrow(/dropped/);
  });

  it('refuses a cull that drops an empty group whose composite clears the destination', () => {
    const sibling: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 45, y: 45, width: 5, height: 5 }, fill: { paint: { kind: 'solid', color: '#000' } },
    };
    const clearing: DrawCommand = { kind: 'group', composite: 'destination-in', children: [] };
    expect(() => checkCull([sibling, clearing], [sibling], I, VIEW, 1, tally())).toThrow(/dropped/);
  });

  it('accepts a cull that drops an empty group whose composite leaves the destination alone', () => {
    const over: DrawCommand = { kind: 'group', composite: 'xor', children: [] };
    expect(() => checkCull([over], [], I, VIEW, 1, tally())).not.toThrow();
  });
});

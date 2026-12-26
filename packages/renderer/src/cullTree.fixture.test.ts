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
    expect(() => checkCull([image], () => [], I, VIEW, 1, tally())).toThrow(/dropped/);
  });

  it('refuses a cull that drops a fill whose triangles cross the view with every vertex outside it', () => {
    const bar: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 0, y: 45, width: 100, height: 10 }, fill: { paint: { kind: 'solid', color: '#000' } },
    };
    expect(() => checkCull([bar], () => [], I, VIEW, 1, tally())).toThrow(/dropped/);
  });

  it('refuses a cull that drops an empty group whose composite clears the destination', () => {
    const sibling: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 45, y: 45, width: 5, height: 5 }, fill: { paint: { kind: 'solid', color: '#000' } },
    };
    const clearing: DrawCommand = { kind: 'group', composite: 'destination-in', children: [] };
    expect(() => checkCull([sibling, clearing], () => [sibling], I, VIEW, 1, tally())).toThrow(/dropped/);
  });

  it('accepts a cull that drops an empty group whose composite leaves the destination alone', () => {
    const over: DrawCommand = { kind: 'group', composite: 'xor', children: [] };
    expect(() => checkCull([over], () => [], I, VIEW, 1, tally())).not.toThrow();
  });

  const quad = (x: number, y: number): DrawCommand => ({ kind: 'image', image: IMAGE, x, y, width: 1, height: 1 });

  it('claims what an effect carries into a diamond clip from beside its edge, and not from beside its box', () => {
    const wide = { x: 0, y: 0, width: 100, height: 100 };
    // A square turned an eighth: corners at (50, 10), (90, 50), (50, 90), and (10, 50).
    const diamond = (child: DrawCommand): DrawCommand => ({
      kind: 'group', transform: mat3.fromAffine([40, 40, -40, 40, 50, 10]), clip: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 },
      children: [{
        kind: 'group', transform: mat3.invert(mat3.fromAffine([40, 40, -40, 40, 50, 10]))!,
        effects: [{ program: { id: 'fixture-test', effect: true }, reach: 2 }], children: [child],
      }],
    });
    expect(() => checkCull([diamond(quad(12, 12))], () => [], I, wide, 1, tally())).not.toThrow();
    expect(() => checkCull([diamond(quad(28.4, 28.4))], () => [], I, wide, 1, tally())).toThrow(/dropped/);
  });

  it('accepts a cull that drops a nested child outside the clip around it', () => {
    const wide = { x: 0, y: 0, width: 100, height: 100 };
    const seen = quad(5, 5);
    const group: DrawCommand = { kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, children: [seen, quad(50, 5)] };
    expect(() => checkCull([group], () => [{ ...group, children: [seen] }], I, wide, 1, tally())).not.toThrow();
  });

  it('refuses a cull that drops a child by editing the array it was given', () => {
    const group: DrawCommand = { kind: 'group', children: [quad(45, 45), quad(50, 50)] };
    expect(() => checkCull([group], () => { group.children.pop(); return [group]; }, I, VIEW, 1, tally())).toThrow(/changed its input/);
  });
});

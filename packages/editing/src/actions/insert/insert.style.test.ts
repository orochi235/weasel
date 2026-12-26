import { describe, expect, it } from 'vitest';
import { insertShape } from './shape';

const drag = { shaped: { start: { x: 0, y: 0 }, current: { x: 40, y: 30 } }, altHeld: false };

describe('insertShape — style', () => {
  it("lays a top-level style option over a consumer kind's own style, keeping its fields", () => {
    const own = { hatch: 'diagonal', fill: '#000' };
    const params = { kind: 'sticky', style: own, fill: '#f00' };
    const { extras } = insertShape(params, drag, null, 0);
    expect((extras as { style?: unknown }).style).toEqual({ hatch: 'diagonal', fill: '#f00' });
    expect(own).toEqual({ hatch: 'diagonal', fill: '#000' });
  });

  it('passes a consumer kind\'s style through untouched with no top-level option', () => {
    const own = { hatch: 'diagonal' };
    const { extras } = insertShape({ kind: 'sticky', style: own }, drag, null, 0);
    expect((extras as { style?: unknown }).style).toBe(own);
  });
});

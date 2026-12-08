import { describe, expect, it } from 'vitest';
import type { InputEvent } from './inputEvent';
import { matchSpec } from './match';

describe('a hover-off for a pointer crossing into another view of the surface', () => {
  const crossed: InputEvent = {
    kind: 'hover', off: true, crossed: true, x: 0, y: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    bodyTarget: 'unselected-body', from: { bodyTarget: 'unselected-body' },
  };

  it('is no leave for a binding targeting the whole surface, which the pointer is still on', () => {
    expect(matchSpec(crossed, { kind: 'hover', motion: 'leave' }, false)).toBe(false);
  });

  it('is a leave for a binding targeting what the pointer was over', () => {
    expect(matchSpec(crossed, { kind: 'hover', motion: 'leave', target: 'unselected-body' }, false)).toBe(true);
  });
});

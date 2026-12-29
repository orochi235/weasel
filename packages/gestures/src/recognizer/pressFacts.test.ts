import { describe, expect, it } from 'vitest';
import { clickEvents } from './pressFacts';

describe('clickEvents', () => {
  it('hands the click and double-click the same press point and identity', () => {
    const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
    const { click, doubleclick } = clickEvents(
      { pressId: 9, world: { x: 1, y: 2 }, bodyTarget: 'unselected-body' } as never,
      { world: { x: 3, y: 4 }, ...mods } as never,
    );
    const facts = { x: 3, y: 4, pressX: 1, pressY: 2, pressId: 9 };
    expect(click).toMatchObject({ kind: 'click', ...facts });
    expect(doubleclick).toMatchObject({ kind: 'doubleclick', ...facts });
  });
});

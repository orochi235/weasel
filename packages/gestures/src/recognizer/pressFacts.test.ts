import { describe, expect, it } from 'vitest';
import { clickEvents } from './pressFacts';

describe('clickEvents', () => {
  it('hands the double-click the press point, as the click has it', () => {
    const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
    const { doubleclick } = clickEvents(
      { world: { x: 1, y: 2 }, bodyTarget: 'unselected-body' } as never,
      { world: { x: 3, y: 4 }, ...mods } as never,
    );
    expect(doubleclick).toMatchObject({ kind: 'doubleclick', x: 3, y: 4, pressX: 1, pressY: 2 });
  });
});

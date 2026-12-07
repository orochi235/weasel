import { describe, expect, it } from 'vitest';
import { declaredToolShortcuts } from './toolShortcuts';
import type { AnyTool } from './types';

describe('declaredToolShortcuts', () => {
  it('lists a key the tool repeats once, as its bindings do', () => {
    const tool = { id: 'select', keybinding: { key: ['v', 'v'] } } as unknown as AnyTool;
    expect(declaredToolShortcuts({ select: tool })).toEqual({ select: [{ key: 'v', mod: false, alt: false, shift: false }] });
  });
});

import { describe, expect, it } from 'vitest';
import { ToolNode } from './activeToolContext';

describe('ToolNode.snapshot', () => {
  it('returns the same value on each call when no node in its chain owns a tool', () => {
    const node = new ToolNode(null, true, false, null);
    expect(node.snapshot()).toBe(node.snapshot());
  });

  it('hands out a hotkey stack that cannot be reordered under the holds releasing it', () => {
    const node = new ToolNode(null, true, true, null);
    const releaseHand = node.snapshot().pushHotkey('hand');
    node.snapshot().pushHotkey('zoom');
    expect(() => (node.snapshot().hotkeyStack as string[]).reverse()).toThrow(TypeError);
    releaseHand();
    expect(node.snapshot().hotkeyStack).toEqual(['zoom']);
  });
});

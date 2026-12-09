import { describe, expect, it } from 'vitest';
import { editorMenuBar } from './menuBar';

describe('editorMenuBar', () => {
  it('builds a menu keyed like an Object.prototype member only from its own contribution', () => {
    const titles = [{ key: 'constructor', title: 'Constructor' }, { key: '__proto__', title: 'Proto', always: true }];
    const bar = editorMenuBar({}, titles) as unknown as { children: Record<string, unknown> };
    expect(Object.getPrototypeOf(bar.children)).toBe(Object.prototype);
    expect(Object.keys(bar.children)).toEqual(['__proto__']);
  });

  it('refuses a title keyed by an array index, which would draw ahead of the titles before it', () => {
    const titles = [{ key: 'file', title: 'File' }, { key: '2026', title: '2026' }];
    expect(() => editorMenuBar({ file: {}, 2026: {} }, titles)).toThrow(/"2026"/);
    expect(() => editorMenuBar({}, [{ key: '2026a', title: 'Year' }, { key: '-1', title: 'Minus' }])).not.toThrow();
  });
});

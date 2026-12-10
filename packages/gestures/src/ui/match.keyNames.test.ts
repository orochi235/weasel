import { describe, expect, it } from 'vitest';
import type { InputEvent } from './inputEvent';
import { matchSpec } from './match';

const noMods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

describe('a key spec written by hand', () => {
  it('reads Space and Esc as the keys a route or a shortcut names by them', () => {
    const space: InputEvent = { kind: 'key', key: ' ', ...noMods };
    const escape: InputEvent = { kind: 'key', key: 'Escape', ...noMods };
    expect(matchSpec(space, { kind: 'key', key: 'Space' }, false)).toBe(true);
    expect(matchSpec(escape, { kind: 'key', key: 'esc' }, false)).toBe(true);
    expect(matchSpec(escape, { kind: 'key', key: ['x', 'Esc'] }, false)).toBe(true);
  });
});

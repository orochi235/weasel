import { describe, expect, it } from 'vitest';
import type { InputEvent } from './inputEvent';
import { matchSpec } from './match';
import { held, key } from './keySugar';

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

describe('a modifier key', () => {
  const shiftDown: InputEvent = { kind: 'keyHeld', key: 'Shift', phase: 'down', ...noMods, shiftKey: true };

  it('matches a spec naming it, though its own keydown reports its flag set', () => {
    expect(matchSpec(shiftDown, held('Shift'), false)).toBe(true);
    expect(matchSpec({ kind: 'key', key: 'Alt', ...noMods, altKey: true }, key('Alt'), false)).toBe(true);
  });

  it('still holds the other modifiers to the spec', () => {
    expect(matchSpec({ ...shiftDown, ctrlKey: true }, held('Shift'), false)).toBe(false);
  });
});

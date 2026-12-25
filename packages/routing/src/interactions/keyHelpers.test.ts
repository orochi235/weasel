import { describe, expect, it } from 'vitest';
import { matchSpec } from '@weasel-js/gestures';
import { historyKey, matchesKeyBinding, typedWithAltGraph, undoKeyStep } from './keyHelpers';

const key = (k: string, mods: { meta?: boolean; ctrl?: boolean; shift?: boolean; alt?: boolean } = {}) => ({
  key: k,
  metaKey: mods.meta ?? false,
  ctrlKey: mods.ctrl ?? false,
  shiftKey: mods.shift ?? false,
  altKey: mods.alt ?? false,
});

const MAC = true;
const PC = false;

describe('matchesKeyBinding', () => {
  it('reads mod as Cmd on a Mac, and Ctrl there does not fire it', () => {
    expect(matchesKeyBinding(key('d', { meta: true }), { key: 'd', mod: true }, MAC)).toBe(true);
    expect(matchesKeyBinding(key('d', { ctrl: true }), { key: 'd', mod: true }, MAC)).toBe(false);
    expect(matchesKeyBinding(key('d', { meta: true, ctrl: true }), { key: 'd', mod: true }, MAC)).toBe(false);
  });

  it('reads mod as Ctrl elsewhere, and Meta there does not fire it', () => {
    expect(matchesKeyBinding(key('d', { ctrl: true }), { key: 'd', mod: true }, PC)).toBe(true);
    expect(matchesKeyBinding(key('d', { meta: true }), { key: 'd', mod: true }, PC)).toBe(false);
  });

  it('forbids both platform keys on a binding without mod', () => {
    for (const platform of [MAC, PC]) {
      expect(matchesKeyBinding(key('d'), { key: 'd' }, platform)).toBe(true);
      expect(matchesKeyBinding(key('d', { meta: true }), { key: 'd' }, platform)).toBe(false);
      expect(matchesKeyBinding(key('d', { ctrl: true }), { key: 'd' }, platform)).toBe(false);
    }
  });

  it('keeps the alt and shift policies', () => {
    expect(matchesKeyBinding(key('d', { alt: true }), { key: 'd', alt: true }, PC)).toBe(true);
    expect(matchesKeyBinding(key('d'), { key: 'd', alt: true }, PC)).toBe(false);
    expect(matchesKeyBinding(key('D', { shift: true }), { key: 'd' }, PC)).toBe(false);
    expect(matchesKeyBinding(key('D', { shift: true }), { key: 'd', shift: 'optional' }, PC)).toBe(true);
    expect(matchesKeyBinding(key('d'), { key: 'd', shift: 'optional' }, PC)).toBe(true);
    expect(matchesKeyBinding(key('d'), { key: ['x', 'd'] }, PC)).toBe(true);
  });

  it('matches a chord on a non-Latin layout by the letter its key bears, as the dispatcher does', () => {
    // A Russian layout reports Ctrl+S as Ctrl+ы.
    expect(matchesKeyBinding({ ...key('ы', { ctrl: true }), code: 'KeyS' }, { key: 's', mod: true }, PC)).toBe(true);
    // Alone, the key is what it typed.
    expect(matchesKeyBinding({ ...key('ы'), code: 'KeyS' }, { key: 's' }, PC)).toBe(false);
  });
});

describe('historyKey', () => {
  it('reads Mod+Z as undo, with the platform key only', () => {
    expect(historyKey(key('z', { meta: true }), MAC)).toBe('undo');
    expect(historyKey(key('z', { ctrl: true }), MAC)).toBeNull();
    expect(historyKey(key('z', { ctrl: true }), PC)).toBe('undo');
    expect(historyKey(key('z', { meta: true }), PC)).toBeNull();
  });

  it('reads Shift+Mod+Z and Mod+Y as redo', () => {
    expect(historyKey(key('Z', { meta: true, shift: true }), MAC)).toBe('redo');
    expect(historyKey(key('y', { ctrl: true }), PC)).toBe('redo');
  });

  it('reads the Z and Y keys on a non-Latin layout, which report the character they type', () => {
    // Russian: Z types я, Y types н. Hebrew: Z types ז.
    expect(historyKey({ ...key('я', { meta: true }), code: 'KeyZ' }, MAC)).toBe('undo');
    expect(historyKey({ ...key('Я', { meta: true, shift: true }), code: 'KeyZ' }, MAC)).toBe('redo');
    expect(historyKey({ ...key('н', { ctrl: true }), code: 'KeyY' }, PC)).toBe('redo');
    expect(historyKey({ ...key('ז', { ctrl: true }), code: 'KeyZ' }, PC)).toBe('undo');
    // AZERTY types z on the W key, and is read by what it typed.
    expect(historyKey({ ...key('z', { ctrl: true }), code: 'KeyW' }, PC)).toBe('undo');
  });

  it('leaves everything else alone', () => {
    expect(historyKey(key('z'), MAC)).toBeNull();
    expect(historyKey(key('z', { meta: true, alt: true }), MAC)).toBeNull();
    expect(historyKey(key('s', { meta: true }), MAC)).toBeNull();
  });
});

describe('undoKeyStep', () => {
  it('leaves Cmd+Z to a text field focused inside a shadow root, heard at the page as its host', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).appendChild(input);
    input.focus();
    const e = { key: 'z', code: 'KeyZ', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false, target: host };
    expect(undoKeyStep(e, true)).toBeNull();
    expect(undoKeyStep({ ...e, target: document.body }, true)).toBe('undo');
    host.remove();
  });
});

describe('typedWithAltGraph', () => {
  /** A Ctrl+Alt keystroke for which the engine reports AltGraph held, as Firefox on Windows does for a plain Ctrl+Alt. */
  const ctrlAlt = (key: string, code: string) => {
    const e = new KeyboardEvent('keydown', { key, code, ctrlKey: true, altKey: true });
    Object.defineProperty(e, 'getModifierState', { value: (k: string) => k === 'AltGraph' });
    return e;
  };

  it('reads AltGr+Q typing @ as typed', () => {
    expect(typedWithAltGraph(ctrlAlt('@', 'KeyQ'))).toBe(true);
  });

  it.each([[' ', 'Space'], ['5', 'Numpad5'], ['+', 'NumpadAdd']])('reads Ctrl+Alt+%j on %s, which no layout moves, as a chord', (key, code) => {
    expect(typedWithAltGraph(ctrlAlt(key, code))).toBe(false);
  });

  it.each([['é', 'Digit2'], ['à', 'Digit0'], ['ě', 'Digit2']])('reads Ctrl+Alt on a number key reporting its own letter %j (%s) as a chord', (key, code) => {
    expect(typedWithAltGraph(ctrlAlt(key, code))).toBe(false);
  });

  it('reads AltGr on a number key typing a symbol as typed', () => {
    expect(typedWithAltGraph(ctrlAlt('~', 'Digit2'))).toBe(true);
  });
});

describe('matchesKeyBinding on a modifier key itself', () => {
  /** Each modifier key's own keydown, which reports its own flag held. */
  const own = { Shift: { shift: true }, Control: { ctrl: true }, Alt: { alt: true }, Meta: { meta: true } } as const;

  it.each([true, false])('matches { key } against that key\'s own keydown (apple: %s)', (apple) => {
    for (const [name, flag] of Object.entries(own)) {
      expect(matchesKeyBinding(key(name, flag), { key: name }, apple)).toBe(true);
    }
  });

  it.each([true, false])('still refuses another modifier held beside it (apple: %s)', (apple) => {
    expect(matchesKeyBinding(key('Shift', { shift: true, ctrl: true }), { key: 'Shift' }, apple)).toBe(false);
    expect(matchesKeyBinding(key('Control', { ctrl: true, alt: true }), { key: 'Control' }, apple)).toBe(false);
    expect(matchesKeyBinding(key('Alt', { alt: true, meta: true }), { key: 'Alt' }, apple)).toBe(false);
    expect(matchesKeyBinding(key('Meta', { meta: true, shift: true }), { key: 'Meta' }, apple)).toBe(false);
    expect(matchesKeyBinding(key('Meta', { meta: true, shift: true }), { key: 'Meta', shift: 'optional' }, apple)).toBe(true);
    expect(matchesKeyBinding(key('Meta', { meta: true, alt: true }), { key: 'Meta' }, apple)).toBe(false);
  });

  it('agrees with the gesture matcher over a table of keys and modifiers', () => {
    const keys = ['a', 'Shift', 'Control', 'Alt', 'Meta', 'Enter'];
    const flags = [false, true];
    for (const apple of [true, false]) {
      for (const k of keys) {
        for (const meta of flags) for (const ctrl of flags) for (const shift of flags) for (const alt of flags) {
          const e = key(k, { meta, ctrl, shift, alt });
          for (const b of [{ key: k }, { key: k, mod: true }, { key: k, alt: true }, { key: k, shift: true }, { key: k, shift: 'optional' as const }]) {
            const spec = { kind: 'key' as const, key: k, mods: { mod: b.mod === true, alt: b.alt === true, shift: b.shift ?? false } };
            expect(matchesKeyBinding(e, b, apple), `${JSON.stringify(b)} ${JSON.stringify(e)} apple=${apple}`)
              .toBe(matchSpec({ kind: 'key', ...e }, spec, apple));
          }
        }
      }
    }
  });
});

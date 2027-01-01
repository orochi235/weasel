import { describe, it, expect } from 'vitest';
import type { GestureSpec } from '@weasel-js/gestures';
import type { Action } from './action';
import { actionItems } from './actionItems';
import { actionItemShortcuts, actionShortcuts, keySpecShortcut } from './actionShortcuts';
import { tuneAction } from './tuning';

const base = { id: 'a', label: 'A' } as const;
const of = (defaultBinding: unknown) => actionShortcuts({ ...base, defaultBinding } as Action);

describe('actionShortcuts', () => {
  it('never asks the params of a binding that has no shortcut to show', () => {
    const action = {
      ...base,
      defaultBinding: [
        { spec: { kind: 'key', key: 'l' }, opts: { params: { side: 'left' } } },
        { spec: { kind: 'drag' }, opts: { params: () => { throw new Error('needs a pointer'); } } },
      ],
    } as unknown as Action;
    expect(actionShortcuts(action, { side: 'left' })).toEqual([{ key: 'l', mod: false, alt: false, shift: false }]);
  });

  it('shows bindings that differ only in the key letter case once, as the matcher hears them', () => {
    expect(of([
      { spec: { kind: 'key', key: 'z', mods: { mod: true } }, opts: {} },
      { spec: { kind: 'key', key: 'Z', mods: { mod: true } }, opts: {} },
    ])).toEqual([{ key: 'z', mod: true, alt: false, shift: false }]);
  });

  it('finds the binding of a variant whose params hold a group, by the group\'s leaves', () => {
    const action = {
      ...base,
      invoker: { timing: 'immediate', run: () => {} },
      variants: [{ key: 'a4', label: 'A4', params: { paper: { w: 210, h: 297 } } }],
      defaultBinding: [{ spec: { kind: 'key', key: '4', mods: { mod: true } }, opts: { params: { paper: { w: 210, h: 297 } } } }],
    } as unknown as Action;
    const [item] = actionItems(action);
    expect(actionItemShortcuts(item!)).toEqual([{ key: '4', mod: true, alt: false, shift: false }]);
    expect(actionShortcuts(action, { paper: { w: 216, h: 279 } })).toEqual([]);
  });

  it('reads a bare single spec', () => {
    expect(of({ kind: 'key', key: 'd', mods: { mod: true } }))
      .toEqual([{ key: 'd', mod: true, alt: false, shift: false }]);
  });

  it('returns every keyboard binding an action declares', () => {
    expect(of([
      { spec: { kind: 'key', key: [']'], mods: { mod: true } }, opts: {} },
      { spec: { kind: 'key', key: [']', '}'], mods: { mod: true, shift: true } }, opts: {} },
      { spec: { kind: 'key', key: [']', '‘'], mods: { mod: true, alt: true } }, opts: {} },
    ])).toEqual([
      { key: ']', mod: true, alt: false, shift: false },
      { key: ']', mod: true, alt: false, shift: true },
      { key: ']', mod: true, alt: true, shift: false },
    ]);
  });

  it('names the unshifted spelling of a key list', () => {
    // `['[', '{']` is one shortcut spelled two ways — the shifted keycap
    // reports as '{'. Listing both would read as two shortcuts.
    expect(of([{ spec: { kind: 'key', key: ['[', '{'], mods: { mod: true, shift: true } }, opts: {} }]))
      .toEqual([{ key: '[', mod: true, alt: false, shift: true }]);
  });

  it('lists each distinct key of a key list', () => {
    expect(of([{ spec: { kind: 'key', key: ['Delete', 'Backspace'] }, opts: {} }]).map((s) => s.key)).toEqual(['Delete', 'Backspace']);
  });

  it('lists a non-ASCII character of its own, but not one Alt types on the key before it', () => {
    const keys = (mods?: object) => of([{ spec: { kind: 'key', key: ['n', 'ñ'], ...(mods ? { mods } : {}) }, opts: {} }]).map((s) => s.key);
    expect(keys()).toEqual(['n', 'ñ']);
    expect(keys({ mod: true })).toEqual(['n', 'ñ']);
    expect(keys({ alt: true })).toEqual(['n']);
    expect(keys({ alt: 'optional' })).toEqual(['n']);
  });

  it('adds the keycap a code names only where no listed key stands for it', () => {
    const keys = (key: string | string[], code: string | string[], mods = {}) =>
      of([{ spec: { kind: 'keyHeld', key, code, mods }, opts: {} }]).map((s) => s.key);
    expect(keys('F13', ['ShiftLeft', 'ShiftRight'])).toEqual(['F13', 'Shift']);
    expect(keys('a', 'KeyQ')).toEqual(['a', 'q']);
    expect(keys('*', 'Numpad8')).toEqual(['*', 'Numpad 8']);
    expect(keys('!', 'Numpad1')).toEqual(['!', 'Numpad 1']);
    expect(keys('*', 'NumpadMultiply')).toEqual(['*']);
    for (const [key, code] of [['0', 'Digit0'], [']', 'BracketRight'], ['|', 'Backslash'], ['p', 'KeyP'], ['Space', 'Space'], ['1', 'Numpad1']]) {
      expect(keys(key!, code!)).toEqual([key]);
    }
    expect(keys([']', '‘'], 'BracketRight', { mod: true, alt: true })).toEqual([']']);
    expect(keys('я', 'KeyZ')).toEqual(['я']);
  });

  it('treats an optional modifier as not required', () => {
    expect(of([{ spec: { kind: 'key', key: 'z', mods: { mod: true, shift: 'optional' } }, opts: {} }]))
      .toEqual([{ key: 'z', mod: true, alt: false, shift: false }]);
  });

  it('gives a binding that requires Ctrl or Meta no chip, since a chip cannot draw either', () => {
    expect(keySpecShortcut({ kind: 'key', key: 'Tab', mods: { ctrl: true } })).toBeUndefined();
    expect(keySpecShortcut({ kind: 'key', key: 'q', mods: { meta: true } })).toBeUndefined();
    expect(of([
      { spec: { kind: 'key', key: 'q', mods: { ctrl: true } }, opts: {} },
      { spec: { kind: 'key', key: 'q', mods: { mod: true } }, opts: {} },
    ])).toEqual([{ key: 'q', mod: true, alt: false, shift: false }]);
  });

  it('gives one that requires Ctrl or Meta beside mod no chip either, as the matcher requires both', () => {
    // Cmd+Ctrl+F on a Mac and Ctrl+Win+F elsewhere: drawn as ⌘F or Ctrl+F, the chip would name a different chord.
    expect(keySpecShortcut({ kind: 'key', key: 'f', mods: { mod: true, ctrl: true } })).toBeUndefined();
    expect(keySpecShortcut({ kind: 'key', key: 'f', mods: { mod: true, meta: true } })).toBeUndefined();
    expect(keySpecShortcut({ kind: 'key', key: 'f', mods: { mod: true, ctrl: 'optional' } }))
      .toEqual({ key: 'f', mod: true, alt: false, shift: false });
  });

  it('collapses bindings that an optional modifier made identical', () => {
    // Held-or-not on one binding and a second spelling it out are one
    // shortcut to a reader, not two rows.
    expect(of([
      { spec: { kind: 'key', key: 'z', mods: { mod: true, shift: 'optional' } }, opts: {} },
      { spec: { kind: 'key', key: 'z', mods: { mod: true } }, opts: {} },
    ])).toEqual([{ key: 'z', mod: true, alt: false, shift: false }]);
  });

  it('skips non-keyboard bindings', () => {
    expect(of([
      { spec: { kind: 'drag', mods: { alt: true } }, opts: {} },
      { spec: { kind: 'key', key: 'v' }, opts: {} },
    ])).toEqual([{ key: 'v', mod: false, alt: false, shift: false }]);
  });

  it('is empty for an action with no keyboard binding', () => {
    expect(of([{ spec: { kind: 'drag' }, opts: {} }])).toEqual([]);
    expect(actionShortcuts({ ...base } as Action)).toEqual([]);
  });
});

describe('keySpecShortcut', () => {
  it('has no chip for a spec a reader cannot press', () => {
    // The seam ToolkitBuilder falls through on to render its own tag.
    expect(keySpecShortcut({ kind: 'drag', mods: { alt: true } } as GestureSpec)).toBeUndefined();
    expect(keySpecShortcut({ kind: 'key', key: '' } as GestureSpec)).toBeUndefined();
  });
});

describe('actionShortcuts with params', () => {
  it('keeps only the bindings that pass those params', () => {
    const reorder = {
      ...base,
      defaultBinding: [
        { spec: { kind: 'key', key: [']'], mods: { mod: true } }, opts: { params: { distance: 'adjacent' } } },
        { spec: { kind: 'key', key: [']', '}'], mods: { mod: true, shift: true } }, opts: { params: { distance: 'extreme' } } },
      ],
    } as unknown as Action;
    expect(actionShortcuts(reorder, { distance: 'extreme' }))
      .toEqual([{ key: ']', mod: true, alt: false, shift: true }]);
  });

  it('reads params a binding gives as a thunk', () => {
    const flip = {
      ...base,
      defaultBinding: [
        { spec: { kind: 'key', key: 'h', mods: { shift: true } }, opts: { params: () => ({ axis: 'x' }) } },
        { spec: { kind: 'key', key: 'v', mods: { shift: true } }, opts: { params: () => ({ axis: 'y' }) } },
      ],
    } as unknown as Action;
    expect(actionShortcuts(flip, { axis: 'y' })).toEqual([{ key: 'v', mod: false, alt: false, shift: true }]);
  });
});

describe('actionShortcuts under a tuning', () => {
  const flip = {
    id: 'flip', label: 'Flip',
    variants: [{ key: 'x', label: 'Flip Horizontal', params: { axis: 'x' } }, { key: 'y', label: 'Flip Vertical', params: { axis: 'y' } }],
    defaultBinding: [{ kind: 'key', key: 'H' }, { spec: { kind: 'key', key: 'V' }, opts: { params: { axis: 'y' } } }],
    invoker: { timing: 'immediate', run: () => {} },
  } as unknown as Action;

  it('gives a variant the key whose binding fires it through the tuning\'s params', () => {
    const tuned = tuneAction(flip, [{ params: { axis: 'x' } }]);
    expect(actionShortcuts(tuned, { axis: 'x' }).map((s) => s.key)).toEqual(['H']);
    expect(actionShortcuts(tuned, { axis: 'y' }).map((s) => s.key)).toEqual(['V']);
  });

  it('gives an untuned variant no key from a binding that passes no params', () => {
    expect(actionShortcuts(flip, { axis: 'x' })).toEqual([]);
  });
});

describe('actionItemShortcuts', () => {
  const flip = {
    id: 'flip', label: 'Flip', shortcut: 'Shift+F',
    variants: [{ key: 'x', label: 'Horizontal', params: { axis: 'x' } }, { key: 'y', label: 'Vertical', params: { axis: 'y' }, shortcut: 'Shift+V' }],
    defaultBinding: [{ spec: { kind: 'key', key: 'h' }, opts: { params: { axis: 'x' } } }],
    invoker: { timing: 'immediate', run: () => {} },
  } as unknown as Action;

  it('gives the variant\'s text, else the action\'s', () => {
    const [x, y] = actionItems(flip);
    expect(actionItemShortcuts(y!)).toBe('Shift+V');
    expect(actionItemShortcuts(x!)).toBe('Shift+F');
  });

  it('gives the bindings for the entry\'s params when no text is declared', () => {
    const [x, y] = actionItems({ ...flip, shortcut: undefined, settings: undefined, variants: flip.variants!.map((v) => ({ ...v, shortcut: undefined })) });
    expect(actionItemShortcuts(x!)).toEqual([{ key: 'h', mod: false, alt: false, shift: false }]);
    expect(actionItemShortcuts(y!)).toEqual([]);
  });
});

it('shows independently named accented keys that admit Alt', () => {
  expect(of([{ spec: { kind: 'key', key: ['é', 'à'], mods: { alt: 'optional' } } }]).map((s) => s.key))
    .toEqual(['é', 'à']);
});

it('distinguishes physical numpad keys while merging logical aliases across bindings', () => {
  expect(of([
    { spec: { kind: 'key', key: 'Space' } },
    { spec: { kind: 'key', key: ' ' } },
    { spec: { kind: 'key', key: 'F13', code: 'NumpadEnter' } },
    { spec: { kind: 'key', key: 'Enter' } },
  ]).map((s) => s.key)).toEqual(['Space', 'F13', 'Numpad Enter', 'Enter']);
});

it('finds the shortcut for a variant with independently allocated array params', () => {
  const action = {
    ...base,
    defaultBinding: [{ spec: { kind: 'key', key: 'e' }, opts: { params: { formats: ['pdf', 'svg'] } } }],
  } as Action;
  expect(actionShortcuts(action, { formats: ['pdf', 'svg'] }).map((s) => s.key)).toEqual(['e']);
});

it('shows a binding only on the first matching variant', () => {
  const action: Action = {
    id: 'test.nudge', label: 'Nudge',
    variants: [
      { key: 'horizontal', label: 'Horizontal', params: { axis: 'x' } },
      { key: 'right', label: 'Right', params: { axis: 'x', direction: 1 } },
    ],
    defaultBinding: [{ spec: { kind: 'key', key: 'ArrowRight' }, opts: { params: { axis: 'x', direction: 1 } } }],
  };
  expect(actionShortcuts(action, { axis: 'x' })).toHaveLength(1);
  expect(actionShortcuts(action, { axis: 'x', direction: 1 })).toEqual([]);
});

it('matches separately allocated cyclic parameter groups after applying tuning', () => {
  const cycle = (extra = {}) => {
    const group: Record<string, unknown> = { ...extra };
    group.self = group;
    return group;
  };
  const variant = { key: 'loop', label: 'Loop', params: { group: cycle() } };
  const action: Action = {
    id: 'test.loop', label: 'Loop', variants: [variant],
    defaultBinding: [{ spec: { kind: 'key', key: 'L' }, opts: { params: { group: cycle({ size: 1 }) } } }],
  };
  expect(actionShortcuts(action, variant.params)).toHaveLength(1);
  expect(actionShortcuts(tuneAction(action, [{ params: { group: cycle({ color: 'red' }) } }]), variant.params))
    .toHaveLength(1);
});

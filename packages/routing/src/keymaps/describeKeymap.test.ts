import { describe, it, expect, vi } from 'vitest';
import { formatShortcut, held, key, type GestureSpec } from '@weasel-js/gestures';
import type { Action } from '../interactions/actions/action';
import { resolveBindingOverrides } from '../interactions/actions/bindingOverrides';
import { dynamicActionId } from '../interactions/actions/actionIds';
import { tuneAction } from '../interactions/actions/tuning';
import { describeGesture, describeKeymap, keymapActionShortcuts, keymapShortcuts } from './describeKeymap';
import type { KeymapDef } from './createKeymapContribution';
import type { OpenKeymap } from './keymapStack';

const actions: Action[] = [
  { id: 'zoom', label: 'Zoom in' },
  { id: 'pin', label: 'Pin' },
  { id: 'peek', label: 'Peek' },
];

const level: OpenKeymap = {
  id: 'loupe', label: 'Loupe', usedWhileHeld: false,
  bindings: [
    { spec: key('2'), actionId: 'zoom' },
    { spec: { kind: 'click', mods: { shift: true } }, actionId: 'pin' },
    { spec: held('Space'), actionId: 'peek' },
  ],
};

describe('describeKeymap', () => {
  it('lists Escape first, then each binding in order with its action label', () => {
    const d = describeKeymap(level, actions);
    expect(d.label).toBe('Loupe');
    expect(d.rows.map((r) => r.label)).toEqual(['Close', 'Zoom in', 'Pin', 'Peek']);
    expect(d.rows[0]!.shortcut).toEqual({ key: 'Escape', mod: false, alt: false, shift: false });
    expect(d.rows[1]!.shortcut?.key).toBe('2');
    expect(d.rows[2]!.gesture).toBe('Shift-click');
    expect(d.rows[3]!.gesture).toBe('Hold Space');
  });

  it('gives each description rows of its own, so relabeling one leaves the next alone', () => {
    describeKeymap(level, actions).rows[0]!.label = 'Fermer';
    expect(describeKeymap(level, actions).rows[0]!.label).toBe('Close');
  });

  it('names a pointer gesture\'s modifiers as the platform\'s keyboard does', () => {
    const cmdClick: OpenKeymap = { ...level, bindings: [
      { spec: { kind: 'click', mods: { mod: true } }, actionId: 'pin' },
      { spec: { kind: 'drag', mods: { alt: true, meta: true } }, actionId: 'zoom' },
    ] };
    expect(describeKeymap(cmdClick, actions, undefined, { platform: 'macos' }).rows.map((r) => r.gesture))
      .toEqual([undefined, 'Cmd-click', 'Cmd-Option-drag']);
    expect(describeKeymap(cmdClick, actions, undefined, { platform: 'windows' }).rows.map((r) => r.gesture))
      .toEqual([undefined, 'Ctrl-click', 'Win-Alt-drag']);
  });

  it('names the key `mod` stands for once when a spec also asks for it by name', () => {
    const words = (spec: GestureSpec, platform: 'macos' | 'windows') => describeGesture(spec, { platform });
    expect(words({ kind: 'click', mods: { mod: true, ctrl: true } }, 'windows')).toBe('Ctrl-click');
    expect(words({ kind: 'click', mods: { mod: true, meta: true } }, 'macos')).toBe('Cmd-click');
    expect(words({ kind: 'key', key: '1', mods: { mod: true, ctrl: true } }, 'windows')).toBe('Ctrl-1');
    // Two keys on a Mac.
    expect(words({ kind: 'click', mods: { mod: true, ctrl: true } }, 'macos')).toBe('Cmd-Control-click');
  });

  it("tells a pointer gesture's button and direction apart", () => {
    const pointer: OpenKeymap = { ...level, bindings: [
      { spec: { kind: 'drag' }, actionId: 'zoom' },
      { spec: { kind: 'drag', button: 'middle' }, actionId: 'pin' },
      { spec: { kind: 'drag', button: 'secondary', mods: { shift: true } }, actionId: 'peek' },
      { spec: { kind: 'wheel', direction: 'up' }, actionId: 'zoom' },
      { spec: { kind: 'wheel', direction: 'down' }, actionId: 'pin' },
      { spec: { kind: 'wheel' }, actionId: 'peek' },
      { spec: { kind: 'pinch', direction: 'out' }, actionId: 'zoom' },
    ] };
    expect(describeKeymap(pointer, actions, undefined, { platform: 'macos' }).rows.map((r) => r.gesture))
      .toEqual([undefined, 'Drag', 'Middle-drag', 'Shift-right-drag', 'Scroll up', 'Scroll down', 'Scroll', 'Pinch out']);
  });

  it('names touch gestures by their fingers, and content brought in', () => {
    const touch: OpenKeymap = { ...level, bindings: [
      { spec: { kind: 'multiTouchTap', fingers: 2 }, actionId: 'zoom' },
      { spec: { kind: 'multiTouch', fingers: 3, mods: { shift: true } }, actionId: 'pin' },
      { spec: { kind: 'multiTouchTap', fingers: 6 }, actionId: 'zoom' },
      { spec: { kind: 'drop' }, actionId: 'pin' },
      { spec: { kind: 'carry' }, actionId: 'pin' },
      { spec: { kind: 'paste' }, actionId: 'pin' },
      { spec: { kind: 'hover' }, actionId: 'peek' },
    ] };
    expect(describeKeymap(touch, actions, undefined, { platform: 'macos' }).rows.map((r) => r.gesture))
      .toEqual([undefined, 'Two-finger tap', 'Shift-three-finger touch', '6-finger tap', 'Drop', 'Drag in', 'Paste']);
  });

  it('gives a key bound with Ctrl or Meta a row in words, pressed or held', () => {
    const ctrl: OpenKeymap = { ...level, bindings: [
      { spec: { kind: 'key', key: '1', mods: { ctrl: true } }, actionId: 'zoom' },
      { spec: { kind: 'keyHeld', key: 'K', mods: { meta: true, shift: true } }, actionId: 'peek' },
    ] };
    expect(describeKeymap(ctrl, actions, undefined, { platform: 'macos' }).rows.map((r) => r.gesture))
      .toEqual([undefined, 'Control-1', 'Hold Cmd-Shift-K']);
  });

  it('gives each distinct key one binding names a row, pressed, held, or in words', () => {
    const keys: OpenKeymap = { ...level, bindings: [
      { spec: { kind: 'key', key: ['Delete', 'Backspace'] }, actionId: 'zoom' },
      { spec: { kind: 'key', key: ['[', '{'] }, actionId: 'pin' },
      { spec: { kind: 'keyHeld', key: ['x', 'y'] }, actionId: 'peek' },
      { spec: { kind: 'key', key: ['1', '2'], mods: { ctrl: true } }, actionId: 'pin' },
    ] };
    expect(describeKeymap(keys, actions, undefined, { platform: 'windows' }).rows.map((r) => r.gesture ?? r.shortcut?.key))
      .toEqual(['Escape', 'Delete', 'Backspace', '[', 'Hold X', 'Hold Y', 'Ctrl-1', 'Ctrl-2']);
  });

  it('lists the keys a menu draws for each binding, those only its code names included', () => {
    const specs: GestureSpec[] = [
      { kind: 'key', key: 'F13', code: ['F13', 'ShiftLeft'] },
      { kind: 'key', key: [], code: 'KeyX' },
      { kind: 'key', key: ['Delete', 'Backspace'] },
      { kind: 'key', key: ['[', '{'], code: 'BracketLeft' },
      { kind: 'key', key: [']', '‘'], mods: { alt: true } },
      { kind: 'key', key: 'é', code: 'Digit2' },
      { kind: 'key', key: 'q', code: ['KeyQ', 'KeyW'], mods: { mod: true, shift: 'optional' } },
    ];
    for (const spec of specs) {
      const def: KeymapDef = { id: 'loupe', label: 'Loupe', leader: key('L'), bindings: [{ spec, actionId: 'zoom' }] };
      const hint = describeKeymap({ ...level, bindings: def.bindings }, actions).rows.slice(1).map((r) => r.shortcut);
      const menu = (keymapShortcuts(def).get('zoom') ?? []).map(({ leader: _leader, ...chip }) => chip);
      expect(hint, JSON.stringify(spec)).toEqual(menu);
    }
  });

  it("names a binding that picks a variant by the variant's label", () => {
    const flip: Action = { id: 'flip', label: 'Flip', variants: [
      { key: 'x', label: 'Flip Horizontal', params: { axis: 'x' } },
      { key: 'y', label: 'Flip Vertical', params: { axis: 'y' } },
    ] };
    const d = describeKeymap({ ...level, bindings: [
      { spec: key('H'), actionId: dynamicActionId('flip'), opts: { params: { axis: 'x' } } },
      { spec: key('V'), actionId: dynamicActionId('flip'), opts: { params: { axis: 'y', pivot: 'pointer' } } },
    ] }, [flip]);
    expect(d.rows.map((r) => r.label)).toEqual(['Close', 'Flip Horizontal', 'Flip Vertical']);
  });

  it("names a variant by the params its binding runs with, a tuning's included", () => {
    const flip = tuneAction({ id: 'flip', label: 'Flip', invoker: { timing: 'immediate', run: () => {} }, variants: [
      { key: 'x', label: 'Flip Horizontal', params: { axis: 'x', pivot: 'center' } },
    ] }, [{ params: { pivot: 'center' } }]);
    const d = describeKeymap({ ...level, bindings: [
      { spec: key('H'), actionId: dynamicActionId('flip'), opts: { params: { axis: 'x' } } },
    ] }, [flip]);
    expect(d.rows.map((r) => r.label)).toEqual(['Close', 'Flip Horizontal']);
  });

  it('shows a binding where its override moved it, and drops one it unbound', () => {
    const d = describeKeymap(level, actions, resolveBindingOverrides([{ 'loupe#0': key('='), 'loupe#1': null }]));
    expect(d.rows.map((r) => r.label)).toEqual(['Close', 'Zoom in', 'Peek']);
    expect(d.rows[1]!.shortcut?.key).toBe('=');
  });

  it('lists what an Escape override still runs: a key its code names, and Escape with an optional modifier held', () => {
    const d = describeKeymap(level, actions, resolveBindingOverrides([{
      'loupe#0': { kind: 'key', key: 'Escape', code: 'KeyQ' },
      'loupe#1': { kind: 'key', key: 'q', code: 'Escape' },
      'loupe#2': { kind: 'key', key: 'Escape', mods: { shift: 'optional' } },
    }]));
    expect(d.rows.map((r) => [r.label, formatShortcut(r.shortcut, { platform: 'windows' })])).toEqual([
      ['Close', 'Esc'], ['Zoom in', 'Q'], ['Pin', 'Q'], ['Peek', 'Shift+Esc'],
    ]);
  });

  it('leaves out the plain Escape an override names, which closes the keymap instead', () => {
    const d = describeKeymap(level, actions, resolveBindingOverrides([{
      'loupe#0': { kind: 'key', key: ['Esc', '='] }, 'loupe#1': key('Shift+Escape'), 'loupe#2': held('Escape'),
    }]));
    expect(d.rows.map((r) => [r.label, formatShortcut(r.shortcut, { platform: 'windows' })])).toEqual([
      ['Close', 'Esc'], ['Zoom in', '='], ['Pin', 'Shift+Esc'],
    ]);
  });
});

describe('keymapShortcuts', () => {
  const def: KeymapDef = { id: 'loupe', label: 'Loupe', leader: key('Mod+L'), bindings: level.bindings };

  it("gives each key its leader's path", () => {
    const zoom = keymapShortcuts(def).get('zoom')![0]!;
    expect(formatShortcut(zoom, { platform: 'macos' })).toBe('Loupe ▸ 2');
    expect(zoom.leader?.[0]?.shortcut).toEqual({ key: 'L', mod: true, alt: false, shift: false });
  });

  it('gives every distinct key one binding names', () => {
    const two: KeymapDef = { id: 'erase', label: 'Erase', leader: key('E'), bindings: [{ spec: { kind: 'key', key: ['Delete', 'Backspace'] }, actionId: 'clear' }] };
    expect(keymapShortcuts(two).get('clear')?.map((k) => k.key)).toEqual(['Delete', 'Backspace']);
  });

  it('follows an override of the leader', () => {
    const o = resolveBindingOverrides([{ 'keymap.loupe.leader': key('M') }]);
    expect(keymapShortcuts(def, o).get('zoom')![0]!.leader?.[0]?.shortcut?.key).toBe('M');
  });

  it('leaves out the plain Escape an override names', () => {
    const keysUnder = (spec: GestureSpec) => {
      const o = resolveBindingOverrides([{ 'loupe#0': spec }]);
      const chips = keymapActionShortcuts(def, actions[0]!, undefined, o);
      expect(keymapShortcuts(def, o).get('zoom') ?? []).toEqual(chips);
      return chips.map((c) => c.key);
    };
    expect(keysUnder(key('Escape'))).toEqual([]);
    expect(keysUnder({ kind: 'key', key: ['Escape', '='] })).toEqual(['=']);
    expect(keysUnder(key('Shift+Escape'))).toEqual(['Escape']);
  });

  it('draws a key bound twice to one action once, as keymapActionShortcuts does', () => {
    const twice: KeymapDef = { ...def, bindings: [
      { spec: { ...key('X'), phase: 'initial' }, actionId: 'zoom' },
      { spec: { ...key('X'), phase: 'engaged' }, actionId: dynamicActionId('zoom'), opts: { params: { step: 2 } } },
      { spec: key('Y'), actionId: 'zoom' },
    ] };
    const all = keymapShortcuts(twice).get('zoom');
    expect(all?.map((c) => c.key)).toEqual(['X', 'Y']);
    expect(all).toEqual(keymapActionShortcuts(twice, actions[0]!));
  });

  it('keeps the path through a keymap whose leader no chip can draw', () => {
    const paths = (leader: KeymapDef['leader'], o = {}) =>
      keymapShortcuts({ ...def, leader }, resolveBindingOverrides([o])).get('zoom')!;
    for (const [zoom] of [
      paths(key('L'), { 'keymap.loupe.leader': null }),
      paths({ kind: 'key', key: 'l', mods: { ctrl: true } }),
      paths({ kind: 'longPress' }),
    ]) {
      expect(zoom!.leader).toEqual([{ label: 'Loupe' }]);
      expect(formatShortcut(zoom, { platform: 'macos' })).toBe('Loupe ▸ 2');
    }
  });

  it('draws no leader key an override gave a phase registration drops', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const o = resolveBindingOverrides([{ 'keymap.loupe.leader': { ...key('M'), phase: 'engaged' } }]);
    expect(keymapShortcuts(def, o).get('zoom')![0]!.leader?.[0]?.shortcut).toBeUndefined();
    warn.mockRestore();
  });

  it('gives each variant of an action its own keys', () => {
    const flip: Action = { id: 'flip', label: 'Flip', variants: [
      { key: 'x', label: 'Flip Horizontal', params: { axis: 'x' } },
      { key: 'y', label: 'Flip Vertical', params: { axis: 'y' } },
    ] };
    const flips: KeymapDef = { ...def, bindings: [
      { spec: key('H'), actionId: dynamicActionId('flip'), opts: { params: { axis: 'x' } } },
      { spec: key('V'), actionId: dynamicActionId('flip'), opts: { params: { axis: 'y' } } },
    ] };
    const keys = (params?: Record<string, unknown>) =>
      keymapActionShortcuts(flips, flip, params).map((c) => formatShortcut(c, { platform: 'macos' }));
    expect(keys({ axis: 'x' })).toEqual(['Loupe ▸ H']);
    expect(keys({ axis: 'y' })).toEqual(['Loupe ▸ V']);
    expect(keys()).toEqual(['Loupe ▸ H', 'Loupe ▸ V']);
  });
});

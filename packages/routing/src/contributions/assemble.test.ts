import { describe, expect, it } from 'vitest';
import { assembleEntries, scopeBindings } from './assemble';
import type { HotkeyHold } from '../interactions/actions/activeToolContext';
import type { Contribution } from './types';

const tool = (id: string, extra: Extract<Contribution['eligibility'], { keymap?: never }> = {}): Contribution => ({
  id,
  eligibility: { focus: true, ...extra },
  bindings: [{ spec: { kind: 'drag' }, actionId: `${id}.drag` }],
});

describe('assembleEntries', () => {
  const entries = [tool('select'), tool('hand'), tool('zoom')];

  it('leads with held entries, newest hold first, then the rest in declaration order', () => {
    const { ordered } = assembleEntries(entries, { focusedId: 'select', hotkeyStack: ['hand', 'zoom'] });
    expect(ordered.map((e) => e.id)).toEqual(['zoom', 'hand', 'select']);
  });

  it('tiers what it orders: held entries hotkey, the focused one active', () => {
    const { ordered, state } = assembleEntries(entries, { focusedId: 'select', hotkeyStack: ['hand'] });
    expect(scopeBindings(ordered, state).map((b) => [b.ownerId, b.scope]))
      .toEqual([['hand', 'hotkey'], ['select', 'active']]);
  });

  it('bars an entry whose capabilities the mode does not all allow', () => {
    const pen = tool('pen', { capabilities: ['shape.create'] });
    const live = (allowed: string[]) => {
      const { ordered, state } = assembleEntries([pen], {
        focusedId: 'pen', hotkeyStack: [], allowedCapabilities: new Set(allowed),
      });
      return scopeBindings(ordered, state).length;
    };
    expect(live(['shape.create'])).toBe(1);
    expect(live(['view.navigate'])).toBe(0);
  });

  it('opens a keymap whose id is the empty string', () => {
    const km: Contribution = { id: '', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'drag' }, actionId: 'km.drag' }] };
    const { ordered, state } = assembleEntries([km], { focusedId: null, hotkeyStack: [], openKeymap: '' });
    expect(scopeBindings(ordered, state).map((b) => b.scope)).toEqual(['hotkey']);
  });
});

describe('scopeBindings under a hold', () => {
  const modsOf = (entry: Contribution, holds: readonly HotkeyHold[], openKeymap: string | null = null) => {
    const { ordered, state } = assembleEntries([entry], {
      focusedId: null, hotkeyStack: holds.map((h) => h.id), hotkeyHolds: holds, openKeymap,
    });
    return scopeBindings(ordered, state)[0]!.binding.spec.mods;
  };

  it('takes down the modifier that made the hold, whatever the entry declares', () => {
    expect(modsOf(tool('hand', { offhand: 'space' }), [{ id: 'hand', key: 'Shift' }])).toEqual({ shift: 'optional' });
    expect(modsOf(tool('hand', { offhand: 'shift' }), [{ id: 'hand', key: ' ' }])).toBeUndefined();
    expect(modsOf(tool('hand', { offhand: 'shift' }), [{ id: 'hand', key: null }])).toBeUndefined();
  });

  it('takes down the modifier of every hold, the same binding for either order', () => {
    const entry = tool('hand');
    const holds: HotkeyHold[] = [{ id: 'hand', key: 'Shift' }, { id: 'zoom', key: 'Alt' }];
    expect(modsOf(entry, holds)).toEqual({ alt: 'optional', shift: 'optional' });
    expect(modsOf(entry, [...holds].reverse())).toBe(modsOf(entry, holds));
  });

  it('leaves an open keymap strict, though a held tool has its id', () => {
    const km: Contribution = { id: 'hand', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'drag' }, actionId: 'km.drag' }] };
    expect(modsOf(km, [{ id: 'hand', key: 'Shift' }], 'hand')).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { assembleEntries, scopeBindings } from './assemble';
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

describe('scopeBindings under an offhand override', () => {
  const engaged = { focusedId: null, engagedIds: new Set(['hand']) };

  it('lets a held tool drag with the modifier its rebound hold keeps down', () => {
    const overrides = new Map([['tool.offhand.hand', { kind: 'keyHeld' as const, key: 'Shift' }]]);
    expect(scopeBindings([tool('hand', { offhand: 'space' })], engaged, overrides)[0]!.binding.spec.mods)
      .toEqual({ shift: 'optional' });
  });

  it('relaxes nothing once the hold is rebound off a modifier', () => {
    const overrides = new Map([['tool.offhand.hand', { kind: 'keyHeld' as const, key: ' ' }]]);
    expect(scopeBindings([tool('hand', { offhand: 'shift' })], engaged, overrides)[0]!.binding.spec.mods).toBeUndefined();
  });
});

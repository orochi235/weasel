import { describe, expect, it } from 'vitest';
import { matchModifiers } from '@weasel-js/gestures';
import { roleMods, withRoleMods } from './modifierRoles';

describe('withRoleMods', () => {
  it('leaves a spec alone when the moved role declared no keys, which says nothing of how the spec was written', () => {
    const roles = { r: { label: 'R', keys: [] } };
    const spec = { kind: 'drag' as const };
    expect(withRoleMods(spec, roles, { r: ['alt'] })).toBe(spec);
  });

  it("widens a spec written with roleMods to a moved role's new keys", () => {
    const roles = { r: { label: 'R', keys: ['shift' as const] } };
    const spec = { kind: 'drag' as const, mods: roleMods(roles) };
    expect(withRoleMods(spec, roles, { r: ['alt'] }).mods).toEqual({ shift: 'optional', alt: 'optional' });
  });

  it('widens only for roles whose old keys the spec as written admits, whatever order they are declared in', () => {
    const roles = { a: { label: 'A', keys: ['shift' as const] }, b: { label: 'B', keys: ['alt' as const] } };
    const spec = { kind: 'drag' as const, mods: { shift: 'optional' as const } };
    expect(withRoleMods(spec, roles, { a: ['alt'], b: ['ctrl'] }).mods).toEqual({ shift: 'optional', alt: 'optional' });
  });

  it('widens a role the spec let be held on any one of its declared keys', () => {
    const roles = { r: { label: 'R', keys: ['alt' as const, 'shift' as const] } };
    const spec = { kind: 'drag' as const, mods: { alt: 'optional' as const } };
    expect(withRoleMods(spec, roles, { r: ['ctrl'] }).mods).toEqual({ alt: 'optional', ctrl: 'optional' });
    const mod = { r: { label: 'R', keys: ['mod' as const] } };
    const ctrlOnly = { kind: 'drag' as const, mods: { ctrl: 'optional' as const } };
    expect(withRoleMods(ctrlOnly, mod, { r: ['shift'] }).mods).toEqual({ ctrl: 'optional', shift: 'optional' });
  });

  it('keeps a platform modifier the spec forbids through mod forbidden when a role moves to mod', () => {
    const roles = { r: { label: 'R', keys: ['shift' as const] } };
    const spec = { kind: 'drag' as const, mods: { shift: 'optional' as const, mod: false } };
    const mods = withRoleMods(spec, roles, { r: ['mod'] }).mods;
    for (const apple of [true, false]) {
      expect(matchModifiers({ altKey: false, ctrlKey: !apple, metaKey: apple, shiftKey: false }, mods, apple)).toBe(false);
    }
  });
});

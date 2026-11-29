import { describe, expect, it } from 'vitest';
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
});

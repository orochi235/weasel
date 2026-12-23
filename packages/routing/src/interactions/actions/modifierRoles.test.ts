import { describe, expect, it } from 'vitest';
import { matchModifiers } from '@weasel-js/gestures';
import { roleMods, withRoleMods } from './modifierRoles';

describe.each([['on a Mac', true], ['off a Mac', false]])('withRoleMods %s', (_where, apple) => {
  it('leaves a spec alone when the moved role declared no keys, which says nothing of how the spec was written', () => {
    const roles = { r: { label: 'R', keys: [] } };
    const spec = { kind: 'drag' as const };
    expect(withRoleMods(spec, roles, { r: ['alt'] }, apple)).toBe(spec);
  });

  it("widens a spec written with roleMods to a moved role's new keys", () => {
    const roles = { r: { label: 'R', keys: ['shift' as const] } };
    const spec = { kind: 'drag' as const, mods: roleMods(roles) };
    expect(withRoleMods(spec, roles, { r: ['alt'] }, apple).mods).toEqual({ shift: 'optional', alt: 'optional' });
  });

  it('widens only for roles whose old keys the spec as written admits, whatever order they are declared in', () => {
    const roles = { a: { label: 'A', keys: ['shift' as const] }, b: { label: 'B', keys: ['alt' as const] } };
    const spec = { kind: 'drag' as const, mods: { shift: 'optional' as const } };
    expect(withRoleMods(spec, roles, { a: ['alt'], b: ['ctrl'] }, apple).mods).toEqual({ shift: 'optional', alt: 'optional' });
  });

  it('widens a role the spec let be held on any one of its declared keys', () => {
    const roles = { r: { label: 'R', keys: ['alt' as const, 'shift' as const] } };
    const spec = { kind: 'drag' as const, mods: { alt: 'optional' as const } };
    expect(withRoleMods(spec, roles, { r: ['ctrl'] }, apple).mods).toEqual({ alt: 'optional', ctrl: 'optional' });
    const mod = { r: { label: 'R', keys: ['mod' as const] } };
    const key = apple ? 'meta' : 'ctrl';
    const platformKey = { kind: 'drag' as const, mods: { [key]: 'optional' as const } };
    expect(withRoleMods(platformKey, mod, { r: ['shift'] }, apple).mods).toEqual({ [key]: 'optional', shift: 'optional' });
    const otherKey = { kind: 'drag' as const, mods: { [apple ? 'ctrl' : 'meta']: 'optional' as const } };
    expect(withRoleMods(otherKey, mod, { r: ['shift'] }, apple)).toBe(otherKey);
  });

  it('reads mod as the one key it is here, for the key a role leaves and the key it moves to', () => {
    const [here, elsewhere] = apple ? ['meta', 'ctrl'] as const : ['ctrl', 'meta'] as const;
    const spec = { kind: 'drag' as const, mods: { mod: 'optional' as const, shift: 'optional' as const } };
    const on = (key: 'meta' | 'ctrl' | 'shift') => ({ r: { label: 'R', keys: [key] } });
    expect(withRoleMods({ kind: 'drag' as const, mods: { mod: 'optional' as const } }, on(here), { r: ['shift'] }, apple).mods)
      .toEqual({ mod: 'optional', shift: 'optional' });
    expect(withRoleMods(spec, on('shift'), { r: [elsewhere] }, apple).mods).toEqual({ ...spec.mods, [elsewhere]: 'optional' });
    expect(withRoleMods(spec, on('shift'), { r: [here] }, apple)).toBe(spec);
  });

  it('keeps a platform modifier the spec forbids through mod forbidden when a role moves to mod', () => {
    const roles = { r: { label: 'R', keys: ['shift' as const] } };
    const spec = { kind: 'drag' as const, mods: { shift: 'optional' as const, mod: false } };
    const mods = withRoleMods(spec, roles, { r: ['mod'] }, apple).mods;
    expect(matchModifiers({ altKey: false, ctrlKey: !apple, metaKey: apple, shiftKey: false }, mods, apple)).toBe(false);
  });
});

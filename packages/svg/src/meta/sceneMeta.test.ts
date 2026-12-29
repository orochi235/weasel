/** The scene vocabulary's attribute codecs: each reads back what it writes, and leaves out what it cannot read. */
import { describe, expect, it } from 'vitest';
import { stringifySnapshot } from '@weasel-js/core';
import { effectAttrs, effectOf } from './sceneMetaEffect';
import { frameAttrs, frameOf, generatorAttrs, generatorOf, minSizeAttrs, minSizeOf, nodeMarksAttrs, nodeMarksOf } from './sceneMetaNode';

describe('path effect attributes', () => {
  it('keep a param JSON cannot write', () => {
    const effect = { kind: 'repeatAlong', offset: -0, spacing: Infinity } as const;
    const back = effectOf(effectAttrs({ effect, dependsOn: ['a', 'b'] }));
    expect(back?.effect).toEqual(effect);
    expect(Object.is(back?.effect.kind === 'repeatAlong' && back.effect.offset, -0)).toBe(true);
    expect(back?.dependsOn).toEqual(['a', 'b']);
  });

  it('read a blend, the name a tween was saved under before, as the tween', () => {
    const back = effectOf({ effect: stringifySnapshot({ kind: 'blend', steps: 3 }), 'depends-on': '["a","b"]' });
    expect(back?.effect).toEqual({ kind: 'tween', steps: 3 });
  });

  it('read nothing from an unknown kind or a malformed source list', () => {
    expect(effectOf({ effect: stringifySnapshot({ kind: 'sparkle' }), 'depends-on': '["a"]' })).toBeNull();
    expect(effectOf({ effect: stringifySnapshot({ kind: 'tween', steps: 3 }), 'depends-on': '{' })).toBeNull();
    expect(effectOf({ effect: stringifySnapshot({ kind: 'tween', steps: 3 }), 'depends-on': '[1]' })).toBeNull();
  });
});

describe('text frame attributes', () => {
  it('read back what they write, and leave out a malformed one', () => {
    const fields = { edge: { width: 1, shade: 0.18 }, shadow: { x: 0, y: 2, blur: 6, alpha: 0.18 } };
    expect(frameOf(frameAttrs(fields))).toEqual(fields);
    expect(frameOf({ edge: '1', shadow: '1 2 3 4' })).toEqual({ shadow: { x: 1, y: 2, blur: 3, alpha: 4 } });
  });

  it('keep a smallest size apart, which any node can have', () => {
    const minSize = { width: 48, height: 40 };
    expect(minSizeOf(minSizeAttrs(minSize))).toEqual({ minSize });
    expect(minSizeOf({ 'min-size': '4' })).toEqual({});
  });
});

describe('name, lock, and generator attributes', () => {
  it('read back what they write', () => {
    expect(nodeMarksOf(nodeMarksAttrs({ label: 'Red & <bold>', locked: true }))).toEqual({ label: 'Red & <bold>', locked: true });
    expect(nodeMarksAttrs({})).toEqual({});
    const star = { kind: 'star', points: 5, innerRadiusRatio: 0.5, rotation: 0 } as const;
    expect(generatorOf(generatorAttrs(star))).toEqual(star);
  });

  it('write no generator that is not one, and read none from a malformed one', () => {
    expect(generatorAttrs({ kind: 'sparkle' })).toEqual({});
    expect(generatorOf({ generator: '{' })).toBeUndefined();
  });
});

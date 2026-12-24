// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { Kind, type TdReflection, type TdType } from './json';
import { signatureText, typeText } from './print';

const base: TdReflection = { id: 2, name: 'Base', kind: 256 };
const constructorText = (flags: TdReflection['flags'], on: 'signature' | 'declaration'): string =>
  typeText({
    type: 'reflection',
    declaration: {
      id: 1,
      name: '__type',
      kind: 512,
      ...(on === 'declaration' ? { flags } : {}),
      signatures: [{ id: 3, name: '__type', kind: Kind.ConstructorSignature, ...(on === 'signature' ? { flags } : {}), type: { type: 'reference', name: base.name } }],
    },
  });

describe('a constructor type', () => {
  it('keeps its abstract, wherever TypeDoc flags it', () => {
    expect(constructorText({ isAbstract: true }, 'signature')).toBe('abstract new () => Base');
    expect(constructorText({ isAbstract: true }, 'declaration')).toBe('abstract new () => Base');
    expect(constructorText({}, 'signature')).toBe('new () => Base');
  });
});

describe('a signature', () => {
  const parameter = (name: string, more: Partial<TdReflection> = {}): TdReflection => ({ id: 0, name, kind: 32768, type: { type: 'intrinsic', name: 'string' }, ...more });
  const signature = (...parameters: TdReflection[]): string =>
    signatureText({ id: 1, name: 'reset', kind: 4096, parameters, type: { type: 'intrinsic', name: 'void' } });

  it("keeps a type parameter's const and variance", () => {
    const of = (more: Partial<TdReflection>) =>
      signatureText({ id: 1, name: 'set', kind: 4096, typeParameters: [{ id: 2, name: 'T', kind: Kind.TypeParameter, ...more }], type: { type: 'intrinsic', name: 'void' } });
    expect(of({ flags: { isConst: true }, type: { type: 'intrinsic', name: 'string' } })).toBe('<const T extends string>() => void');
    expect(of({ varianceModifier: 'in out' })).toBe('<in out T>() => void');
  });

  it('marks a parameter with a default optional, unless a required one follows it', () => {
    expect(signature(parameter('mode', { defaultValue: "'soft'" }))).toBe('(mode?: string) => void');
    expect(signature(parameter('mode', { defaultValue: "'soft'" }), parameter('id'))).toBe('(mode: string | undefined, id: string) => void');
    const maybe: TdType = { type: 'union', types: [{ type: 'intrinsic', name: 'string' }, { type: 'intrinsic', name: 'undefined' }] };
    expect(signature(parameter('mode', { defaultValue: "'soft'", type: maybe }), parameter('id'))).toBe('(mode: string | undefined, id: string) => void');
  });
});

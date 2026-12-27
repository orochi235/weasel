// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { indexProject, Kind, type TdReflection, type TdType } from './json';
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

describe('a type after an extends', () => {
  const ref = (name: string): TdType => ({ type: 'reference', name });
  const conditional = (checkType: TdType, extendsType: TdType): TdType => ({ type: 'conditional', checkType, extendsType, trueType: ref('A'), falseType: ref('B') });
  const fn = (type: TdType, parameter?: TdType): TdType => ({
    type: 'reflection',
    declaration: {
      id: 1,
      name: '__type',
      kind: 65536,
      signatures: [{ id: 2, name: '__type', kind: 4096, type, ...(parameter ? { parameters: [{ id: 3, name: 'x', kind: 32768, type: parameter }] } : {}) }],
    },
  });
  const inner = conditional(ref('M'), ref('N'));
  const infer = (constraint: TdType): TdType => ({ type: 'inferred', name: 'V', constraint });

  it('is grouped where a conditional in it would be read as another', () => {
    expect(typeText(conditional(ref('T'), { type: 'tuple', elements: [infer(inner)] }))).toBe('T extends [infer V extends (M extends N ? A : B)] ? A : B');
    expect(typeText(conditional(ref('T'), fn(ref('R'), inner)))).toBe('T extends ((x: M extends N ? A : B) => R) ? A : B');
    expect(typeText(conditional(ref('T'), fn(infer(ref('N')))))).toBe('T extends (() => infer V extends N) ? A : B');
  });

  it('is left bare where TypeScript reads it whole', () => {
    expect(typeText(conditional(ref('T'), fn({ type: 'inferred', name: 'R' }, ref('X'))))).toBe('T extends (x: X) => infer R ? A : B');
    expect(typeText(conditional(ref('T'), fn(inner)))).toBe('T extends () => M extends N ? A : B ? A : B');
    expect(typeText(conditional(ref('T'), infer(ref('N'))))).toBe('T extends infer V extends N ? A : B');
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

  it('counts a rest parameter as required where its tuple starts with an element a call must pass', () => {
    const string: TdType = { type: 'intrinsic', name: 'string' };
    const mode = parameter('mode', { defaultValue: "'auto'" });
    const rest = (type: TdType) => parameter('args', { flags: { isRest: true }, type });
    const tuple = (...elements: TdType[]): TdType => ({ type: 'tuple', elements });
    const id: TdType = { type: 'namedTupleMember', name: 'id', element: string };
    expect(signature(mode, rest(tuple(id)))).toBe('(mode: string | undefined, ...args: [id: string]) => void');
    expect(signature(mode, rest({ type: 'typeOperator', operator: 'readonly', target: tuple(string) }))).toBe(
      '(mode: string | undefined, ...args: readonly [string]) => void',
    );
    for (const type of [{ type: 'array', elementType: string }, tuple(), tuple({ ...id, isOptional: true }), tuple({ type: 'optional', elementType: string })]) {
      expect(signature(mode, rest(type))).toMatch(/^\(mode\?: string, /);
    }
  });

  it("finds the tuple behind a rest parameter's type alias", () => {
    const alias: TdReflection = { id: 9, name: 'Args', variant: 'declaration', kind: Kind.TypeAlias, type: { type: 'tuple', elements: [{ type: 'intrinsic', name: 'number' }] } };
    const index = indexProject({ id: 0, name: 'docs', kind: 1, children: [alias] });
    const parameters = [parameter('mode', { defaultValue: "'auto'" }), parameter('args', { flags: { isRest: true }, type: { type: 'reference', name: 'Args', target: 9 } })];
    expect(signatureText({ id: 1, name: 'set', kind: 4096, parameters, type: { type: 'intrinsic', name: 'void' } }, index)).toBe(
      '(mode: string | undefined, ...args: Args) => void',
    );
  });
});

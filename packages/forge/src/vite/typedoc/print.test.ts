// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { Kind, type TdReflection } from './json';
import { typeText } from './print';

const base: TdReflection = { id: 2, name: 'Base', kind: 256 };
const constructor = (flags: TdReflection['flags'], on: 'signature' | 'declaration'): string =>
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
    expect(constructor({ isAbstract: true }, 'signature')).toBe('abstract new () => Base');
    expect(constructor({ isAbstract: true }, 'declaration')).toBe('abstract new () => Base');
    expect(constructor({}, 'signature')).toBe('new () => Base');
  });
});

import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { aliasNodes, moveNodes, moveProblem } from './schemaEdit';

const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 });

describe('moving an aliased setting', () => {
  const base: PrefGroup = { name: 'R', children: {
    speed: num('Speed'),
    options: { kind: 'object', name: 'Options', description: '', default: {}, children: {} } as unknown as PrefLeaf,
    g: { name: 'G', children: {} },
  } };
  const root = aliasNodes(base, ['speed'], { parentPath: 'g', index: 0 }).root;

  it('is refused into an object, whose fields no alias can show', () => {
    expect(moveProblem(root, ['speed'], { parentPath: 'options', index: 0 })).toMatch(/no alias can show a field of an object/);
    expect(() => moveNodes(root, ['speed'], { parentPath: 'options', index: 0 })).toThrow(/no alias can show/);
  });

  it('is taken anywhere else, and an unaliased setting is taken into an object', () => {
    expect(moveProblem(root, ['speed'], { parentPath: 'g', index: 1 })).toBeNull();
    expect(moveProblem(base, ['speed'], { parentPath: 'options', index: 0 })).toBeNull();
  });
});

describe('moving among integer keys, which an object always lists first', () => {
  const root: PrefGroup = { name: 'R', children: { g: { name: 'G', children: { 2025: num('Then'), current: num('Now') } } } };

  it('is refused where a number key would sit after a named one', () => {
    expect(moveProblem(root, ['g/2025'], { parentPath: 'g', index: 2 })).toMatch(/"2025" cannot sit after "current"/);
    expect(() => moveNodes(root, ['g/2025'], { parentPath: 'g', index: 2 })).toThrow(/cannot sit after/);
    expect(() => moveNodes(root, ['g/current'], { parentPath: 'g', index: 0 })).toThrow(/cannot sit after/);
  });

  it('is taken where the order holds', () => {
    expect(moveProblem(root, ['g/current'], { parentPath: 'g', index: 2 })).toBeNull();
    expect(moveNodes(root, ['g/2025'], { parentPath: 'g', index: 0 }).root).toBe(root);
  });
});

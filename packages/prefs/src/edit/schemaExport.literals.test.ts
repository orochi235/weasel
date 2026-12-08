import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { packDraft, unpackDraft } from './draft';
import { containsCode, KEEP, overridesOf, printSchema, printValue } from './schemaExport';

const leaf = (meta: unknown): PrefLeaf => ({ kind: 'number', name: 'N', description: '', default: 1, meta } as unknown as PrefLeaf);
const round = (schema: PrefGroup, source: PrefGroup = schema) => unpackDraft<PrefGroup>(JSON.parse(JSON.stringify(packDraft(schema, source))), source);

describe('a symbol in an attribute', () => {
  it('prints as code, and tells an instance overriding its type with another symbol apart from the type', () => {
    const type = { ...leaf({ tag: Symbol('a') }), type: 'tagged' } as PrefLeaf;
    const mine = { ...type, meta: { tag: Symbol('b') } } as PrefLeaf;
    expect(containsCode(Symbol('a'))).toBe(true);
    expect(printValue({ tag: Symbol('a') })).toBe(KEEP);
    expect(Object.keys(overridesOf(mine, type))).toEqual(['meta']);
    const tree: PrefGroup = { name: 'R', children: { n: mine } };
    expect(printSchema(tree, [type])).toContain(`meta: ${KEEP}`);
    expect((round(tree).children.n as unknown as { meta: { tag: symbol } }).meta.tag).toBe((mine as unknown as { meta: { tag: symbol } }).meta.tag);
  });
});

describe('an attribute that holds itself', () => {
  it('prints as code and comes back from a draft as the source holds it', () => {
    const meta: Record<string, unknown> = { kids: [] };
    (meta.kids as unknown[]).push({ parent: meta });
    const tree: PrefGroup = { name: 'R', children: { n: leaf(meta) } };
    expect(containsCode(meta)).toBe(true);
    expect(printSchema(tree)).toContain(`meta: ${KEEP}`);
    expect((round(tree).children.n as unknown as { meta: unknown }).meta).toBe(meta);
  });

  it('is not taken for one when it holds the same plain object twice', () => {
    const shared = { a: 1 };
    expect(containsCode({ x: shared, y: [shared] })).toBe(false);
  });
});

describe('an attribute property set to undefined', () => {
  it('prints as an own property, and an override between it and an absent one counts', () => {
    const tree: PrefGroup = { name: 'R', children: { n: leaf({ color: undefined }) } };
    const back = new Function(`return (${printSchema(tree)});`)();
    expect(Object.hasOwn(back.children.n.meta, 'color')).toBe(true);
    expect(printValue([{ color: undefined }])).toBe('[\n  { color: undefined },\n]');
    const type = { ...leaf({}), type: 'plain' } as PrefLeaf;
    expect(Object.keys(overridesOf({ ...type, meta: { color: undefined } } as PrefLeaf, type))).toEqual(['meta']);
  });
});

describe('a leaf of a registered type', () => {
  it('prints in full where its type id is a reserved word no variable can be named', () => {
    const type = { ...leaf(undefined), type: 'default' } as PrefLeaf;
    const tree: PrefGroup = { name: 'R', children: { a: type, b: { ...type, default: 2 } as PrefLeaf } };
    const back = new Function(`return (${printSchema(tree, [type])});`)();
    expect(back.children.a).toMatchObject({ kind: 'number', type: 'default', default: 1 });
    expect(back.children.b).toMatchObject({ kind: 'number', type: 'default', default: 2 });
  });
});

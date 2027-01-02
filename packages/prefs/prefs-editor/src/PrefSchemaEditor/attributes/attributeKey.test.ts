import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { followedKeyFor } from './attributeKey';

const flag = (name: string): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false });

describe('the key a node takes from its name', () => {
  it('keeps a numbered key it already took when a sibling holds its name\'s key', () => {
    const schema: PrefGroup = { name: '', children: { foo: flag('Other'), foo2: flag('Foo') } };
    expect(followedKeyFor(schema, 'foo2', schema.children.foo2!)).toBeNull();
  });

  it('takes a numbered key when its name\'s key is held', () => {
    const schema: PrefGroup = { name: '', children: { foo: flag('Other'), bar: flag('Foo') } };
    expect(followedKeyFor(schema, 'bar', schema.children.bar!)).toBe('foo2');
  });
});

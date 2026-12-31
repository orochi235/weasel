import type { Action } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { registerActions } from './registerActions';

const action = (id: string) => ({ id }) as unknown as Action;

describe('registerActions', () => {
  it('takes the ones it registered off again when a later one fails', () => {
    const registered = new Set<string>();
    const registry = {
      register: (a: Action) => {
        if (a.id === 'bad id') throw new Error('invalid id');
        registered.add(a.id);
        return () => registered.delete(a.id);
      },
    };
    expect(() => registerActions(registry, [action('a'), action('bad id')])).toThrow('invalid id');
    expect([...registered]).toEqual([]);
    const off = registerActions(registry, [action('a'), action('b')]);
    expect([...registered]).toEqual(['a', 'b']);
    off();
    expect([...registered]).toEqual([]);
  });
});

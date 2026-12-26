import type { PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { boundAction } from './boundAction';

describe('boundAction', () => {
  it('keeps the leaf as the receiver of a run written as a method', () => {
    const seen: unknown[] = [];
    const leaf = {
      kind: 'action',
      name: 'Save',
      default: undefined,
      run(this: { name: string }, ctx: { path: string; config: unknown }) {
        seen.push(this.name, ctx.path, ctx.config);
      },
    } as unknown as PrefLeaf;
    const config = { n: 1 };
    const bound = boundAction(leaf, {
      config,
      setConfig: () => {},
      read: () => undefined,
      path: 'tools.save',
    }) as unknown as {
      run(ctx: { path: string }): void;
    };
    bound.run({ path: 'elsewhere' });
    expect(seen).toEqual(['Save', 'tools.save', config]);
  });
});

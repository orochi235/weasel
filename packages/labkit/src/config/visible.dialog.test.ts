import type { PrefLeaf, PrefObject } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import type { ResolvedConfig } from './types';
import { conditionedLeaf } from './visible';

const leaf = (extra: Record<string, unknown>): PrefLeaf =>
  ({ name: '', description: '', ...extra }) as unknown as PrefLeaf;

describe("a compound leaf's dialog", () => {
  it('keeps applying the conditions inside it while its draft turns off its own row', () => {
    const options = leaf({
      kind: 'object',
      name: 'Options',
      default: { on: true, advanced: '' },
      showIf: { path: 'options.on', is: true },
      children: {
        on: leaf({ kind: 'boolean', name: 'On', default: true }),
        advanced: leaf({
          kind: 'string',
          name: 'Advanced',
          default: '',
          showIf: { path: 'expert', is: true },
        }),
      },
    });
    const resolved: ResolvedConfig = {
      group: {
        name: '',
        children: { expert: leaf({ kind: 'boolean', name: 'Expert', default: false }), options },
      },
      sections: [],
      showIf: new Map(),
      renderers: {},
      dialogs: {},
    };
    const draft = { expert: false, options: { on: false, advanced: '' } };
    const { leaf: drawn } = conditionedLeaf(resolved, 'options', options, draft);
    expect(Object.keys((drawn as PrefObject).children)).toEqual(['on']);
  });
});

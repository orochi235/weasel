import { describe, expect, it } from 'vitest';
import type { Path } from '@weasel-js/geom';
import type { DerivedDep } from 'core/scene/types';
import { adapterDerivedPathOf } from './adapterDerivedPath';

describe('adapterDerivedPathOf', () => {
  it("hands a dependency its children, as the scene's derivation does", () => {
    const seen: (readonly (DerivedDep<unknown> | undefined)[] | undefined)[] = [];
    const nodes: Record<string, unknown> = {
      mark: {
        id: 'mark', kind: 'mark', dependsOn: 'children',
        derivePath: (_node: unknown, deps: readonly (DerivedDep<unknown> | undefined)[]): Path | null => {
          seen.push(...deps.map((d) => d?.children));
          return null;
        },
      },
      g: { id: 'g', kind: 'group' },
      leaf: { id: 'leaf', kind: 'shape' },
    };
    const children: Record<string, string[]> = { mark: ['g'], g: ['leaf'] };
    const pathOf = adapterDerivedPathOf({
      getNode: (id) => nodes[id],
      getPose: () => ({}),
      getChildren: (id) => (id === null ? [] : children[id] ?? []),
    });
    pathOf('mark');
    expect(seen[0]?.map((d) => d?.node.id)).toEqual(['leaf']);
  });
});

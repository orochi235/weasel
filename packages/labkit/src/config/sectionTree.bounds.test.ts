import { type PrefLeaf, type PrefNumber, type PrefSection, prefValueAt } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const above = (path: string) => ({
  minAt: (read: (path: string) => unknown) => read(path) as number | undefined,
});
const field = (bound: string) => ({ width: num('Width', above(bound)) });

// Every bound reads a dependency that lands in another section than its own.
const SCHEMA = {
  name: '',
  members: {
    limits: {
      name: 'Limits',
      members: {
        on: { kind: 'boolean', name: 'On', description: '', default: false },
        floor: num('Floor'),
        tucked: num('Tucked', { hidden: true }),
        gated: num('Gated', { showIf: { path: 'on' } }),
      },
    },
    shapes: {
      name: 'Shapes',
      members: {
        stroke: {
          kind: 'object',
          name: 'Stroke',
          description: '',
          default: {},
          children: field('floor'),
        },
        widths: {
          kind: 'list',
          name: 'Widths',
          description: '',
          default: [],
          item: num('W', above('floor')),
        },
        fill: {
          kind: 'union',
          name: 'Fill',
          description: '',
          default: { type: 'a' },
          tag: 'type',
          variants: {
            a: {
              kind: 'object',
              name: 'A',
              description: '',
              default: {},
              children: field('floor'),
            },
          },
        },
        byTucked: num('By tucked', above('tucked')),
        byGated: num('By gated', above('gated')),
        byData: num('By data', above('data.floor.width')),
        bySection: num('By section', above('limits.floor')),
      },
    },
  },
} as unknown as PrefSection;

const config = {
  on: false,
  floor: 30,
  tucked: 20,
  gated: 10,
  data: { floor: { width: 5 } },
  stroke: { width: 40 },
  widths: [40],
  fill: { type: 'a', width: 40 },
  byTucked: 40,
  byGated: 40,
  byData: 40,
  bySection: 40,
};
const tree = sectionTree(resolveConfigSchema(f.prefs(SCHEMA)), config);
const shapes = (tree.group.children.shapes as { children: Record<string, PrefLeaf> }).children;
// The form's reader: the rail's own values, by the rail's paths.
const read = (path: string) => prefValueAt(tree.values, path);
const lowest = (leaf: PrefLeaf | undefined) => (leaf as PrefNumber).minAt?.(read);
const inner = (leaf: PrefLeaf | undefined, ...steps: string[]): PrefLeaf | undefined => {
  let at: unknown = leaf;
  for (const step of steps) at = (at as Record<string, unknown> | undefined)?.[step];
  return at as PrefLeaf | undefined;
};

describe('a bound inside a compound leaf, in the rail', () => {
  it('reads its dependency where the rail draws it, from a field of an object', () => {
    expect(lowest(inner(shapes.stroke, 'children', 'width'))).toBe(30);
  });

  it('from a list’s item', () => {
    expect(lowest(inner(shapes.widths, 'item'))).toBe(30);
  });

  it('from a field of a union’s variant', () => {
    expect(lowest(inner(shapes.fill, 'variants', 'a', 'children', 'width'))).toBe(30);
  });
});

describe('a bound whose dependency the rail draws nothing at', () => {
  it('reads a hidden dependency from the config', () => {
    expect(lowest(shapes.byTucked)).toBe(20);
  });

  it('reads one whose showIf fails from the config', () => {
    expect(lowest(shapes.byGated)).toBe(10);
  });

  it('reads one no leaf describes from the config', () => {
    expect(lowest(shapes.byData)).toBe(5);
  });

  it('reads nothing at a path that only a section’s slug spells', () => {
    expect(lowest(shapes.bySection)).toBeUndefined();
  });
});

describe('a declared override that is itself a split', () => {
  it('names its selector as the rail draws it, leaving a list of names alone', () => {
    const dark = { $by: 'density', $in: { compact: 2, roomy: 8 } };
    const resolved = resolveConfigSchema(
      f.schema({
        mode: f.enum('light', ['light', 'dark']).section('View'),
        density: f.enum('compact', ['compact', 'roomy']).section('View'),
        size: f.number(4).per('mode', { dark }).per('density').section('View'),
        gap: f.number(1).per('mode', ['dark']).section('View'),
      }),
    );
    const { group } = sectionTree(resolved, { mode: 'dark', density: 'roomy', size: 4, gap: 1 });
    const view = (group.children.view as { children: Record<string, PrefLeaf> }).children;
    expect(view.size?.scopes).toEqual([
      {
        selector: 'view.mode',
        overrides: { dark: { $by: 'view.density', $in: { compact: 2, roomy: 8 } } },
      },
      { selector: 'view.density' },
    ]);
    expect(view.gap?.scopes).toEqual([{ selector: 'view.mode', overrides: ['dark'] }]);
  });
});

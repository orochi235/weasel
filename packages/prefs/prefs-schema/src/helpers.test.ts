import { describe, expect, it } from 'vitest';
import { ANGLE_RADIANS } from '@weasel-js/quantity';
import { filterPrefSubtree, flattenPrefValues, nestPrefValues, prefLeafAt, prefLeaves, prefSectionLeaves, prefValueAt, VERSION_RECORD, visiblePrefSubtree } from './index';
import { pref } from './build';
import { assignPrefValueAt } from './internal';
import { prefDisplayBounds } from './index';
import type { PrefGroup } from './index';
import type { PrefLeaf, PrefNumber } from './index';
import { prefUnit, type PrefNumberUnit } from './index';

const SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    canvas: {
      name: 'Canvas',
      children: {
        showGrid: { kind: 'boolean', name: 'Show grid', description: 'Alignment grid.', default: true },
        snapping: {
          name: 'Snapping',
          children: {
            enabled: { kind: 'boolean', name: 'Enabled', description: 'Master toggle.', default: true },
            wrap: {
              name: 'Wrapping',
              children: {
                atEdge: { kind: 'boolean', name: 'Wrap at edge', description: 'Continue from the far side.', default: false },
              },
            },
          },
        },
      },
    },
    io: {
      name: 'Import / Export',
      children: {
        author: { kind: 'string', name: 'Author', description: 'Embedded in exports.', default: '' },
      },
    },
  },
};

const degrees = prefUnit(ANGLE_RADIANS, 'deg', { places: 1, suffix: '°' });

describe('filterPrefSubtree', () => {
  it('finds an alias that shows nothing by the name it is drawn under', () => {
    const lost = { kind: 'alias', of: 'gone', name: '', description: '', default: undefined } as PrefLeaf;
    const schema: PrefGroup = { name: 'S', children: { grid: lost } };
    expect(filterPrefSubtree(schema, 'alias')).toEqual(schema);
  });

  it('keeps only matching leaves and prunes the groups left empty', () => {
    const filtered = filterPrefSubtree(SCHEMA, 'author');
    expect(Object.keys(filtered?.children ?? {})).toEqual(['io']);
  });

  it('matches a leaf on its description as well as its name', () => {
    const filtered = filterPrefSubtree(SCHEMA, 'alignment');
    const canvas = filtered?.children.canvas as PrefGroup;
    expect(Object.keys(canvas.children)).toEqual(['showGrid']);
  });

  it('matches an alias left unnamed on the name and description of the leaf it shows', () => {
    const schema: PrefGroup = {
      name: 'Preferences',
      children: {
        ...SCHEMA.children,
        quick: {
          name: 'Quick',
          children: {
            grid: { kind: 'alias', name: '', description: '', default: undefined, of: 'canvas.showGrid' },
            lost: { kind: 'alias', name: '', description: '', default: undefined, of: 'canvas.gone' },
          },
        },
      },
    };
    const quick = (query: string) => Object.keys((filterPrefSubtree(schema, query)?.children.quick as PrefGroup | undefined)?.children ?? {});
    expect(quick('show grid')).toEqual(['grid']);
    expect(quick('alignment')).toEqual(['grid']);
    expect(quick('author')).toEqual([]);

    const hidden = { ...schema, children: { quick: schema.children.quick! } };
    expect(filterPrefSubtree(hidden, 'alignment')).toBeNull();
    const kept = filterPrefSubtree(hidden, 'alignment', '', SCHEMA);
    expect(Object.keys((kept?.children.quick as PrefGroup).children)).toEqual(['grid']);
  });

  it('keeps every leaf of a group whose own name matches', () => {
    const filtered = filterPrefSubtree(SCHEMA, 'snapping');
    const canvas = filtered?.children.canvas as PrefGroup;
    expect(Object.keys(canvas.children)).toEqual(['snapping']);
    expect(Object.keys((canvas.children.snapping as PrefGroup).children)).toEqual([
      'enabled',
      'wrap',
    ]);
  });

  it('matches a leaf on a tag, and keeps every leaf of a group a tag matches', () => {
    const schema: PrefGroup = {
      name: 'Preferences',
      children: {
        canvas: {
          name: 'Canvas',
          tags: ['workspace'],
          children: {
            grid: { kind: 'boolean', name: 'Show grid', description: '', default: true, tags: ['guides'] },
            ruler: { kind: 'boolean', name: 'Rulers', description: '', default: true },
          },
        },
        quick: {
          name: 'Quick',
          children: { grid: { kind: 'alias', name: 'Grid', description: '', default: undefined, of: 'canvas.grid' } },
        },
      },
    };
    const kept = (query: string) => {
      const out = filterPrefSubtree(schema, query);
      return Object.entries(out?.children ?? {}).flatMap(([k, g]) => Object.keys((g as PrefGroup).children).map((c) => `${k}.${c}`));
    };
    expect(kept('GUIDE')).toEqual(['canvas.grid', 'quick.grid']);
    expect(kept('workspace')).toEqual(['canvas.grid', 'canvas.ruler']);
  });

  it('returns the tree unchanged for an empty or blank query', () => {
    expect(filterPrefSubtree(SCHEMA, '')).toBe(SCHEMA);
    expect(filterPrefSubtree(SCHEMA, '   ')).toBe(SCHEMA);
  });

  it('is null when nothing matches', () => {
    expect(filterPrefSubtree(SCHEMA, 'zzz')).toBeNull();
  });
});

describe('visiblePrefSubtree', () => {
  it('prunes groups whose leaves are all hidden', () => {
    const schema: PrefGroup = {
      name: 'Root',
      children: {
        ghost: {
          name: 'Ghost',
          children: {
            a: { kind: 'boolean', name: 'A', description: '', default: false, hidden: true },
          },
        },
      },
    };
    expect(visiblePrefSubtree(schema, false)).toBeNull();
    expect(visiblePrefSubtree(schema, true)).not.toBeNull();
  });

  it('drops the hidden fields of an object leaf, and the sections they empty, keeping the leaf', () => {
    const shown = { kind: 'number', name: 'Width', description: '', default: 1 } as const;
    const hidden = { kind: 'number', name: 'Miter', description: '', default: 4, hidden: true } as const;
    const stroke = {
      kind: 'object', name: 'Stroke', description: '', default: {},
      children: { width: shown, miter: hidden, more: { name: 'More', members: { dash: hidden } } },
    } as const;
    const schema: PrefGroup = { name: 'Root', children: { stroke, bare: { ...stroke, children: { miter: hidden } } } };
    expect(visiblePrefSubtree(schema, false)).toEqual({
      name: 'Root',
      children: { stroke: { ...stroke, children: { width: shown } }, bare: { ...stroke, children: {} } },
    });
    expect(visiblePrefSubtree(schema, true)?.children.stroke).toBe(stroke);
  });

  it("drops the hidden fields of a union's variants and of a list's or a map's item", () => {
    const shown = { kind: 'number', name: 'Width', description: '', default: 1 } as const;
    const hidden = { kind: 'number', name: 'Miter', description: '', default: 4, hidden: true } as const;
    const fields = { kind: 'object', name: 'Fields', description: '', default: {}, children: { shown, hidden } } as const;
    const curve = { kind: 'union', name: 'Curve', description: '', default: {}, tag: 'type', variants: { linear: fields } } as const;
    const list = { kind: 'list', name: 'Rows', description: '', default: [], item: { ...fields, hidden: true } } as const;
    const map = { kind: 'map', name: 'Named', description: '', default: {}, item: curve } as const;
    const out = visiblePrefSubtree({ name: 'Root', children: { curve, list, map } } as unknown as PrefGroup, false);
    const kept = { ...fields, children: { shown } };
    expect(out?.children).toEqual({
      curve: { ...curve, variants: { linear: kept } },
      list: { ...list, item: { ...kept, hidden: true } },
      map: { ...map, item: { ...curve, variants: { linear: kept } } },
    });
  });
});

describe('prefDisplayBounds', () => {
  it('orders the bounds of a decreasing unit that does not convert at stored 0 or 1', () => {
    const unit: PrefNumberUnit = { toDisplay: (s) => -Math.log(s - 10), fromDisplay: (d) => Math.exp(-d) + 10 };
    const leaf: PrefNumber = { kind: 'number', name: 'L', description: '', default: 50, min: 20, max: 100, endless: 'max', unit };
    const { min, max, endless } = prefDisplayBounds(leaf);
    expect(min).toBeCloseTo(-Math.log(90));
    expect(max).toBeCloseTo(-Math.log(10));
    expect(endless).toBe('min');
  });

  it('reads the direction a step in from a lone bound where nothing else converts', () => {
    const unit: PrefNumberUnit = { toDisplay: (s) => 1 / s, fromDisplay: (d) => 1 / d };
    const leaf = { kind: 'number', name: 'R', description: '', default: undefined, clearable: true, min: 2, endless: 'max', unit } as unknown as PrefNumber;
    expect(prefDisplayBounds(leaf)).toMatchObject({ max: 0.5, endless: 'min' });
    expect(prefDisplayBounds(leaf).min).toBeUndefined();
  });

  describe('the end a lone bound lands on under a decreasing unit', () => {
    const attenuation: PrefNumberUnit = { toDisplay: (s) => -20 * Math.log10(s), fromDisplay: (d) => 10 ** (-d / 20) };
    const reciprocal: PrefNumberUnit = { toDisplay: (s) => 1 / s, fromDisplay: (d) => 1 / d };
    const lone = (unit: PrefNumberUnit, ends: { min?: number; max?: number }, step?: number) =>
      prefDisplayBounds({ kind: 'number', name: 'R', description: '', default: undefined, clearable: true, ...ends, step, unit } as unknown as PrefNumber);

    it.each([undefined, 0.1, 1, 2])('is the other one, at a step of %s', (step) => {
      expect(lone(attenuation, { max: 1 }, step).min).toBeCloseTo(0);
      expect(lone(attenuation, { max: 1 }, step).max).toBeUndefined();
      expect(lone(attenuation, { min: 0.1 }, step).max).toBeCloseTo(20);
      expect(lone(attenuation, { min: 0 }, step)).toMatchObject({ min: undefined, max: Infinity });
      expect(lone(reciprocal, { max: 1 }, step)).toMatchObject({ min: 1, max: undefined });
      expect(lone(reciprocal, { min: 2 }, step)).toMatchObject({ min: undefined, max: 0.5 });
    });
  });

  it('shows a bound a whole number of places stores back to, whatever the offset costs in precision', () => {
    const leaf = (ends: { min?: number; max?: number }, scale: number): PrefNumber =>
      ({ kind: 'number', name: 'N', description: '', default: 0.3, ...ends, unit: { scale, offset: 0.3, places: 2 } });
    expect(prefDisplayBounds(leaf({ max: 0.3001 }, 0.01)).max).toBe(0.01);
    expect(prefDisplayBounds(leaf({ min: 0.2999 }, 0.01)).min).toBe(-0.01);
    expect(prefDisplayBounds(leaf({ max: 0.3001 }, -0.01)).min).toBe(-0.01);
    expect(prefDisplayBounds(leaf({ min: 0.2999 }, -0.01)).max).toBe(0.01);
    expect(prefDisplayBounds(leaf({ max: 0.30009 }, 0.01)).max).toBe(0);
  });

  it('rounds a bound inward however little it passes a shown place', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'N', description: '', default: 2, min: 1.0000000001, max: 5, unit: { scale: 1, places: 0 } };
    expect(prefDisplayBounds(leaf)).toMatchObject({ min: 2, max: 5 });
  });

  it('sorts a unitless leaf\'s stops and holds them to its bounds, as under an identity unit', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'W', description: '', default: 50, min: 0, max: 100, stops: [50, 10, 200] };
    expect(prefDisplayBounds(leaf).stops).toEqual([10, 50, 100]);
    expect(prefDisplayBounds({ ...leaf, unit: { scale: 1 } }).stops).toEqual([10, 50, 100]);
  });

  it('passes a unitless leaf\'s bounds through, defaulting only the step', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'W', description: '', default: 0, min: 2, max: 8 };
    expect(prefDisplayBounds(leaf)).toEqual({ min: 2, max: 8, step: 1 });
  });

  it('keeps a stop within the shown bounds where `places` rounds it past one', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'S', description: '', default: 0.5, min: 0.001, max: 0.999, stops: [0.001, 0.5, 0.999], unit: { scale: 1, places: 2 } };
    expect(prefDisplayBounds(leaf)).toMatchObject({ min: 0.01, max: 0.99, stops: [0.01, 0.5, 0.99] });
  });

  it('converts min and max as points and step as a distance', () => {
    const leaf: PrefNumber = {
      kind: 'number', name: 'R', description: '', default: 0,
      min: 0, max: Math.PI, step: Math.PI / 180, unit: degrees,
    };
    const b = prefDisplayBounds(leaf);
    expect(b.min).toBe(0);
    expect(b.max).toBe(180);
    expect(b.step).toBe(1);
  });

  // An offset unit is why `step` converts as a distance rather than a point:
  // read as a point it would come back as 98 rather than 2.
  it('swaps the ends when the conversion decreases, and keeps step a distance', () => {
    const remaining: PrefNumberUnit = {
      toDisplay: (v) => 100 - v,
      fromDisplay: (v) => 100 - v,
    };
    const leaf: PrefNumber = {
      kind: 'number', name: 'D', description: '', default: 0,
      min: 0, max: 10, step: 2, unit: remaining,
    };
    expect(prefDisplayBounds(leaf)).toEqual({ min: 90, max: 100, step: 2 });
    expect(prefDisplayBounds({ ...leaf, stops: [0, 4] }).stops).toEqual([96, 100]);
  });

  it('swaps a lone bound to the other end when the conversion decreases, as it swaps endless', () => {
    const remaining: PrefNumberUnit = { toDisplay: (v) => 100 - v, fromDisplay: (v) => 100 - v };
    const leaf: PrefNumber = { kind: 'number', name: 'D', description: '', default: 0, min: 0, endless: 'max', unit: remaining };
    expect(prefDisplayBounds(leaf)).toEqual({ max: 100, step: 1, endless: 'min' });
    expect(prefDisplayBounds({ ...leaf, min: undefined, max: 10, endless: undefined })).toEqual({ min: 90, step: 1 });
  });

  it('reads a decreasing unit as decreasing when its places round a unit step to zero', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'N', description: '', default: 0, min: 0, max: 5000, endless: 'max', unit: { scale: -1000, places: 0 } };
    expect(prefDisplayBounds(leaf)).toMatchObject({ min: -5, max: 0, endless: 'min' });
  });

  it('widens a step to the smallest one the shown places can display, never below the declared step', () => {
    const num = (step: number, unit: PrefNumber['unit']): PrefNumber => ({ kind: 'number', name: 'N', description: '', default: 0, step, unit });
    const cm = { scale: 10, suffix: 'cm', places: 0 };
    expect(prefDisplayBounds(num(1, cm)).step).toBe(1);
    expect(prefDisplayBounds(num(2, cm)).step).toBe(1);
    expect(prefDisplayBounds(num(0.5, { scale: 96, suffix: 'in', places: 2 })).step).toBe(0.01);
    expect(prefDisplayBounds(num(0.15, { scale: 1, places: 1 })).step).toBe(0.2);
    expect(prefDisplayBounds(num(1.1, { scale: 1, places: 1 })).step).toBe(1.1);
    expect(prefDisplayBounds(num(1, { scale: 3 })).step).toBeCloseTo(1 / 3, 12);
    expect(prefDisplayBounds(num(0.1, { scale: 1, offset: 1_000_000_000, places: 2 })).step).toBe(0.1);
  });

  it('rounds a bound inward under places, so no shown bound stores past the stored one', () => {
    const num = (min: number, max: number, unit: PrefNumber['unit']): PrefNumber => ({ kind: 'number', name: 'N', description: '', default: 1, min, max, unit });
    expect(prefDisplayBounds(num(0.5, 99.6, { scale: 10, suffix: 'cm', places: 0 }))).toMatchObject({ min: 1, max: 9 });
    expect(prefDisplayBounds(num(0.5, 99.6, { scale: 1, places: 0 }))).toMatchObject({ min: 1, max: 99 });
    expect(prefDisplayBounds(num(0.5, 99.6, { scale: -1, places: 0 }))).toMatchObject({ min: -99, max: -1 });
    expect(prefDisplayBounds(num(1.1, 1.3, { scale: 1, places: 1 }))).toMatchObject({ min: 1.1, max: 1.3 });
    expect(prefDisplayBounds(num(0.2, 0.4, { scale: 1, places: 0 }))).toMatchObject({ min: 0.2, max: 0.4 });
  });

  it("measures a nonlinear unit's step where the leaf sits, never as a distance from a stored 0", () => {
    const db: PrefNumberUnit = { toDisplay: (s) => 20 * Math.log10(s), fromDisplay: (d) => 10 ** (d / 20) };
    const leaf: PrefNumber = { kind: 'number', name: 'G', description: '', default: 1, min: 0, max: 10, step: 0.1, unit: db };
    expect(prefDisplayBounds(leaf).step).toBeCloseTo(20 * Math.log10(1.1), 12);
    expect(prefDisplayBounds({ ...leaf, clearable: true, default: undefined, min: 1 }).step).toBeCloseTo(20 * Math.log10(1.1), 12);
    expect(prefDisplayBounds({ ...leaf, clearable: true, default: undefined, min: undefined, max: undefined }).step).toBe(0.1);
  });

  it('carries stops through unchanged without a unit', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'S', description: '', default: 0, min: -1, max: 1, stops: [0] };
    expect(prefDisplayBounds(leaf)).toEqual({ min: -1, max: 1, step: 1, stops: [0] });
  });

  it('leaves an omitted bound omitted', () => {
    const leaf: PrefNumber = {
      kind: 'number', name: 'R', description: '', default: 0, unit: degrees,
    };
    expect(prefDisplayBounds(leaf)).toEqual({ min: undefined, max: undefined, step: 1 });
  });
});

const TREE_SCHEMA: PrefGroup = {
  name: 'Test',
  children: {
    a: { kind: 'number', name: 'A', description: '', default: 1 },
    g: {
      name: 'G',
      children: {
        b: { kind: 'boolean', name: 'B', description: '', default: false },
        o: {
          kind: 'object',
          name: 'O',
          description: '',
          default: {},
          children: { x: { kind: 'number', name: 'X', description: '', default: 0 } },
        },
      },
    },
  },
};

describe('prefLeaves', () => {
  it('maps each leaf path to its leaf, stopping at object leaves', () => {
    expect([...prefLeaves(TREE_SCHEMA).keys()]).toEqual(['a', 'g.b', 'g.o']);
  });

  it('rejects a key containing a dot', () => {
    const leaf = { kind: 'boolean', name: 'L', description: '', default: true } as const;
    expect(() => prefLeaves({ name: 'T', children: { 'a.b': leaf } })).toThrow(
      '[prefs] schema key "a.b" contains "."; group keys are path segments',
    );
  });

  it('rejects an empty key, which would give a leaf under it the path of one beside it', () => {
    const leaf = { kind: 'boolean', name: 'L', description: '', default: true } as const;
    expect(() => prefLeaves({ name: 'T', children: { enabled: leaf, '': { name: 'G', children: { enabled: leaf } } } })).toThrow(
      '[prefs] schema key "" is empty; group keys are path segments, and an empty one names the root',
    );
  });

  it('rejects an integer key, which object key order cannot place, and keeps one that only looks like it', () => {
    const leaf = { kind: 'boolean', name: 'L', description: '', default: true } as const;
    expect(() => prefLeaves({ name: 'T', children: { g: { name: 'G', children: { b: leaf, '12': leaf } } } })).toThrow(
      '[prefs] schema key "12" is an integer; object key order cannot place it among its siblings',
    );
    expect([...prefLeaves({ name: 'T', children: { '01': leaf, '-1': leaf, '4294967295': leaf } }).keys()]).toEqual(['01', '-1', '4294967295']);
  });

  it('rejects a leaf, field, or section member keyed like a section path', () => {
    const leaf = { kind: 'boolean', name: 'L', description: '', default: true } as const;
    const message = "[prefs] schema key \"#look\" starts with \"#\", which marks a section's path";
    expect(() => prefLeaves({ name: 'T', children: { '#look': leaf } })).toThrow(message);
    const object = { kind: 'object', name: 'O', description: '', default: {}, children: { edge: { name: 'E', members: { '#look': leaf } } } } as PrefLeaf;
    expect(() => prefLeaves({ name: 'T', children: { o: object } })).toThrow(message);
    expect(() => prefSectionLeaves({ look: { name: 'Look', members: { '#look': leaf } } })).toThrow(message);
    expect(prefSectionLeaves({ '#look': { name: 'Look', members: { look: leaf } } })).toEqual([['look', leaf]]);
  });

  it('rejects a top-level key named like the version record', () => {
    const leaf = { kind: 'boolean', name: 'L', description: '', default: true } as const;
    expect(() => prefLeaves({ name: 'T', children: { [VERSION_RECORD]: leaf } })).toThrow(
      '[prefs] schema key "$version" is reserved',
    );
    expect(() =>
      prefLeaves({ name: 'T', children: { g: { name: 'G', children: { [VERSION_RECORD]: leaf } } } }),
    ).not.toThrow();
  });
});

describe('two leaves of one section that share a key', () => {
  const leaf = (on: boolean): PrefLeaf => ({ kind: 'boolean', name: 'Visible', description: '', default: on });
  const members = { fill: { name: 'Fill', members: { visible: leaf(true) } }, stroke: { name: 'Stroke', members: { visible: leaf(false) } } };
  const message = 'share the key "visible"';

  it('throw where the section is flattened or read, and where a store would open on them', () => {
    expect(() => prefSectionLeaves(members)).toThrow(message);
    expect(() => prefLeafAt({ name: 'Rect', members }, 'visible')).toThrow(message);
    const shape = { kind: 'object', name: 'Shape', description: '', default: {}, children: members } as PrefLeaf;
    expect(() => prefLeaves({ name: 'T', children: { shape } })).toThrow(message);
  });
});

describe('flattenPrefValues', () => {
  it('lists each leaf present in the tree as a path and value, skipping absent ones', () => {
    expect(flattenPrefValues(TREE_SCHEMA, { a: 2, g: { o: { x: 3 } }, stray: 9 })).toEqual([
      ['a', 2],
      ['g.o', { x: 3 }],
    ]);
  });

  it('skips a value left at the path of a leaf that holds none', () => {
    const schema: PrefGroup = { name: 'T', children: { grid: { kind: 'alias', name: '', description: '', default: undefined, of: 'view.grid' } } };
    expect(flattenPrefValues(schema, { grid: true })).toEqual([]);
  });
});

describe('paths through names every object inherits', () => {
  it('reads nothing a tree does not hold itself', () => {
    expect(prefValueAt({}, 'toString')).toBeUndefined();
    expect(prefValueAt({ a: {} }, 'a.constructor.name')).toBeUndefined();
    const leaf = { kind: 'boolean', name: 'On', description: '', default: true } as const;
    const schema: PrefGroup = { name: 'T', children: { constructor: leaf, valueOf: leaf } };
    expect(flattenPrefValues(schema, { valueOf: false })).toEqual([['valueOf', false]]);
  });

  it('assigns into the tree and nowhere else', () => {
    const tree: Record<string, unknown> = {};
    assignPrefValueAt(tree, 'constructor.probe', 1);
    assignPrefValueAt(tree, '__proto__.probe', 2);
    expect((Object as unknown as Record<string, unknown>).probe).toBeUndefined();
    expect(({} as Record<string, unknown>).probe).toBeUndefined();
    expect(Object.getPrototypeOf(tree)).toBe(Object.prototype);
    expect(prefValueAt(tree, 'constructor.probe')).toBe(1);
    expect(prefValueAt(tree, '__proto__.probe')).toBe(2);
  });

  it('nests a deeper path through a shorter one holding a scalar, the later write winning', () => {
    expect(nestPrefValues({ a: 5, 'a.b': 1 })).toEqual({ a: { b: 1 } });
    expect(nestPrefValues({ 'a.b': 1, a: 5 })).toEqual({ a: 5 });
  });

  it('writes a path under a value it was given in a copy, leaving that value as it was', () => {
    const saved = Object.freeze({ zoom: 1 });
    expect(nestPrefValues({ panel: saved, 'panel.zoom': 2 })).toEqual({ panel: { zoom: 2 } });
    expect(saved).toEqual({ zoom: 1 });
  });

  it('copies a list it writes into as a list', () => {
    const stops = Object.freeze([10, 20]);
    expect(nestPrefValues({ stops, 'stops.1': 30 })).toEqual({ stops: [10, 30] });
    expect(stops).toEqual([10, 20]);
  });

  it('nests dotted values into a tree of their own, through any key', () => {
    const tree = nestPrefValues({ 'a.b': 1, 'a.c': 2, '__proto__.probe': 3, 'constructor.prototype.probe': 4 });
    expect((Object as unknown as Record<string, unknown>).probe).toBeUndefined();
    expect(({} as Record<string, unknown>).probe).toBeUndefined();
    expect(Object.getPrototypeOf(tree)).toBe(Object.prototype);
    expect(prefValueAt(tree, 'a.b')).toBe(1);
    expect(prefValueAt(tree, 'a.c')).toBe(2);
    expect(prefValueAt(tree, '__proto__.probe')).toBe(3);
    expect(prefValueAt(tree, 'constructor.prototype.probe')).toBe(4);
  });
});

it('fills builder defaults when optional options are undefined', () => {
  expect(pref.number('Size', 4, { description: undefined }).description).toBe('');
  expect(pref.label('Help', { description: undefined }).description).toBe('');
  expect(pref.ramp('Colors', 'warm', { warm: ['#f00', '#ff0'] }, { control: undefined }).control).toBe('select');
});

it('clamps stops in stored space before converting them', () => {
  for (const sign of [1, -1]) {
    const unit = { toDisplay: (s: number) => sign * Math.log(s - 10), fromDisplay: (s: number) => Math.exp(sign * s) + 10 };
    const leaf = pref.number('Level', 30, { unit, stops: [0, 30], max: 100 });
    expect(prefDisplayBounds({ ...leaf, min: 20 }).stops).toEqual([unit.toDisplay(20), unit.toDisplay(30)].sort((a, b) => a - b));
    expect(prefDisplayBounds(leaf).stops).toEqual([unit.toDisplay(30)]);
  }
});

it('measures a nonlinear step inward at the upper bound', () => {
  const unit = { toDisplay: Math.sqrt, fromDisplay: (v: number) => v * v };
  const leaf = pref.number('Level', 1, { unit, min: 0, max: 1, step: 0.1 });
  expect(prefDisplayBounds(leaf).step).toBeCloseTo(1 - Math.sqrt(0.9), 12);
  expect(prefDisplayBounds({ ...leaf, default: 0.5 }).step).toBeCloseTo(Math.sqrt(0.6) - Math.sqrt(0.5), 12);
});

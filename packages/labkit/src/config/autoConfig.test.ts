import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { settingsConfig, settingsJson } from '../chrome/trialActions';
import type { TrialChromeContext } from '../chrome/types';
import { AUTO } from './auto';
import { resolveAutoConfig, startAutoPathsOf } from './autoConfig';
import { f } from './builder';
import { applyConfigWrite } from './configWrite';
import { withOverValues } from './over';
import { resolveConfigSchema } from './resolve';
import type { ConfigShape } from './types';

const schema = f.schema({
  width: f.number(432),
  gap: f.number(12).auto((c) => (c.width as number) / 24),
  cols: f.number(3).initial(AUTO),
  grid: f.group({ size: f.number(8).auto(() => 99) }),
});
const resolved = resolveConfigSchema(schema);
const raw = { width: 432, gap: 12, cols: 3, grid: { size: 8 } };

describe('startAutoPathsOf', () => {
  it('lists the dotted paths a schema starts auto', () => {
    expect(startAutoPathsOf(resolved)).toEqual(['cols']);
  });

  it('reaches leaves nested under a group', () => {
    const nested = resolveConfigSchema(
      f.schema({ grid: f.group({ size: f.number(8).initial(AUTO) }) }),
    );
    expect(startAutoPathsOf(nested)).toEqual(['grid.size']);
  });
});

describe('resolveAutoConfig', () => {
  it('leaves a config with nothing auto exactly as it was', () => {
    expect(resolveAutoConfig(resolved, raw, new Set())).toEqual(raw);
  });

  it('replaces an auto path that has a resolver with the computed value', () => {
    const out = resolveAutoConfig(resolved, raw, new Set(['gap']));
    expect(out.gap).toBe(18);
    expect(out.width).toBe(432);
  });

  it('gives an auto path its declared auto value where no resolver computes it, and the resolver where one does', () => {
    const withValue = (key: string) => {
      const group = { ...resolved.group, children: { ...resolved.group.children } };
      const leaf = group.children[key] as { auto?: object };
      group.children[key] = { ...leaf, auto: { ...leaf.auto, value: 5 } } as never;
      return { ...resolved, group };
    };
    expect(resolveAutoConfig(withValue('cols'), raw, new Set(['cols'])).cols).toBe(5);
    expect(resolveAutoConfig(withValue('gap'), raw, new Set(['gap'])).gap).toBe(18);
  });

  it('deletes an auto path that has no resolver', () => {
    const out = resolveAutoConfig(resolved, raw, new Set(['cols'])) as Record<string, unknown>;
    expect('cols' in out).toBe(false);
  });

  it('resolves a leaf nested under a group', () => {
    const out = resolveAutoConfig(resolved, raw, new Set(['grid.size'])) as {
      grid: { size: number };
    };
    expect(out.grid.size).toBe(99);
  });

  it('lets one resolver read another auto path, already resolved', () => {
    const chained = resolveConfigSchema(
      f.schema({
        a: f.number(1).auto(() => 10),
        b: f.number(2).auto((c) => (c.a as number) * 3),
      }),
    );
    const out = resolveAutoConfig(chained, { a: 1, b: 2 }, new Set(['a', 'b'])) as {
      a: number;
      b: number;
    };
    expect(out).toEqual({ a: 10, b: 30 });
  });

  it('resolves a dependency declared after its dependent', () => {
    const backward = resolveConfigSchema(
      f.schema({
        b: f.number(2).auto((c) => (c.a as number) * 3),
        a: f.number(1).auto(() => 10),
      }),
    );
    const out = resolveAutoConfig(backward, { a: 1, b: 2 }, new Set(['a', 'b'])) as {
      a: number;
      b: number;
    };
    expect(out).toEqual({ a: 10, b: 30 });
  });

  it('resolves a nested auto path a resolver reads, declared after it', () => {
    const nested = resolveConfigSchema(
      f.schema({
        gap: f.number(0).auto((c) => (c.grid as { size: number }).size / 2),
        grid: f.group({ size: f.number(8).auto(() => 20) }),
      }),
    );
    const out = resolveAutoConfig(
      nested,
      { gap: 0, grid: { size: 8 } },
      new Set(['gap', 'grid.size']),
    );
    expect(out).toEqual({ gap: 10, grid: { size: 20 } });
  });

  it('throws naming the path when nested resolvers cycle', () => {
    const cyclic = resolveConfigSchema(
      f.schema({
        a: f.number(1).auto((c) => (c.grid as { b: number }).b + 1),
        grid: f.group({ b: f.number(2).auto((c) => (c.a as number) + 1) }),
      }),
    );
    expect(() =>
      resolveAutoConfig(cyclic, { a: 1, grid: { b: 2 } }, new Set(['a', 'grid.b'])),
    ).toThrow(/cycle at "a"/);
  });

  it('throws naming the path when resolvers cycle', () => {
    const cyclic = resolveConfigSchema(
      f.schema({
        a: f.number(1).auto((c) => (c.b as number) + 1),
        b: f.number(2).auto((c) => (c.a as number) + 1),
      }),
    );
    expect(() => resolveAutoConfig(cyclic, { a: 1, b: 2 }, new Set(['a', 'b']))).toThrow(/cycle/i);
    expect(() => resolveAutoConfig(cyclic, { a: 1, b: 2 }, new Set(['a', 'b']))).toThrow(/"a"/);
  });

  it('hands a resolver reading its own path nothing there, as `in` says', () => {
    const selfish = resolveConfigSchema(
      f.schema({
        a: f.number(1).auto((c) => ('a' in c ? 0 : ((c.a as number | undefined) ?? 10))),
        grid: f.group({ b: f.number(1).auto((c) => ((c.grid as { b?: number }).b ?? 0) + 5) }),
      }),
    );
    expect(resolveAutoConfig(selfish, { a: 1, grid: { b: 1 } }, new Set(['a', 'grid.b']))).toEqual({
      a: 10,
      grid: { b: 5 },
    });
  });

  it('ignores an auto path the schema does not have', () => {
    expect(resolveAutoConfig(resolved, raw, new Set(['gone']))).toEqual(raw);
  });

  it('does not mutate the config it was given', () => {
    const before = structuredClone(raw);
    resolveAutoConfig(resolved, raw, new Set(['gap', 'grid.size']));
    expect(raw).toEqual(before);
  });

  it('forces an auto key a resolver enumerates or tests with `in`, whatever order they were declared in', () => {
    const order = resolveConfigSchema(
      f.schema({
        a: f
          .number(0)
          .auto((c) => ('b' in c ? 1 : 0) + Object.keys(c).filter((k) => k === 'b').length),
        b: f.number(0).auto(() => 7),
      }),
    );
    expect(resolveAutoConfig(order, { a: 0, b: 0 }, new Set(['a', 'b']))).toEqual({ a: 2, b: 7 });
  });

  it('hands a resolver a config it can enumerate when the config given was frozen', () => {
    const frozen = resolveConfigSchema(
      f.schema({
        m: f.number(0).auto((c) => (c.n as number) + Object.keys({ ...c }).length),
        n: f.number(0).auto(() => 5),
      }),
    );
    expect(resolveAutoConfig(frozen, Object.freeze({}), new Set(['n', 'm']))).toEqual({
      m: 6,
      n: 5,
    });
  });
});

describe('the config a resolver reads', () => {
  const both = <T>(build: (order: 'ab' | 'ba') => T) => [build('ab'), build('ba')];

  it('answers `in` from the schema, so presence checks give one result in either order', () => {
    const [ab, ba] = both((order) => {
      const a = f.number(0).auto((c) => ('b' in c ? 10 : 1));
      const b = f.number(0).auto((c) => ('a' in c ? 20 : 2));
      return resolveConfigSchema(f.schema(order === 'ab' ? { a, b } : { b, a }));
    });
    for (const r of [ab, ba])
      expect(resolveAutoConfig(r, {}, new Set(['a', 'b']))).toEqual({ a: 10, b: 20 });
  });

  it('reaches a nested auto value when the stored config has no group for it, in either order', () => {
    for (const r of both((order) => {
      const count = f.number(0).auto((c) => (c.grid as { size: number } | undefined)?.size ?? 1);
      const grid = f.group({ size: f.number(0).auto(() => 8) });
      return resolveConfigSchema(f.schema(order === 'ab' ? { count, grid } : { grid, count }));
    }))
      expect(resolveAutoConfig(r, {}, new Set(['count', 'grid.size']))).toEqual({
        count: 8,
        grid: { size: 8 },
      });
  });

  it('can be cloned, spread and serialized, with the auto values it holds', () => {
    let seen: unknown;
    const r = resolveConfigSchema(
      f.schema({
        copy: f.number(0).auto((c) => {
          seen = [structuredClone(c.grid), { ...(c.grid as object) }, JSON.stringify(c)];
          return 1;
        }),
        grid: f.group({ size: f.number(0).auto(() => 8), gap: f.number(2) }),
      }),
    );
    resolveAutoConfig(r, { grid: { gap: 2 } }, new Set(['copy', 'grid.size']));
    expect(seen).toEqual([{ gap: 2, size: 8 }, { gap: 2, size: 8 }, '{"grid":{"gap":2,"size":8}}']);
  });

  it('inherits nothing: a setting it does not hold is absent, `constructor` included', () => {
    const r = resolveConfigSchema(
      f.schema({
        constructor: f.number(0).auto().initial(AUTO),
        pick: f
          .number(0)
          .auto((c) => (c.constructor === undefined && !('constructor' in c) ? 1 : 2)),
      }),
    );
    expect(resolveAutoConfig(r, {}, new Set(['constructor', 'pick']))).toEqual({ pick: 1 });
  });

  it('names the cycle a spread closes, in either order', () => {
    for (const r of both((order) => {
      const a = f.number(0).auto((c) => Number({ ...c }.fallback));
      const b = f.number(0).auto((c) => Number(c.a));
      const fallback = f.number(3);
      return resolveConfigSchema(
        f.schema(order === 'ab' ? { a, b, fallback } : { b, a, fallback }),
      );
    }))
      expect(() => resolveAutoConfig(r, { fallback: 3 }, new Set(['a', 'b']))).toThrow(/cycle/);
  });
});

describe('applyConfigWrite', () => {
  const schema = resolveConfigSchema(
    f.schema({
      grid: f.group({ size: f.number(8).auto(), gap: f.number(2).auto() }),
      at: f.object({ x: f.number(1), y: f.number(1) }).auto(),
      count: f.number(5),
    }),
    [],
  );

  it('unpins a leaf holding an object when `AUTO` is written at it', () => {
    const config = { at: { x: 4 } };
    const next = applyConfigWrite(schema, config, ['grid.gap'], 'at', AUTO);
    expect(next.autoPaths).toEqual(['grid.gap', 'at']);
    expect(next.config).toBe(config);
  });

  it('leaves the leaves under a group auto when a record holds `AUTO` at the group', () => {
    const config = { grid: { size: 8, gap: 2 }, at: { x: 4 } };
    const next = applyConfigWrite(schema, config, ['grid.size', 'at'], '', {
      grid: AUTO,
      at: { x: 5 },
    });
    expect(next.autoPaths).toEqual(['grid.size']);
    expect(next.config).toEqual({ grid: { size: 8, gap: 2 }, at: { x: 5 } });
  });

  it('leaves the leaves under a group auto when `AUTO` is written at the group itself', () => {
    const config = { grid: { size: 8, gap: 2 } };
    const next = applyConfigWrite(schema, config, ['grid.size'], 'grid', AUTO);
    expect(next.autoPaths).toEqual(['grid.size']);
    expect(next.config).toBe(config);
  });

  it('leaves the auto set alone when `AUTO` is written at a group with nothing under it auto', () => {
    const config = { grid: { size: 8, gap: 2 } };
    const next = applyConfigWrite(schema, config, [], 'grid', AUTO);
    expect(next.autoPaths).toEqual([]);
    expect(next.config).toBe(config);
  });

  it('unpins the leaves a group value holds `AUTO` at, and pins the rest', () => {
    const config = { grid: { size: 8, gap: 2 } };
    const next = applyConfigWrite(schema, config, ['grid.gap'], 'grid', { size: AUTO, gap: 3 });
    expect(next.autoPaths).toEqual(['grid.size']);
    expect(next.config).toEqual({ grid: { size: 8, gap: 3 } });
  });

  it('adds a leaf that never opted into auto to nothing, and leaves its value alone', () => {
    const config = { count: 5 };
    const next = applyConfigWrite(schema, config, [], 'count', AUTO);
    expect(next.autoPaths).toEqual([]);
    expect(next.config).toBe(config);
  });

  it('adds an object’s field to nothing, and leaves the object auto', () => {
    const config = { at: { x: 4, y: 4 } };
    const next = applyConfigWrite(schema, config, ['at'], 'at.x', AUTO);
    expect(next.autoPaths).toEqual(['at']);
    expect(next.config).toBe(config);
  });

  it('pins an auto object a field is written into, its other fields at what it read while auto', () => {
    const resolving = resolveConfigSchema(
      f.schema({ at: f.object({ x: f.number(1), y: f.number(1) }).auto(() => ({ x: 8, y: 9 })) }),
    );
    const next = applyConfigWrite(resolving, { at: { x: 1, y: 1 } }, ['at'], 'at.x', 12);
    expect(next.autoPaths).toEqual([]);
    expect(next.config).toEqual({ at: { x: 12, y: 9 } });
    expect(resolveAutoConfig(resolving, next.config, new Set(next.autoPaths))).toEqual({
      at: { x: 12, y: 9 },
    });
  });

  it('pins an auto object a field is written into over its raw value where nothing computes it', () => {
    const next = applyConfigWrite(schema, { at: { x: 1, y: 2 } }, ['at'], 'at.x', 12);
    expect(next.autoPaths).toEqual([]);
    expect(next.config).toEqual({ at: { x: 12, y: 2 } });
  });

  it('pins an auto ancestor with no schema too', () => {
    const next = applyConfigWrite(undefined, { at: { x: 1 } }, ['at'], 'at.x', 12);
    expect(next.autoPaths).toEqual([]);
    expect(next.config).toEqual({ at: { x: 12 } });
  });

  it('writes a cyclic record rather than walking it without end', () => {
    const ring: Record<string, unknown> = { n: 1 };
    ring.self = ring;
    const next = applyConfigWrite(undefined, {}, [], 'ring', ring);
    expect((next.config as { ring: unknown }).ring).toBe(ring);
  });
});

describe('a resolver on a schema drawn over another', () => {
  const over: PrefGroup = {
    name: 'Preferences',
    children: {
      compact: { kind: 'boolean', name: 'Compact', description: '', default: false } as PrefLeaf,
      view: {
        name: 'View',
        children: {
          dense: { kind: 'boolean', name: 'Dense', description: '', default: false } as PrefLeaf,
        },
      },
    },
  };
  const drawn = resolveConfigSchema(
    f.schema(
      {
        compact: f.alias('compact'),
        spacing: f
          .number(30)
          .auto((c) =>
            c.compact === true || 'compact' in c || Object.keys(c).length > 0 ? 12 : 24,
          ),
      },
      { over },
    ),
  );
  const config = { spacing: AUTO };
  const auto = new Set(['spacing']);
  const overValues = { compact: true, view: { dense: true } };

  it('reads the trial’s own config whoever hands it the lab’s values, and keeps them in what it returns', () => {
    const instrument = resolveAutoConfig(drawn, config, auto) as Record<string, unknown>;
    const merged = withOverValues(config, overValues, over);
    const panel = resolveAutoConfig(drawn, merged, auto);
    expect(instrument.spacing).toBe(24);
    expect(panel.spacing).toBe(24);
    expect(panel.compact).toBe(true);
    expect(panel.view).toEqual({ dense: true });
  });

  it('agrees with the instrument, the Settings panel and Copy settings', () => {
    const ctx = {
      configSchema: drawn,
      config,
      auto,
      overValues,
    } as unknown as TrialChromeContext;
    const copied = JSON.parse(settingsJson(ctx)) as Record<string, unknown>;
    const panel = resolveAutoConfig(drawn, settingsConfig(ctx), auto);
    expect(copied.spacing).toBe(24);
    expect(copied.compact).toBe(true);
    expect(panel.spacing).toBe(copied.spacing);
  });
});

describe('a resolver enumerating its config', () => {
  const pickFirst = (c: Record<string, unknown>): string => Object.keys(c)[0] ?? 'none';
  const dims = {
    width: f.number(10).auto((c) => (c.height as number) * 2),
    height: f.number(10).auto(() => 5),
  };
  const first = resolveConfigSchema(f.schema({ pick: f.string('').auto(pickFirst), ...dims }));
  const last = resolveConfigSchema(f.schema({ ...dims, pick: f.string('').auto(pickFirst) }));
  const auto = new Set(['pick', 'width', 'height']);

  it.each([
    ['none of them stored', {}],
    ['all of them stored', { pick: '', width: 10, height: 10 }],
    ['all stored, in another order', { height: 10, pick: '', width: 10 }],
  ])('sees one key order whichever leaf the schema declares first, with %s', (_, config) => {
    const a = resolveAutoConfig(first, config, auto) as { pick: string };
    const b = resolveAutoConfig(last, config, auto) as { pick: string };
    expect(a.pick).toBe(b.pick);
  });
});

describe('what a resolver reads of a config drawn over another schema', () => {
  const leaf = (kind: string, d: unknown): PrefLeaf =>
    ({ kind, name: kind, description: '', default: d }) as PrefLeaf;
  const object = (children: Record<string, PrefLeaf>): PrefLeaf =>
    ({ ...leaf('object', {}), children }) as PrefLeaf;
  const ring: Record<string, unknown> = { n: 3 };
  ring.self = ring;
  const whole = (c: Record<string, unknown>): string => JSON.stringify(c);

  it.each<
    [
      string,
      PrefGroup | PrefSection,
      ConfigShape,
      Record<string, unknown>,
      Record<string, unknown>,
      (c: Record<string, unknown>) => string,
      string,
    ]
  >([
    [
      'a group',
      { name: '', children: { view: { name: '', children: { dense: leaf('boolean', false) } } } },
      {},
      {},
      { view: { dense: true } },
      whole,
      '{}',
    ],
    [
      'a section keyed by a whole path',
      { name: '', members: { 'view.dense': leaf('boolean', false) } },
      {},
      {},
      { view: { dense: true } },
      whole,
      '{}',
    ],
    [
      'a group holding a field of the trial’s object',
      { name: '', children: { style: { name: '', children: { width: leaf('number', 1) } } } },
      { style: f.object({ width: f.number(4) }) },
      { style: { width: 4 } },
      { style: { width: 9 } },
      whole,
      '{"style":{"width":4}}',
    ],
    [
      'an object sharing the trial’s, with fields on each side',
      {
        name: '',
        children: { style: object({ width: leaf('number', 1), color: leaf('color', '#000') }) },
      },
      { style: f.object({ width: f.number(4), gap: f.number(2) }) },
      { style: { width: 4, gap: 2 } },
      { style: { width: 9, color: '#f00' } },
      whole,
      '{"style":{"width":4,"gap":2}}',
    ],
    [
      'a config holding a ring',
      { name: '', children: { view: { name: '', children: { dense: leaf('boolean', false) } } } },
      {},
      { ring },
      { view: { dense: true } },
      (c) => `${(c.ring as { n: number }).n}:${Object.keys(c).join(',')}`,
      '3:ring',
    ],
  ])(
    'in the panel and the instrument alike, over %s',
    (_, over, nodes, config, values, read, want) => {
      const drawn = resolveConfigSchema(
        f.schema({ ...nodes, seen: f.string('').auto(read) }, { over }),
      );
      const auto = new Set(['seen']);
      const instrument = resolveAutoConfig(drawn, config, auto) as { seen: string };
      const panel = resolveAutoConfig(drawn, withOverValues(config, values, over), auto) as {
        seen: string;
      };
      expect(instrument.seen).toBe(want);
      expect(panel.seen).toBe(want);
    },
  );
});

describe('applyConfigWrite, with sentinels nested in what it writes', () => {
  const schema = resolveConfigSchema(
    f.schema({
      style: f
        .object({ offset: f.object({ x: f.number(1), y: f.number(1) }) })
        .auto(() => ({ offset: { x: 8, y: 9 } })),
      camera: f.object({ position: f.object({ x: f.number(1), y: f.number(2) }) }).auto(),
      group: f.group({ size: f.number(4) }),
      list: f.list([1, 2], f.number(0)),
    }),
    [],
  );

  it('pins an object a field record is written into, an ignored field at what it showed', () => {
    const config = { style: { offset: { x: 1, y: 1 } } };
    const next = applyConfigWrite(schema, config, ['style'], 'style.offset', { x: 12, y: AUTO });
    expect(next.autoPaths).toEqual([]);
    expect(next.config).toEqual({ style: { offset: { x: 12, y: 9 } } });
  });

  it('seeds the object from what the trial shows, where it is given', () => {
    const config = { style: { offset: { x: 1, y: 1 } } };
    const shown = { style: { offset: { x: 5, y: 6 } } };
    const next = applyConfigWrite(schema, config, ['style'], 'style.x', 3, shown);
    expect(next.config).toEqual({ style: { offset: { x: 5, y: 6 }, x: 3 } });
    const field = applyConfigWrite(schema, config, ['style'], 'style.offset.x', 12, shown);
    expect(field.config).toEqual({ style: { offset: { x: 12, y: 6 } } });
  });

  it('leaves an auto object alone where all it is written is ignored sentinels', () => {
    const config = { camera: { position: { x: 1, y: 2 } } };
    for (const [path, value] of [
      ['camera.position', { x: AUTO }],
      ['camera', { position: { x: AUTO } }],
      ['camera', { x: AUTO }],
    ] as const) {
      const next = applyConfigWrite(schema, config, ['camera'], path, value);
      expect(next.autoPaths).toEqual(['camera']);
      expect(next.config).toBe(config);
    }
  });

  it('keeps a field it does not hold absent', () => {
    const next = applyConfigWrite(schema, { group: { size: 4 } }, [], 'group', {
      size: 8,
      legacy: AUTO,
    });
    expect(next.config).toStrictEqual({ group: { size: 8 } });
    expect(Object.hasOwn((next.config as { group: object }).group, 'legacy')).toBe(false);
  });

  it('reads an entry of a list as the entry held at its index, leaving out one with none', () => {
    const config = { list: [1, 2] };
    expect(applyConfigWrite(schema, config, [], 'list', [AUTO, 12]).config).toEqual({
      list: [1, 12],
    });
    expect(applyConfigWrite(schema, config, [], 'list', [5, 6, AUTO]).config).toEqual({
      list: [5, 6],
    });
    expect(applyConfigWrite(schema, config, [], 'list', [AUTO]).config).toBe(config);
  });
});

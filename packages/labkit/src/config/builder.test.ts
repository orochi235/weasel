import {
  type PrefFunctionUnit,
  type PrefLeaf,
  type PrefNumberUnit,
  type PrefUnion,
  prefVariantOf,
  repairPrefValue,
  resolvePrefUnit,
} from '@weasel-js/prefs';
import { compact } from '@weasel-js/quantity';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { AUTO } from './auto';
import { type EnumNode, f } from './builder';
import { resolveConfigSchema } from './resolve';
import type { ConfigOf, ConfigPath, ValueAtPath } from './types';

describe('builder', () => {
  it('throws on a number bound that is not finite, or a min above max', () => {
    expect(() => f.number(5).range(10, 0)).toThrow(/range\(\) leaves min 10 above max 0/);
    expect(() => f.number(5).range(Number.NaN, 10)).toThrow(/range\(\) was given NaN/);
    expect(() => f.number(5).max(Infinity)).toThrow(/max\(\) was given Infinity/);
    expect(() => f.number(5).max(3).min(4)).toThrow(/min\(\) leaves min 4 above max 3/);
    expect(() => f.number(5).min(4).max(3)).toThrow(/max\(\) leaves min 4 above max 3/);
    expect(f.number(5).min(0).max(0).annotations).toMatchObject({ min: 0, max: 0 });
  });

  it('carries kind and default', () => {
    const n = f.number(20);
    expect(n.kind).toBe('number');
    expect(n.default).toBe(20);
  });

  it('chains annotations immutably', () => {
    const base = f.number(20);
    const a = base.label('A');
    const b = base.label('B');
    expect(a.annotations.name).toBe('A');
    expect(b.annotations.name).toBe('B');
    expect(base.annotations.name).toBeUndefined();
  });

  it('keeps the subclass across a chain, so kind-specific methods survive', () => {
    const n = f.number(20).label('A').range(5, 80).describe('help').step(5);
    expect(n.kind).toBe('number');
    expect(n.annotations).toMatchObject({
      name: 'A',
      description: 'help',
      min: 5,
      max: 80,
      step: 5,
    });
  });

  it('names the control each chain asks for', () => {
    expect(f.boolean(true).switch().annotations.control).toBe('switch');
    expect(f.string('').textarea().annotations.control).toBe('textarea');
    expect(f.enum('a', ['a', 'b']).radio().annotations.control).toBe('radio');
    expect(f.enum('a', ['a', 'b']).toggle().annotations.control).toBe('toggle');
    expect(f.enum('a', ['a', 'b']).menu().annotations.control).toBe('menu');
  });

  it('gives a number a display suffix as the unit a prefs leaf shows', () => {
    expect(f.number(20).suffix('px').annotations.unit).toEqual({ scale: 1, suffix: 'px' });
  });

  it('lets the last of `.suffix` and `.unit` name the suffix, and keeps the unit’s scale', () => {
    const deg = { scale: Math.PI / 180, suffix: '°' };
    expect(f.number(0).unit(deg).suffix('deg').annotations.unit).toEqual({ ...deg, suffix: 'deg' });
    expect(f.number(0).suffix('deg').unit(deg).annotations.unit).toEqual(deg);
    expect(f.number(0).suffix('deg').unit({ scale: 2 }).annotations.unit).toEqual({
      scale: 2,
      suffix: 'deg',
    });
  });

  it("keeps a unit class's methods when a suffix is set after or before it", () => {
    class Remaining implements PrefFunctionUnit {
      readonly whole: number;
      constructor(whole: number) {
        this.whole = whole;
      }
      toDisplay(stored: number) {
        return this.whole - stored;
      }
      fromDisplay(shown: number) {
        return this.whole - shown;
      }
    }
    for (const unit of [
      f.number(0).unit(new Remaining(100)).suffix('°').annotations.unit,
      f.number(0).suffix('°').unit(new Remaining(100)).annotations.unit,
    ]) {
      const resolved = resolvePrefUnit(unit as PrefNumberUnit);
      expect(resolved.suffix).toBe('°');
      expect(resolved.toDisplay(30)).toBe(70);
      expect(resolved.fromDisplay(70)).toBe(30);
    }
  });

  it('annotates a number with a display format', () => {
    expect(f.number(0).display(compact()).annotations.display).toEqual(compact());
  });

  it('keeps a custom node kind across a chain', () => {
    const n = f.custom('vector2', { x: 0, y: 0 }).label('Offset');
    expect(n.kind).toBe('vector2');
    expect(n.annotations.name).toBe('Offset');
  });

  it('expands a bare enum option list', () => {
    const n = f.enum('fast', ['fast', 'accurate']);
    expect(n.annotations.options).toEqual([
      { value: 'fast', label: 'fast' },
      { value: 'accurate', label: 'accurate' },
    ]);
  });

  it('takes labeled enum options as given', () => {
    const n = f.enum('fast', [{ value: 'fast', label: 'Fast' }]);
    expect(n.annotations.options).toEqual([{ value: 'fast', label: 'Fast' }]);
  });

  it("types an enum by its choices, plain or labeled, and refuses a default that isn't one", () => {
    expectTypeOf(f.enum('fast', ['fast', 'accurate'])).toEqualTypeOf<
      EnumNode<'fast' | 'accurate'>
    >();
    expectTypeOf(
      f.enum('fast', [
        { value: 'fast', label: 'Fast' },
        { value: 'accurate', label: 'Accurate' },
      ]),
    ).toEqualTypeOf<EnumNode<'fast' | 'accurate'>>();
    // @ts-expect-error 'slow' is not one of the choices
    f.enum('slow', ['fast', 'accurate']);
  });

  it('gives a node holding no value no key in the inferred config, and none of the value-only modifiers', () => {
    const schema = f.schema({
      count: f.number(3),
      reset: f.action(() => {}),
      also: f.alias('count'),
      note: f.label('Note'),
      rule: f.separator(),
      own: f.custom('swatch', 1),
    });
    expectTypeOf(schema.defaults()).toEqualTypeOf<{ count: number; own: number }>();
    expect(Object.hasOwn(schema.defaults(), 'reset')).toBe(false);
    const action = f.action(() => {}).label('Reset');
    expect('auto' in action).toBe(false);
    // Type checks only: never run.
    const refused = () => {
      // @ts-expect-error an action holds no value to be auto
      action.auto();
      // @ts-expect-error nor to start auto
      action.initial(AUTO);
      // @ts-expect-error nor to quote
      action.quote();
      // @ts-expect-error nor to keep per selector
      action.per('mode');
    };
    expect(refused).toBeTypeOf('function');
  });

  it('hands a resolver a config with no prototype, whose Object methods are a type error', () => {
    const declared = () => {
      f.number(1).auto((c) => (Object.hasOwn(c, 'w') && 'w' in c && c.w === 1 ? 2 : 1));
      f.number(1).auto((c: Record<string, unknown>) => (c.w === 1 ? 2 : 1));
      f.number(1).auto((c) => {
        const { hasOwnProperty: has } = c;
        // @ts-expect-error the config has no prototype, so no hasOwnProperty to call
        return has('w') ? 2 : 1;
      });
      // @ts-expect-error nor toString
      f.number(1).auto((c) => c.toString().length);
    };
    expect(declared).toBeTypeOf('function');
  });

  it('types a leaf that reads undefined while auto as possibly undefined, whatever order its calls come in', () => {
    const resolve = () => 3;
    const schema = f.schema({
      pinned: f.number(1).label('Pinned'),
      bare: f.number(1).auto(),
      started: f.number(1).initial(AUTO).quote().range(0, 9),
      quoted: f.number(1).quote(),
      resolved: f.number(1).auto(resolve),
      resolvedThenStarted: f.number(1).auto(resolve).initial(AUTO).quote(),
      startedThenResolved: f.number(1).initial(AUTO).auto(resolve).label('R'),
      dropped: f.number(1).auto(resolve).auto(),
      regained: f.number(1).auto().auto(resolve),
      grid: f.group({ size: f.number(8).initial(AUTO), gap: f.number(2).auto(resolve) }),
      at: f.object({ x: f.number(0), y: f.number(0) }).auto(),
      held: f.object({ x: f.number(0) }).auto(() => ({ x: 1 })),
    });
    type Config = ConfigOf<typeof schema>;
    // The defaults still hold every default; only the type says what auto can leave.
    expect(schema.defaults().bare).toBe(1);
    expectTypeOf<Config['pinned']>().toEqualTypeOf<number>();
    expectTypeOf<Config['bare']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Config['started']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Config['quoted']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Config['resolved']>().toEqualTypeOf<number>();
    expectTypeOf<Config['resolvedThenStarted']>().toEqualTypeOf<number>();
    expectTypeOf<Config['startedThenResolved']>().toEqualTypeOf<number>();
    expectTypeOf<Config['dropped']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Config['regained']>().toEqualTypeOf<number>();
    expectTypeOf<Config['grid']['size']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Config['grid']['gap']>().toEqualTypeOf<number>();
    expectTypeOf<Config['at']>().toEqualTypeOf<{ x: number; y: number } | undefined>();
    expectTypeOf<Config['held']>().toEqualTypeOf<{ x: number }>();
  });

  it('relabels some choices and keeps the rest, in the declared order', () => {
    const r = resolveConfigSchema(
      f.schema({
        speed: f
          .enum('fast', ['fast', 'accurate', 'slow'])
          .labels([
            { value: 'slow', label: 'Slow' },
            { value: 'accurate', label: 'Accurate' },
          ])
          .labels([{ value: 'fast', label: 'Fast' }]),
      }),
      [],
    );
    expect((r.group.children.speed as { options: unknown }).options).toEqual([
      { value: 'fast', label: 'Fast' },
      { value: 'accurate', label: 'Accurate' },
      { value: 'slow', label: 'Slow' },
    ]);
  });

  it('relabels only the declared choices', () => {
    f.enum('fast', ['fast', 'accurate']).labels([{ value: 'accurate', label: 'Accurate' }]);
    f.enum('fast', ['fast', 'accurate']).labels([
      { value: 'fast', label: 'Fast' },
      // @ts-expect-error 'precise' is not one of the choices
      { value: 'precise', label: 'Precise' },
    ]);
  });

  it('f.value carries no kind', () => {
    expect(f.value(3).kind).toBeNull();
  });

  it('holds section, showIf and render off the annotation bag', () => {
    const n = f
      .number(1)
      .section('Advanced')
      .showIf((c) => c.showGrid === true)
      .render(() => null);
    expect(n.options.section).toEqual({ label: 'Advanced' });
    expect(n.options.showIf?.({ showGrid: true })).toBe(true);
    expect(n.options.render).toBeTypeOf('function');
    expect(n.annotations).toEqual({});
  });

  it('schema.defaults() collects every default', () => {
    const s = f.schema({ showGrid: f.boolean(true), cellSize: f.number(20) });
    expect(s.defaults()).toEqual({ showGrid: true, cellSize: 20 });
  });

  it('schema.defaults() gives no key to a node that holds no value', () => {
    const s = f.schema({
      n: f.number(1),
      go: f.action(() => {}),
      note: f.label('x'),
      rule: f.separator(),
      again: f.alias('n'),
    });
    expect(Object.keys(s.defaults())).toEqual(['n']);
  });
});

describe('builder / node option collisions', () => {
  // `options` is the node's extras bag AND was briefly an EnumNode method, so
  // section/showIf/render silently vanished on every enum leaf. tsc caught it;
  // this keeps a runtime witness.
  it('every node kind exposes options as the extras bag, not a method', () => {
    const nodes = [
      f.number(1),
      f.boolean(true),
      f.string(''),
      f.color('#fff'),
      f.enum('a', ['a', 'b']),
      f.value(1),
      f.custom('vector2', { x: 0, y: 0 }),
    ];
    for (const node of nodes) {
      expect(typeof node.options).toBe('object');
      expect(node.section('S').options.section).toEqual({ label: 'S' });
      expect(node.render(() => null).options.render).toBeTypeOf('function');
    }
  });
});

describe('builder / groups', () => {
  it('f.group nests its children under the key', () => {
    const s = f.schema({
      showGrid: f.boolean(true),
      grid: f.group({ size: f.number(20), color: f.color('#fff') }),
    });
    expect(s.defaults()).toEqual({
      showGrid: true,
      grid: { size: 20, color: '#fff' },
    });
  });

  it('nests groups within groups', () => {
    const s = f.schema({ a: f.group({ b: f.group({ c: f.number(1) }) }) });
    expect(s.defaults()).toEqual({ a: { b: { c: 1 } } });
  });

  it('refuses an object field keyed with a dot, and a union variant declaring its tag', () => {
    expect(() => f.object({ 'offset.x': f.number(3) })).toThrow(/"offset\.x"/);
    expect(() =>
      f.union('type', { a: f.object({ type: f.number(1) }), b: f.object({ r: f.number(1) }) }),
    ).toThrow(/variant "a" declares a field "type"/);
  });

  it('writes a dotted union tag as a field of a field, as prefs reads it', () => {
    const paint = f.union('paint.type', {
      solid: f.object({ opacity: f.number(1), paint: f.object({ gloss: f.number(0) }) }),
      clear: f.object({}),
    });
    expect(paint.default).toEqual({ opacity: 1, paint: { gloss: 0, type: 'solid' } });
    type Paint = typeof paint.default;
    expectTypeOf<Paint['paint']['type']>().toEqualTypeOf<'solid' | 'clear'>();
    expectTypeOf<Extract<Paint, { opacity: number }>['paint']['gloss']>().toEqualTypeOf<number>();
    const leaf = resolveConfigSchema(f.schema({ paint }), []).group.children.paint as PrefLeaf;
    expect(prefVariantOf(leaf as PrefUnion, paint.default)?.[0]).toBe('solid');
    expect(repairPrefValue(leaf, paint.default)).toEqual(paint.default);
  });

  it("refuses a variant whose field on a dotted tag's way is no object, or that declares the tag", () => {
    expect(() => f.union('paint.type', { a: f.object({ paint: f.number(1) }) })).toThrow(
      /variant "a" declares a field "paint" that is not an f\.object/,
    );
    expect(() =>
      f.union('paint.type', { a: f.object({ paint: f.object({ type: f.string('x') }) }) }),
    ).toThrow(/variant "a" declares a field "paint\.type", the union's tag/);
  });

  it('hands out its list, object and map defaults fresh on every call', () => {
    const tags = f.list(['a']);
    const point = f.object({ x: f.number(1) });
    const named = f.map({ k: 1 }, f.number(0));
    const s = f.schema({ tags, point, named });
    const one = s.defaults();
    const two = s.defaults();
    expect(two).toEqual(one);
    for (const key of ['tags', 'point', 'named'] as const) {
      expect(one[key]).not.toBe(two[key]);
    }
    expect(one.tags).not.toBe(tags.default);
    expect(one.point).not.toBe(point.default);
  });

  it('chains a group label and description immutably', () => {
    const base = f.group({ size: f.number(20) });
    const a = base.label('Grid').describe('How the grid is drawn');
    expect(a.annotations.name).toBe('Grid');
    expect(a.annotations.description).toBe('How the grid is drawn');
    expect(base.annotations.name).toBeUndefined();
  });

  it('holds a group section and showIf off the annotation bag', () => {
    const g = f
      .group({ size: f.number(20) })
      .section('Advanced')
      .showIf((c) => c.showGrid === true);
    expect(g.options.section).toEqual({ label: 'Advanced' });
    expect(g.options.showIf?.({ showGrid: true })).toBe(true);
    expect(g.annotations).toEqual({});
  });
});

describe('builder / nested types', () => {
  // Compile-level: these annotations are the assertion, and tsc is what runs
  // it. A flat `InferConfig` would not give `c.grid.size` a type at all.
  it('infers a nested config type and the paths into it', () => {
    const schema = f.schema({
      showGrid: f.boolean(true),
      grid: f.group({ size: f.number(20), color: f.color('#fff') }),
    });
    type Config = ConfigOf<typeof schema>;
    const c: Config = schema.defaults();
    const size: number = c.grid.size;
    const path: ConfigPath<Config> = 'grid.size';
    const value: ValueAtPath<Config, 'grid.size'> = 40;
    expect([size, path, value]).toEqual([20, 'grid.size', 40]);
  });
});

describe('auto on a node', () => {
  it('attaches a resolver without changing the default', () => {
    const n = f.number(12).auto((c) => (c.width as number) / 24);
    expect(n.default).toBe(12);
    expect(n.options.autoResolve?.({ width: 432 })).toBe(18);
  });

  it('.initial(AUTO) marks the node as starting unpinned', () => {
    expect(f.number(3).initial(AUTO).options.auto).toEqual({ on: true });
    expect(f.number(3).options.auto).toBeUndefined();
  });

  it('.auto() with no resolver lets the node be auto, and nothing else does', () => {
    expect(f.number(1).auto().options.auto).toEqual({});
    expect(f.number(1).auto().options.autoResolve).toBeUndefined();
    expect(
      f
        .number(1)
        .auto(() => 2)
        .auto().options.autoResolve,
    ).toBeUndefined();
    expect(f.number(1).options.auto).toBeUndefined();
  });

  it('clones rather than mutating, like every other chaining method', () => {
    const base = f.number(3);
    const unpinned = base.initial(AUTO);
    expect(base.options.auto).toBeUndefined();
    expect(unpinned).not.toBe(base);
  });

  it('keeps the subclass, so kind-specific methods still chain after', () => {
    const n = f.number(3).initial(AUTO).range(0, 10).suffix('px');
    expect(n.annotations.min).toBe(0);
    expect(n.annotations.unit?.suffix).toBe('px');
    expect(n.options.auto).toEqual({ on: true });
  });

  it('rejects anything but the sentinel, for a caller TypeScript is not checking', () => {
    const n = f.number(3) as unknown as { initial: (value: unknown) => unknown };
    expect(() => n.initial(5)).toThrow(/takes `AUTO`/);
    expect(() => n.initial(Symbol('auto'))).toThrow(/takes `AUTO`/);
  });

  it("refuses a curve's inverted or non-finite range, as a number's", () => {
    expect(() => f.curve([0, 0, 1, 1]).range(1, 0)).toThrow(
      /f\.curve\(\)\.range\(\) leaves min 1 above max 0/,
    );
    expect(() => f.curve([0, 0, 1, 1]).range(0, Number.NaN)).toThrow(/finite/);
  });
});

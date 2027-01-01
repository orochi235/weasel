import { describe, expect, it, vi } from 'vitest';
import { keepToolOptions, SHARED_TOOL_OPTIONS, toolOptionParams, setToolOption, type ToolOptionsSpec } from './toolOptions';
import { prefLeaves, type PrefGroup } from '@weasel-js/prefs-schema';
import { defineTool } from './defineTool';
import { prefsToolOptionValues, toolOptionsPrefs, type ToolOptionPrefsStore } from './toolOptionPrefs';

/** A store over a flat map of paths, filling in the shared fill's default as a `PrefsStore` does. */
function fakeStore(): ToolOptionPrefsStore & { get(path: string): unknown } {
  const held = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  let tree: Record<string, unknown> = {};
  const rebuild = () => {
    tree = { tools: { shared: { fill: '#ffffff' } } };
    for (const [path, v] of held) {
      const parts = path.split('.');
      let at = tree;
      for (const p of parts.slice(0, -1)) at = (at[p] ??= {}) as Record<string, unknown>;
      at[parts.at(-1)!] = v;
    }
  };
  rebuild();
  return {
    get: (path) => held.get(path),
    values: () => tree,
    set(path, value) {
      held.set(path, value);
      rebuild();
      for (const l of listeners) l();
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

const options = (fill: string): ToolOptionsSpec => ({
  actionId: 'insert',
  prefs: {
    name: 'Shape',
    children: {
      fill: { kind: 'color', name: 'Fill', description: '', default: fill },
      sides: { kind: 'number', name: 'Sides', description: '', default: 6, min: 3, max: 12 },
    },
  },
  share: { fill: 'fill' },
});
const RECT = { id: 'rect', options: options('#ff0000') };
const STAR = { id: 'star', options: options('#0000ff') };

describe('toolOptionsPrefs', () => {
  it('groups each tool’s own options under its id and the shared ones once', () => {
    const schema = toolOptionsPrefs([RECT, STAR, { id: 'select' }]);
    expect(Object.keys(schema.children)).toEqual(['rect', 'star', SHARED_TOOL_OPTIONS]);
    expect(Object.keys((schema.children.rect as { children: object }).children)).toEqual(['sides']);
    expect((schema.children[SHARED_TOOL_OPTIONS] as { children: Record<string, { default: unknown }> }).children.fill.default)
      .toBe('#ff0000');
  });

  it('gives a shared key the default the host names', () => {
    const schema = toolOptionsPrefs([RECT, STAR], { name: 'T', shared: { fill: '#ffffff' } });
    const shared = (schema.children[SHARED_TOOL_OPTIONS] as { children: Record<string, { default: unknown }> }).children;
    expect(shared.fill.default).toBe('#ffffff');
    expect(Object.keys(shared)).toEqual(['fill']);
    expect(schema.name).toBe('T');
  });

  it('refuses a host default for a key no tool shares', () => {
    expect(() => toolOptionsPrefs([RECT, STAR], { shared: { fil: '#f00' } })).toThrow(/"fil".*no tool names/);
  });

  it('gives a shared group’s leaves the defaults the host names, and refuses one its leaves do not take', () => {
    const tip = {
      id: 'brush',
      options: {
        actionId: 'paint',
        prefs: { name: 'Brush', children: { tip: { name: 'Tip', children: { size: { kind: 'number', name: 'Size', description: '', default: 5, min: 1, max: 20 } } } } },
        share: { tip: 'tip' },
      } as ToolOptionsSpec,
    };
    const group = toolOptionsPrefs([tip], { shared: { tip: { size: 12 } } }).children[SHARED_TOOL_OPTIONS] as { children: Record<string, { children: Record<string, { default: unknown }> }> };
    expect(group.children.tip.children.size.default).toBe(12);
    expect(() => toolOptionsPrefs([tip], { shared: { tip: { size: 50 } } })).toThrow(/"tip\.size"/);
    expect(() => toolOptionsPrefs([tip], { shared: { tip: { width: 3 } } })).toThrow(/"tip\.width"/);
    expect(() => toolOptionsPrefs([tip], { shared: { tip: 12 } })).toThrow(/shared group "tip"/);
  });

  it('places a tool listed twice once, its options built alike apart, and refuses two tools of one id with different options', () => {
    const schema = toolOptionsPrefs([RECT, STAR, { ...RECT }, { id: 'rect', options: options('#ff0000') }]);
    expect(Object.keys(schema.children)).toEqual(['rect', 'star', SHARED_TOOL_OPTIONS]);
    expect(() => toolOptionsPrefs([RECT, { id: 'rect', options: STAR.options }])).toThrow(/two tools named "rect"/);
  });
});

describe('toolOptionsPrefs: a shared number', () => {
  const sized = (id: string, max: number, min = 2) => ({
    id,
    options: {
      actionId: 'paint',
      prefs: { name: 'Brush', children: { radiusPx: { kind: 'number', name: 'Size', description: '', default: 20, min, max } } },
      share: { radiusPx: 'size' },
    } satisfies ToolOptionsSpec,
  });
  const sharedLeaf = (schema: ReturnType<typeof toolOptionsPrefs>) =>
    (schema.children[SHARED_TOOL_OPTIONS] as { children: Record<string, { min?: number; max?: number; default?: unknown }> })
      .children.size;

  it('holds the widest bounds of every tool naming it, so each tool clamps it alone', () => {
    for (const tools of [[sized('small', 30), sized('big', 400, 5)], [sized('big', 400, 5), sized('small', 30)]]) {
      const leaf = sharedLeaf(toolOptionsPrefs(tools));
      expect([leaf.min, leaf.max]).toEqual([2, 400]);
    }
  });

  it('refuses a host default no tool naming it takes', () => {
    expect(() => toolOptionsPrefs([sized('small', 30), sized('big', 100)], { shared: { size: 500 } })).toThrow(/size/);
    expect(() => toolOptionsPrefs([sized('small', 30)], { shared: { size: 'big' } })).toThrow(/size/);
    expect(sharedLeaf(toolOptionsPrefs([sized('small', 30), sized('big', 100)], { shared: { size: 80 } })).default).toBe(80);
  });

  it('refuses a host default inside the widened bounds that no tool naming it takes', () => {
    const tools = [sized('small', 10, 1), sized('big', 30, 20)];
    expect(() => toolOptionsPrefs(tools, { shared: { size: 15 } })).toThrow(/15.*"size"/);
    expect(sharedLeaf(toolOptionsPrefs(tools, { shared: { size: 25 } })).default).toBe(25);
  });

  it('is unbounded at an end any tool leaves open', () => {
    const open = sized('open', 30);
    delete (open.options.prefs.children.radiusPx as { max?: number }).max;
    expect(sharedLeaf(toolOptionsPrefs([sized('big', 400), open])).max).toBeUndefined();
  });

  it('keeps a step, scale or holder bound only where every tool naming it agrees, and clears where any tool does', () => {
    const a = sized('a', 100, 1);
    Object.assign(a.options.prefs.children.radiusPx, { scale: 'log', step: 1, stops: [10] });
    const b = sized('b', 50, 0);
    Object.assign(b.options.prefs.children.radiusPx, { clearable: true, default: undefined, step: 0.5, stops: [5, 10] });
    const leaf = sharedLeaf(toolOptionsPrefs([a, b])) as Record<string, unknown>;
    expect([leaf.min, leaf.max, leaf.scale, leaf.step, leaf.stops, leaf.clearable]).toEqual([0, 100, undefined, undefined, [5, 10], true]);
    expect(leaf.default).toBeUndefined();
    const c = sized('c', 200, 2);
    Object.assign(c.options.prefs.children.radiusPx, { scale: 'log', step: 1 });
    const kept = sharedLeaf(toolOptionsPrefs([a, c])) as Record<string, unknown>;
    expect([kept.scale, kept.step, kept.clearable, kept.default]).toEqual(['log', 1, undefined, 20]);
  });
});

describe('prefsToolOptionValues', () => {
  const open = () => {
    const store = fakeStore();
    return { store, values: prefsToolOptionValues(store, 'tools') };
  };

  it('keeps each option at <base>.<owner>.<key>', () => {
    const { store, values } = open();
    setToolOption('rect', RECT.options, values, 'fill', '#00ff00');
    setToolOption('star', STAR.options, values, 'sides', 9);
    expect(store.get('tools.shared.fill')).toBe('#00ff00');
    expect(store.get('tools.star.sides')).toBe(9);
    expect(toolOptionParams('star', STAR.options, values)).toEqual({ fill: '#00ff00', sides: 9 });
  });

  it('reads a shared key nobody set as the default the store’s schema gives it', () => {
    const { values } = open();
    expect(toolOptionParams('star', STAR.options, values).fill).toBe('#ffffff');
  });

  it('reads an option cleared in the store as cleared, not as its default', () => {
    const options: ToolOptionsSpec = {
      actionId: 'paint',
      prefs: { name: 'Brush', children: { spacing: { kind: 'number', name: 'Spacing', description: '', clearable: true, default: 12 } } },
    };
    const { values } = open();
    keepToolOptions('brush', options, values, { spacing: undefined });
    expect(toolOptionParams('brush', options, values)).toStrictEqual({ spacing: undefined });
  });

  it('hands back the same object until a value changes, and notifies', () => {
    const { values } = open();
    const listener = vi.fn();
    values.subscribe(listener);
    values.set('rect', 'sides', 4);
    const first = values.get('rect');
    expect(values.get('rect')).toBe(first);
    values.set('star', 'sides', 5);
    expect(values.get('rect')).toBe(first);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('answers the frozen empty values for an owner the store holds none for, and a fresh object once it does', () => {
    const { values } = open();
    const none = values.get('ghost');
    expect(Object.isFrozen(none)).toBe(true);
    expect(none).toEqual({});
    values.set('ghost', 'sides', 3);
    expect(values.get('ghost')).toEqual({ sides: 3 });
    expect(values.get('ghost')).toBe(values.get('ghost'));
  });
});

describe('tool ids and option keys named like Object.prototype members', () => {
  it('keeps a tool named __proto__ and an option named constructor as their own groups and leaves', () => {
    const opts: ToolOptionsSpec = {
      actionId: 'insert',
      prefs: { name: 'Odd', children: { constructor: { kind: 'number' as const, name: 'C', description: '', default: 1 } } },
    };
    const group = toolOptionsPrefs([{ id: '__proto__', options: opts }]);
    expect(Object.getPrototypeOf(group.children)).toBe(Object.prototype);
    expect(Object.hasOwn(group.children, '__proto__')).toBe(true);
    const tool = group.children['__proto__'] as { children: Record<string, unknown> };
    expect(Object.hasOwn(tool.children, 'constructor')).toBe(true);
  });

  it('reads nothing for a tool named toString that the store holds no values for', () => {
    const values = prefsToolOptionValues(fakeStore(), 'tools');
    expect(values.get('toString')).toEqual({});
  });
});

describe('tool options of a dotted tool id in a prefs store', () => {
  const sized = (id: string, key = 'size', share?: Record<string, string>): { id: string; options: ToolOptionsSpec } => ({
    id,
    options: {
      actionId: 'paint',
      prefs: { name: 'Brush', children: { [key]: { kind: 'number', name: 'Size', description: '', default: 20 } } },
      ...(share ? { share } : {}),
    },
  });

  it('reads back what it wrote for a tool whose id has a dot', () => {
    const store = fakeStore();
    const values = prefsToolOptionValues(store, 'tools');
    const brush = sized('path.brush');
    setToolOption(brush.id, brush.options, values, 'size', 7);
    expect(store.get('tools.path.brush.size')).toBe(7);
    expect(toolOptionParams(brush.id, brush.options, values).size).toBe(7);
  });

  it('refuses an option key or a shared key with a dot, which the store would read as a group', () => {
    expect(() => toolOptionsPrefs([sized('brush', 'tip.size')])).toThrow(/tip\.size/);
    expect(() => toolOptionsPrefs([sized('brush', 'size', { size: 'style.size' })])).toThrow(/style\.size/);
  });

  it('refuses a tool whose options would sit inside another tool’s option', () => {
    expect(() => toolOptionsPrefs([sized('path', 'brush'), sized('path.brush')])).toThrow(/inside an option/);
    expect(() => toolOptionsPrefs([sized('path.brush'), sized('path', 'brush')])).toThrow(/share one place/);
  });

  it('refuses a tool whose options would sit inside another tool’s option group, in either order', () => {
    const ink = {
      id: 'ink',
      options: {
        actionId: 'paint',
        prefs: { name: 'Ink', children: { brush: { name: 'Brush', children: { radius: { kind: 'number', name: 'Radius', description: '', default: 2 } } } } },
      } as ToolOptionsSpec,
    };
    expect(() => toolOptionsPrefs([ink, sized('ink.brush', 'strength')])).toThrow(/inside an option at "brush"/);
    expect(() => toolOptionsPrefs([sized('ink.brush', 'strength'), ink])).toThrow(/share one place/);
  });

  it('nests a dotted id’s group where the store keeps it, beside the options of the tool it sits in', () => {
    const schema = toolOptionsPrefs([sized('path.brush'), sized('path', 'pen')]);
    expect([...prefLeaves(schema).keys()]).toEqual(['path.brush.size', 'path.pen']);
  });

  it('names the group of a dotted id’s parent for its segment when no tool of that id has options', () => {
    const schema = toolOptionsPrefs([sized('path.brush')]);
    expect((schema.children.path as { name: string }).name).toBe('path');
    expect((toolOptionsPrefs([sized('path.brush'), sized('path', 'pen')]).children.path as { name: string }).name).toBe('Brush');
  });
});

describe('a tool id that names the shared group', () => {
  const own = (id: string) => ({
    id,
    options: { actionId: 'paint', prefs: { name: 'S', children: { fill: { kind: 'color', name: 'Fill', description: '', default: '#000' } } } } as ToolOptionsSpec,
  });

  it('is refused, alone or as a dotted id under it', () => {
    expect(() => toolOptionsPrefs([own(SHARED_TOOL_OPTIONS), RECT])).toThrow(/shared/);
    expect(() => toolOptionsPrefs([own(`${SHARED_TOOL_OPTIONS}.x`)])).toThrow(/shared/);
    expect(() => defineTool({ id: SHARED_TOOL_OPTIONS, options: own('x').options })).toThrow(/shared/);
    expect(() => defineTool({ id: SHARED_TOOL_OPTIONS })).not.toThrow();
    expect(() => toolOptionsPrefs([own('sharedish')])).not.toThrow();
  });
});

describe('toolOptionsPrefs: a shared option that is not a number', () => {
  const tool = (id: string, leaf: Record<string, unknown>) => ({
    id,
    options: { actionId: 'paint', prefs: { name: 'T', children: { fill: leaf } }, share: { fill: 'fill' } } as unknown as ToolOptionsSpec,
  });
  const sharedFill = (schema: ReturnType<typeof toolOptionsPrefs>) =>
    (schema.children[SHARED_TOOL_OPTIONS] as unknown as { children: Record<string, Record<string, unknown>> }).children.fill;
  const option = (value: string) => ({ value, label: value });
  const choice = (...values: string[]) => ({ kind: 'enum', name: 'Fill', description: '', default: values[0], options: values.map(option) });
  const text = (maxLength?: number) => ({ kind: 'string', name: 'Fill', description: '', default: '', ...(maxLength ? { maxLength } : {}) });

  it("takes every tool's enum options", () => {
    const leaf = sharedFill(toolOptionsPrefs([tool('a', choice('solid', 'none')), tool('b', choice('none', 'hatch'))]));
    expect((leaf.options as { value: string }[]).map((o) => o.value)).toEqual(['solid', 'none', 'hatch']);
  });

  it('is clearable, with no default, where any tool naming it is, in either order', () => {
    const plain = tool('a', choice('solid', 'none'));
    const clearing = tool('b', { ...choice('solid', 'hatch'), clearable: true, default: undefined });
    for (const tools of [[plain, clearing], [clearing, plain]]) {
      const leaf = sharedFill(toolOptionsPrefs(tools));
      expect([leaf.clearable, 'default' in leaf, leaf.default]).toEqual([true, true, undefined]);
    }
    expect(sharedFill(toolOptionsPrefs([plain, tool('c', choice('solid'))])).default).toBe('solid');
  });

  it('throws where two tools store an enum differently, and takes one encoding every tool shares', () => {
    const encoding = { read: (v: unknown) => (Array.isArray(v) ? 'dashed' : 'solid'), write: (o: string) => (o === 'dashed' ? [4, 2] : undefined) };
    const encoded = tool('b', { ...choice('solid', 'dashed'), encoding });
    expect(() => toolOptionsPrefs([tool('a', choice('solid')), encoded])).toThrow(/"fill" is an enum two tools store differently/);
    expect(() => toolOptionsPrefs([encoded, tool('a', choice('solid'))])).toThrow(/store differently/);
    expect(sharedFill(toolOptionsPrefs([encoded, tool('c', { ...choice('solid'), encoding })])).encoding).toBe(encoding);
  });

  it('takes a host default an encoded enum or boolean has a choice for, by name or as stored, and refuses any other', () => {
    const encoding = { read: (v: unknown) => (Array.isArray(v) ? 'dashed' : 'solid'), write: (o: string) => (o === 'dashed' ? [4, 2] : 'line') };
    const dash = { ...choice('solid', 'dashed'), encoding };
    const italic = {
      kind: 'boolean', name: 'Italic', description: '', default: false,
      encoding: { read: (v: unknown) => v === 'italic', write: (on: boolean) => (on ? 'italic' : 'normal') },
    };
    const stroke = { kind: 'object', name: 'Stroke', description: '', default: {}, children: { dash } };
    const defaultOf = (leaf: Record<string, unknown>, fill: unknown) =>
      sharedFill(toolOptionsPrefs([tool('a', leaf)], { shared: { fill } })).default;
    for (const [leaf, takes, refuses] of [
      [dash, ['dashed', [4, 2], 'line'], ['doted', [9]]],
      [italic, [true, 'italic', 'normal'], ['itallic', 1]],
      [stroke, [{ dash: 'dashed' }, {}], [{ dash: 'doted' }]],
      [{ ...stroke, fromScalar: (dash: unknown) => ({ dash }) }, ['dashed', 'line'], ['doted']],
    ] as const) {
      for (const value of takes) expect(defaultOf(leaf, value)).toEqual(value);
      for (const value of refuses) expect(() => defaultOf(leaf, value), JSON.stringify(value)).toThrow(/not a value any tool/);
    }
  });

  it('takes the longest maxLength, and none where any tool sets none', () => {
    expect(sharedFill(toolOptionsPrefs([tool('a', text(4)), tool('b', text(10))])).maxLength).toBe(10);
    expect(sharedFill(toolOptionsPrefs([tool('a', text(4)), tool('b', text())])).maxLength).toBeUndefined();
  });

  it('throws where two tools declare a list differently, which no widening reconciles', () => {
    const list = (name: string, maxItems: number) => ({
      kind: 'list', name, description: '', default: [], maxItems, item: { kind: 'string', name: 'Item', description: '', default: '' },
    });
    expect(() => toolOptionsPrefs([tool('a', list('Fill', 2)), tool('b', list('Fill', 5))])).toThrow(/"fill" is a list declared differently/);
    expect(() => toolOptionsPrefs([tool('a', list('Fill', 2)), tool('b', list('Fills', 2))])).not.toThrow();
  });

  it('throws where two tools declare an object field differently, even one named like a presentation key', () => {
    const object = (maxLength: number) => ({
      kind: 'object', name: 'Fill', description: '', default: {},
      children: { name: { kind: 'string', name: 'Name', description: '', default: '', maxLength } },
    });
    expect(() => toolOptionsPrefs([tool('a', object(10)), tool('b', object(50))])).toThrow(/"fill" is a object declared differently/);
    expect(() => toolOptionsPrefs([tool('a', object(10)), tool('b', object(10))])).not.toThrow();
  });

  it('throws where two tools name it as different kinds', () => {
    expect(() => toolOptionsPrefs([tool('a', choice('solid')), tool('b', text())])).toThrow(/"fill" is of kind "enum" for one tool and "string"/);
  });
});

describe('an option in a group shared apart from it', () => {
  const leaf = (max: number) => ({ kind: 'number', name: 'Size', description: '', default: 5, min: 1, max }) as const;
  const tipped = (id: string, share: Record<string, string | null>, max = 20): { id: string; options: ToolOptionsSpec } => ({
    id,
    options: {
      actionId: 'paint',
      prefs: { name: 'Brush', children: { tip: { name: 'Tip', children: { size: leaf(max), hard: { kind: 'boolean', name: 'Hard', description: '', default: false } } } } },
      share,
    },
  });
  const flat = { id: 'flat', options: { actionId: 'paint', prefs: { name: 'Flat', children: { size: leaf(60) } }, share: { size: 'size' } } as ToolOptionsSpec };
  const kids = (node: unknown) => Object.keys((node as PrefGroup).children);

  it('lifts it into the shared group under its key, widened with every tool naming the key, and keeps its siblings', () => {
    const schema = toolOptionsPrefs([tipped('brush', { 'tip.size': 'size' }), flat]);
    expect(kids(schema)).toEqual(['brush', SHARED_TOOL_OPTIONS]);
    expect(kids(schema.children.brush)).toEqual(['tip']);
    expect(kids((schema.children.brush as PrefGroup).children.tip)).toEqual(['hard']);
    const shared = (schema.children[SHARED_TOOL_OPTIONS] as PrefGroup).children;
    expect(kids(schema.children[SHARED_TOOL_OPTIONS])).toEqual(['size']);
    expect((shared.size as { max: number }).max).toBe(60);
    expect((toolOptionsPrefs([tipped('brush', { 'tip.size': 'size' }), flat], { shared: { size: 40 } }).children[SHARED_TOOL_OPTIONS] as PrefGroup)
      .children.size).toMatchObject({ default: 40 });
  });

  it('drops a group the lift leaves empty, and keeps a `null` option of a shared group the tool’s own', () => {
    const only = { id: 'only', options: { ...tipped('only', {}).options, prefs: { name: 'B', children: { tip: { name: 'Tip', children: { size: leaf(20) } } } }, share: { 'tip.size': 'size' } } };
    expect(kids(toolOptionsPrefs([only]))).toEqual([SHARED_TOOL_OPTIONS]);
    const schema = toolOptionsPrefs([tipped('brush', { tip: 'tip', 'tip.size': null })]);
    expect(kids((schema.children.brush as PrefGroup).children.tip)).toEqual(['size']);
    expect(kids((schema.children[SHARED_TOOL_OPTIONS] as PrefGroup).children.tip)).toEqual(['hard']);
    const both = toolOptionsPrefs([tipped('brush', { tip: 'tip', 'tip.size': 'size' })]);
    expect(kids(both)).toEqual([SHARED_TOOL_OPTIONS]);
    expect(kids(both.children[SHARED_TOOL_OPTIONS])).toEqual(['tip', 'size']);
  });

  it('keeps one value for a flat and a nested brush in a prefs store, each read in its own bounds', () => {
    const store = fakeStore();
    const values = prefsToolOptionValues(store, 'tools');
    const brush = tipped('brush', { 'tip.size': 'size' });
    setToolOption(flat.id, flat.options, values, 'size', 40);
    expect(store.get('tools.shared.size')).toBe(40);
    expect(toolOptionParams(brush.id, brush.options, values)).toEqual({ tip: { size: 20, hard: false } });
    keepToolOptions(brush.id, brush.options, values, { tip: { size: 12, hard: true } });
    expect(store.get('tools.shared.size')).toBe(12);
    expect(store.get('tools.brush.tip.hard')).toBe(true);
    expect(toolOptionParams(flat.id, flat.options, values)).toEqual({ size: 12 });
  });

  it('refuses a dotted key the share names for it', () => {
    expect(() => toolOptionsPrefs([tipped('brush', { 'tip.size': 'a.b' })])).toThrow(/"tip\.size" is kept under "a\.b"/);
  });
});

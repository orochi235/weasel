import type { ConfigNode } from '@weasel-js/labkit/config';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { argsToSchema } from './argsToSchema';

const leaf = (args: Record<string, unknown>, argTypes: Parameters<typeof argsToSchema>[1], key: string) =>
  argsToSchema(args, argTypes).nodes[key] as ConfigNode<unknown> | undefined;

const shape = (node: ConfigNode<unknown> | undefined) =>
  node && { kind: node.kind, default: node.default, ...node.annotations };

const options = (...values: string[]) => values.map((value) => ({ value, label: value }));
/** The decoding a choice leaf carries for string options, each standing for itself. */
const choiceMeta = (...labels: string[]) => ({ forgeChoice: { labels, values: labels, escape: '~' } });

describe('argsToSchema', () => {
  describe('without argTypes', () => {
    it('infers a leaf from the default value', () => {
      const schema = argsToSchema({ count: 3, on: true, label: 'hi', keys: [{ label: 'K' }], box: { w: 1 } }, {});
      expect(Object.fromEntries(Object.entries(schema.nodes).map(([k, n]) => [k, shape(n as ConfigNode<unknown>)])))
        .toEqual({
          count: { kind: 'number', default: 3 },
          on: { kind: 'boolean', default: true },
          label: { kind: 'string', default: 'hi' },
          keys: { kind: 'json', default: [{ label: 'K' }] },
          box: { kind: 'json', default: { w: 1 } },
        });
    });

    it('omits function and element args', () => {
      const schema = argsToSchema({ onClick: () => {}, icon: createElement('span'), n: 1 }, {});
      expect(Object.keys(schema.nodes)).toEqual(['n']);
    });

    it('omits an arg holding a Proxy, whose default no port could post', () => {
      const schema = argsToSchema({ store: new Proxy({ count: 1 }, {}), n: 1 }, {});
      expect(Object.keys(schema.nodes)).toEqual(['n']);
    });

    it('gives an object or array arg holding a function a json leaf of the part that crosses the port', () => {
      const schema = argsToSchema({ job: { done: 1, cancel: () => {} }, instruments: [{ id: 'a', defaults: () => ({}) }] }, {});
      expect(shape(schema.nodes.job as ConfigNode<unknown>)).toEqual({ kind: 'json', default: { done: 1 } });
      expect(shape(schema.nodes.instruments as ConfigNode<unknown>)).toEqual({ kind: 'json', default: [{ id: 'a', $unsent: ['0'] }] });
      expect(shape(leaf({ job: { done: 1, cancel: () => {} } }, { job: { control: 'object' } }, 'job'))).toEqual({
        kind: 'json',
        default: { done: 1 },
      });
    });

    it('keeps defaults exactly', () => {
      expect(argsToSchema({ step: 0.001, name: '' }, {}).defaults()).toEqual({ step: 0.001, name: '' });
    });
  });

  it("maps 'inline-radio' to a radio enum", () => {
    expect(shape(leaf({ variant: 'minimal' }, { variant: { control: 'inline-radio', options: ['default', 'minimal'] } }, 'variant')))
      .toEqual({ kind: 'enum', default: 'minimal', options: options('default', 'minimal'), control: 'radio', meta: choiceMeta('default', 'minimal') });
  });

  it("carries a control's icons onto the options they name", () => {
    const argTypes = {
      status: { control: { type: 'inline-radio', icons: { ok: 'ui:gradeSuccess', bad: 'ui:error' } }, options: ['ok', 'bad', 'meh'] },
    };
    expect(leaf({ status: 'ok' }, argTypes, 'status')?.annotations.options).toEqual([
      { value: 'ok', label: 'ok', icon: 'ui:gradeSuccess' },
      { value: 'bad', label: 'bad', icon: 'ui:error' },
      { value: 'meh', label: 'meh' },
    ]);
  });

  it('drops a bare icon name and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const argTypes = { tone: { control: { type: 'radio', icons: { ok: 'statusOkBare', bad: 'statusOkBare' } }, options: ['ok', 'bad'] } };
    expect(leaf({ tone: 'ok' }, argTypes, 'tone')?.annotations.options).toEqual([
      { value: 'ok', label: 'ok' },
      { value: 'bad', label: 'bad' },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"statusOkBare" is not qualified');
    warn.mockRestore();
  });

  it("maps 'radio' to a radio enum", () => {
    expect(leaf({ size: 'sm' }, { size: { control: 'radio', options: ['sm', 'md'] } }, 'size')?.annotations.control).toBe('radio');
  });

  it("maps 'select' to an enum", () => {
    expect(shape(leaf({ font: 'serif' }, { font: { control: 'select', options: ['sans', 'serif'] } }, 'font')))
      .toEqual({ kind: 'enum', default: 'serif', options: options('sans', 'serif'), meta: choiceMeta('sans', 'serif') });
  });

  it('draws options that are not strings as a choice of their string forms', () => {
    for (const control of ['select', 'radio', undefined]) {
      const node = leaf({ size: 12 }, { size: { ...(control ? { control } : {}), options: [8, 12, 16] } }, 'size');
      expect(node).toMatchObject({ kind: 'enum', default: '12', annotations: { options: options('8', '12', '16') } });
    }
    expect(leaf({ at: null }, { at: { control: 'select', options: ['auto', 0, null] } }, 'at'))
      .toMatchObject({ kind: 'enum', default: 'null', annotations: { options: options('auto', '0', 'null') } });
  });

  it('warns, and falls back to the value, for options no enum can tell apart', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(shape(leaf({ n: 1 }, { n: { control: 'select', options: [1, '1'] } }, 'n'))).toEqual({ kind: 'number', default: 1 });
    expect(shape(leaf({ o: { a: 1 } }, { o: { control: 'radio', options: [{ a: 1 }, { a: 2 }] } }, 'o')))
      .toEqual({ kind: 'json', default: { a: 1 } });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]?.[0]).toMatch(/"n" control's options/);
    warn.mockRestore();
  });

  it('maps options with no control to an enum', () => {
    expect(shape(leaf({ mode: '2d' }, { mode: { options: ['1d', '2d'] } }, 'mode')))
      .toEqual({ kind: 'enum', default: '2d', options: options('1d', '2d'), meta: choiceMeta('1d', '2d') });
  });

  it("maps 'boolean' and 'switch'", () => {
    expect(shape(leaf({ on: true }, { on: { control: 'boolean' } }, 'on'))).toEqual({ kind: 'boolean', default: true });
    expect(shape(leaf({ on: false }, { on: { control: 'switch' } }, 'on')))
      .toEqual({ kind: 'boolean', default: false, control: 'switch' });
  });

  it("maps 'text' and 'textarea' to a string", () => {
    expect(shape(leaf({ a: 'x' }, { a: { control: 'text' } }, 'a'))).toEqual({ kind: 'string', default: 'x' });
    expect(shape(leaf({ a: 'x' }, { a: { control: 'textarea' } }, 'a'))).toEqual({ kind: 'string', default: 'x', control: 'textarea' });
  });

  it('maps a number control, bounded or not, to a typed input', () => {
    expect(shape(leaf({ min: 0 }, { min: { control: { type: 'number' } } }, 'min'))).toEqual({ kind: 'number', default: 0 });
    expect(shape(leaf({ k: 1.5 }, { k: { control: { type: 'number', step: 0.1 } } }, 'k')))
      .toEqual({ kind: 'number', default: 1.5, step: 0.1 });
    expect(shape(leaf({ w: 200 }, { w: { control: { type: 'number', min: 100, max: 800, step: 20 } } }, 'w')))
      .toEqual({ kind: 'number', default: 200, min: 100, max: 800, step: 20, control: 'input' });
  });

  it('keeps the bounds of a control object with no type over a number arg', () => {
    expect(shape(leaf({ size: 4 }, { size: { control: { min: 0, max: 10, step: 1 } } }, 'size')))
      .toEqual({ kind: 'number', default: 4, min: 0, max: 10, step: 1, control: 'input' });
    expect(shape(leaf({}, { size: { type: { name: 'number' }, control: { min: 2 } } }, 'size')))
      .toEqual({ kind: 'number', default: undefined, clearable: true, min: 2 });
  });

  it('keeps a lone finite bound, as Storybook does', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(shape(leaf({ n: 4 }, { n: { control: { type: 'number', min: 0 } } }, 'n'))).toEqual({ kind: 'number', default: 4, min: 0 });
    expect(shape(leaf({ n: 4 }, { n: { control: { type: 'number', max: 9 } } }, 'n'))).toEqual({ kind: 'number', default: 4, max: 9 });
    expect(shape(leaf({ n: 4 }, { n: { control: { type: 'range', min: 1 } } }, 'n')))
      .toEqual({ kind: 'number', default: 4, min: 1, control: 'slider' });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('drops bounds labkit cannot hold, an endless, unreadable or reversed pair, keeps the control, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const [min, max] of [[0, Infinity], [Number.NaN, 10], [100, 0], [Number.NaN, undefined]]) {
      warn.mockClear();
      expect(shape(leaf({ size: 4 }, { size: { control: { type: 'range', min, max } } }, 'size')))
        .toEqual({ kind: 'number', default: 4, control: 'slider' });
      expect(shape(leaf({ size: 4 }, { size: { control: { type: 'number', min, max } } }, 'size')))
        .toEqual({ kind: 'number', default: 4 });
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn.mock.calls[0]?.[0]).toMatch(/"size" control's bounds/);
    }
    warn.mockClear();
    leaf({ size: 4 }, { size: { control: { type: 'range', min: 0, max: 10 } } }, 'size');
    leaf({ size: 4 }, { size: { control: { type: 'number' } } }, 'size');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("maps 'range' and 'slider' to a slider", () => {
    expect(shape(leaf({ step: 0.01 }, { step: { control: { type: 'range', min: 0.001, max: 0.5, step: 0.001 } } }, 'step')))
      .toEqual({ kind: 'number', default: 0.01, min: 0.001, max: 0.5, step: 0.001, control: 'slider' });
    expect(shape(leaf({ t: 4 }, { t: { control: 'slider' } }, 't'))).toEqual({ kind: 'number', default: 4, control: 'slider' });
  });

  it("maps 'object' to a json leaf", () => {
    const keys = [{ label: '⌘' }, { label: 'K' }];
    expect(shape(leaf({ keys }, { keys: { control: 'object' } }, 'keys'))).toEqual({ kind: 'json', default: keys });
  });

  describe('an object arg whose argType gives its shape', () => {
    const at = { name: 'number' } as const;
    const tick = { name: 'object', value: { at, label: { name: 'string' } } } as const;

    it('edits an object field by field, keeping the arg whole', () => {
      const node = leaf({ tick: { at: 2, extra: 1 } }, { tick: { control: 'object', type: tick } }, 'tick');
      expect(node?.kind).toBe('object');
      expect(node?.default).toEqual({ at: 2, extra: 1 });
      expect(Object.keys((node?.annotations as { children?: object } | undefined)?.children ?? {})).toEqual(['at', 'label']);
    });

    it('edits an array entry by entry', () => {
      const ticks = [{ at: 1 }, { at: 2 }];
      const node = leaf({ ticks }, { ticks: { type: { name: 'array', value: tick } } }, 'ticks');
      expect(node?.kind).toBe('list');
      expect(node?.default).toEqual(ticks);
      expect((node?.annotations as { item?: { kind: string } } | undefined)?.item?.kind).toBe('object');
    });

    it('holds a fixed-length array to its length', () => {
      const node = leaf({ bounds: [1, 2] }, { bounds: { type: { name: 'array', value: at, min: 2, max: 2 } } }, 'bounds');
      expect(node?.kind).toBe('list');
      expect(node?.annotations).toMatchObject({ minItems: 2, maxItems: 2 });
    });

    it('leaves an array given only a fewest open above', () => {
      const node = leaf({ stops: [1, 2, 3] }, { stops: { type: { name: 'array', value: at, min: 1 } } }, 'stops');
      expect(node?.default).toEqual([1, 2, 3]);
      const { minItems, maxItems } = node?.annotations as { minItems?: number; maxItems?: number };
      expect([minItems, maxItems]).toEqual([1, undefined]);
    });

    const display = {
      name: 'union',
      value: [
        { name: 'object', value: { kind: { name: 'enum', value: ['fraction'] }, mixed: { name: 'boolean' } } },
        { name: 'object', value: { kind: { name: 'enum', value: ['fraction'] }, of: { name: 'enum', value: ['π', 'e'] } } },
        { name: 'object', value: { kind: { name: 'enum', value: ['decimal'] }, places: at } },
      ],
    } as const;
    const variants = (node: ConfigNode<unknown> | undefined) =>
      (node?.annotations as { tag: string; variants: Record<string, { children: object }> });

    it('edits a union of objects as a choice of the field each pins, one variant per string', () => {
      const node = leaf({ display: { kind: 'decimal', places: 2 } }, { display: { control: 'object', type: display } }, 'display');
      expect(node?.kind).toBe('union');
      expect(node?.default).toEqual({ kind: 'decimal', places: 2 });
      const { tag, variants: byName } = variants(node);
      expect(tag).toBe('kind');
      expect(Object.keys(byName)).toEqual(['fraction', 'decimal']);
      expect(Object.keys(byName.fraction!.children)).toEqual(['mixed', 'of']);
    });

    it('picks the tag that distinguishes the most members', () => {
      const type = {
        name: 'union',
        value: ['circle', 'rect'].map((kind) => ({
          name: 'object',
          value: {
            family: { name: 'enum', value: ['shape'] },
            kind: { name: 'enum', value: [kind] },
            size: at,
          },
        } as const)),
      } as const;
      const node = leaf({ shape: { family: 'shape', kind: 'circle', size: 2 } }, { shape: { type } }, 'shape');
      expect(variants(node).tag).toBe('kind');
      expect(Object.keys(variants(node).variants)).toEqual(['circle', 'rect']);
    });

    it('starts a union at its first variant when the arg names none of them', () => {
      expect(leaf({ display: { kind: 'roman' } }, { display: { type: display } }, 'display')?.default).toEqual({ kind: 'fraction' });
    });

    it('never tags a union by a key holding a dot, which would read as a path', () => {
      const typed = (extra: Record<string, unknown>) => ({
        name: 'union',
        value: ['linear', 'radial'].map((kind) => ({
          name: 'object',
          value: { 'paint.type': { name: 'enum', value: [kind] }, paint: { name: 'string' }, ...extra },
        })),
      }) as never;
      const fill = { 'paint.type': 'radial', paint: 'red' };
      expect(shape(leaf({ fill }, { fill: { type: typed({}) } }, 'fill'))).toEqual({ kind: 'json', default: fill });
      const two = typed({}) as { value: { value: Record<string, unknown> }[] };
      two.value.forEach((member, i) => { member.value.kind = { name: 'enum', value: ['ab'[i]] }; });
      expect(variants(leaf({ fill: { ...fill, kind: 'b' } }, { fill: { type: two as never } }, 'fill')).tag).toBe('kind');
    });

    it('falls back to a json leaf for a shape no control edits', () => {
      const loose = { name: 'union', value: [{ name: 'number' }, { name: 'string' }] } as const;
      expect(shape(leaf({ box: { w: 1 } }, { box: { control: 'object', type: loose } }, 'box'))).toEqual({ kind: 'json', default: { w: 1 } });
    });
  });

  it('hides a leaf with control: false or a disabled table row', () => {
    expect(shape(leaf({ n: 2 }, { n: { control: false } }, 'n'))).toEqual({ kind: 'number', default: 2, hidden: true });
    expect(shape(leaf({ c: 'x' }, { c: { table: { disable: true } } }, 'c'))).toEqual({ kind: 'string', default: 'x', hidden: true });
  });

  it('carries name and description', () => {
    const argTypes = {
      thumbCount: { name: 'Thumb count', description: 'How many thumbs.', control: { type: 'range', min: 1, max: 8, step: 1 } },
    };
    expect(shape(leaf({ thumbCount: 3 }, argTypes, 'thumbCount'))).toEqual({
      kind: 'number',
      default: 3,
      min: 1,
      max: 8,
      step: 1,
      control: 'slider',
      name: 'Thumb count',
      description: 'How many thumbs.',
    });
  });

  describe('keeps an arg exactly, whatever the control kind', () => {
    it("keeps Powerline FlushNoGap's gap: 0 under a text control", () => {
      expect(shape(leaf({ gap: 0 }, { gap: { control: 'text' } }, 'gap'))).toEqual({ kind: 'string', default: 0 });
    });

    it('keeps a null arg under a text control', () => {
      expect(argsToSchema({ separator: null }, { separator: { control: 'text' } }).defaults()).toEqual({ separator: null });
    });

    it('keeps a mistyped arg under number, boolean and enum controls', () => {
      const schema = argsToSchema(
        { n: '4', on: 'yes', mode: 3 },
        { n: { control: { type: 'number' } }, on: { control: 'switch' }, mode: { control: 'select', options: ['a', 'b'] } },
      );
      expect(schema.defaults()).toEqual({ n: '4', on: 'yes', mode: 3 });
    });
  });

  describe('a control with no arg', () => {
    const only = (argType: Parameters<typeof argsToSchema>[1][string]) => argsToSchema({}, { k: argType });

    it.each([
      ['radio', { control: 'radio', options: ['a', 'b'] }, 'enum'],
      ['inline-radio', { control: 'inline-radio', options: ['a', 'b'] }, 'enum'],
      ['select', { control: 'select', options: ['a', 'b'] }, 'enum'],
      ['options alone', { options: ['a', 'b'] }, 'enum'],
      ['boolean', { control: 'boolean' }, 'boolean'],
      ['switch', { control: 'switch' }, 'boolean'],
      ['number', { control: { type: 'number' } }, 'number'],
      ['range', { control: { type: 'range', min: 0, max: 20, step: 0.5 } }, 'number'],
      ['bounded number', { control: { type: 'number', min: 1, max: 50, step: 1 } }, 'number'],
      ['text', { control: 'text' }, 'string'],
      ['textarea', { control: 'textarea' }, 'string'],
      ['type boolean', { type: { name: 'boolean' } }, 'boolean'],
      ['type string', { type: { name: 'string' } }, 'string'],
      ['type enum', { type: { name: 'enum', value: ['a', 'b'] } }, 'enum'],
      ['type number', { type: { name: 'number' } }, 'number'],
    ] as const)('%s gets a leaf defaulting to undefined', (_, argType, kind) => {
      const schema = only(argType);
      expect((schema.nodes.k as ConfigNode<unknown> | undefined)?.kind).toBe(kind);
      expect(Object.hasOwn(schema.defaults() as object, 'k')).toBe(true);
      expect((schema.defaults() as Record<string, unknown>).k).toBeUndefined();
    });

    it.each([
      ['slider', { control: 'slider' }],
      ['object', { control: 'object' }],
      ['type object', { type: { name: 'object', value: { a: { name: 'number' } } } }],
    ] as const)('%s is omitted', (_, argType) => {
      expect(Object.keys(only(argType).nodes)).toEqual([]);
    });
  });

  describe('controls.matchers', () => {
    const matchers = { color: /(background|color)$/i, date: /Date$/i };
    const kinds = (args: Record<string, unknown>, argTypes: Parameters<typeof argsToSchema>[1] = {}) =>
      Object.fromEntries(
        Object.entries(argsToSchema(args, argTypes, matchers).nodes).map(([k, n]) => [k, (n as ConfigNode<unknown>).kind]),
      );

    it('makes a string arg whose name matches `color` a color leaf, keeping its default', () => {
      const schema = argsToSchema({ backgroundColor: '#ff0000', label: 'hi' }, {}, matchers);
      expect(shape(schema.nodes.backgroundColor as ConfigNode<unknown>)).toEqual({ kind: 'color', default: '#ff0000' });
      expect((schema.nodes.label as ConfigNode<unknown>).kind).toBe('string');
    });

    it('applies to an argType that names no control, and carries its annotations', () => {
      const schema = argsToSchema({ iconColor: 'red' }, { iconColor: { description: 'Ink' } }, matchers);
      expect(shape(schema.nodes.iconColor as ConfigNode<unknown>)).toEqual({ kind: 'color', default: 'red', description: 'Ink' });
    });

    it('leaves an arg whose argType names a control, or offers options, or is not a string', () => {
      expect(
        kinds(
          { textColor: 'red', fillColor: 'red', strokeColor: 3 },
          { textColor: { control: 'text' }, fillColor: { options: ['red', 'blue'] } },
        ),
      ).toEqual({ textColor: 'string', fillColor: 'enum', strokeColor: 'number' });
    });

    it('makes a string arg whose argType names the color control a color leaf, matcher or not', () => {
      expect(shape(leaf({ ink: '#00ff00' }, { ink: { control: 'color' } }, 'ink'))).toEqual({ kind: 'color', default: '#00ff00' });
      expect(shape(leaf({ ink: '#00ff00' }, { ink: { control: { type: 'color' } } }, 'ink'))).toEqual({ kind: 'color', default: '#00ff00' });
    });

    it('leaves a `date` match as a string, which has no date leaf in labkit', () => {
      expect(kinds({ startDate: '2026-01-01' })).toEqual({ startDate: 'string' });
    });
  });

  it('skips an argType with no arg and no control', () => {
    expect(Object.keys(argsToSchema({}, { onInput: { table: { disable: true } } }).nodes)).toEqual([]);
  });

  it('omits a function arg even when its argType names a control', () => {
    expect(Object.keys(argsToSchema({ onClick: () => {} }, { onClick: { control: false } }).nodes)).toEqual([]);
  });

  describe('conditional controls', () => {
    const args = { showGrid: false, gridDivisions: 3, mode: 'a' };
    const shownWhen = (argTypes: Parameters<typeof argsToSchema>[1], key: string, config: Record<string, unknown>) => {
      const node = argsToSchema(args, argTypes).nodes[key] as ConfigNode<unknown>;
      return node.options.showIf ? node.options.showIf(config) : true;
    };

    it('shows a control only while the arg its `if` names is truthy', () => {
      const argTypes = { gridDivisions: { control: 'number', if: { arg: 'showGrid' } } } as const;
      expect(shownWhen(argTypes, 'gridDivisions', { showGrid: false })).toBe(false);
      expect(shownWhen(argTypes, 'gridDivisions', { showGrid: true })).toBe(true);
    });

    it('honors truthy: false, exists, eq and neq', () => {
      const at = (condition: Record<string, unknown>, config: Record<string, unknown>) =>
        shownWhen({ gridDivisions: { control: 'number', if: { arg: 'mode', ...condition } } }, 'gridDivisions', config);
      expect(at({ truthy: false }, { mode: '' })).toBe(true);
      expect(at({ truthy: false }, { mode: 'a' })).toBe(false);
      expect(at({ exists: true }, { mode: 'a' })).toBe(true);
      const absent = (condition: Record<string, unknown>, config: Record<string, unknown>) =>
        shownWhen({ gridDivisions: { control: 'number', if: { arg: 'absent', ...condition } } }, 'gridDivisions', config);
      expect(absent({ exists: true }, {})).toBe(false);
      expect(absent({ exists: false }, {})).toBe(true);
      expect(absent({ exists: true }, { absent: 1 })).toBe(true);
      expect(at({ eq: 'b' }, { mode: 'b' })).toBe(true);
      expect(at({ eq: 'b' }, { mode: 'a' })).toBe(false);
      expect(at({ neq: 'b' }, { mode: 'a' })).toBe(true);
      expect(at({ neq: 'b' }, { mode: 'b' })).toBe(false);
    });

    it('ignores an eq or neq given as undefined, as Storybook does', () => {
      const at = (condition: Record<string, unknown>, config: Record<string, unknown>) =>
        shownWhen({ gridDivisions: { control: 'number', if: { arg: 'mode', ...condition } } }, 'gridDivisions', config);
      expect(at({ eq: undefined, truthy: false }, { mode: '' })).toBe(true);
      expect(at({ eq: undefined, truthy: false }, { mode: 'a' })).toBe(false);
      expect(at({ neq: undefined }, { mode: 'a' })).toBe(true);
      expect(at({ neq: undefined }, { mode: '' })).toBe(false);
    });

    it('compares eq and neq as data, as Storybook does, so an array or object can match', () => {
      const at = (condition: Record<string, unknown>, config: Record<string, unknown>) =>
        shownWhen({ gridDivisions: { control: 'number', if: { arg: 'mode', ...condition } } }, 'gridDivisions', config);
      expect(at({ eq: [1, 2] }, { mode: [1, 2] })).toBe(true);
      expect(at({ eq: { a: 1 } }, { mode: { a: 1 } })).toBe(true);
      expect(at({ neq: [1, 2] }, { mode: [1, 2] })).toBe(false);
      expect(at({ eq: [1, 2] }, { mode: [2, 1] })).toBe(false);
      const [own, absent] = [{ in: { detail: undefined } }, { in: {} }];
      for (const [test, mode, same] of [[own, own, true], [own, absent, false], [absent, own, false], [absent, absent, true]] as const) {
        expect(at({ eq: test }, { mode })).toBe(same);
        expect(at({ neq: test }, { mode })).toBe(!same);
      }
    });

    it("reads an arg with no control, or one config holds nothing for, as the story's own", () => {
      const withIcon = { icon: createElement('span'), iconPosition: 'start' };
      const argTypes = { iconPosition: { control: 'radio', options: ['start', 'end'], if: { arg: 'icon' } } } as const;
      const node = argsToSchema(withIcon, argTypes).nodes.iconPosition as ConfigNode<unknown>;
      expect(node.options.showIf?.({ iconPosition: 'start' })).toBe(true);
      expect(shownWhen({ gridDivisions: { control: 'number', if: { arg: 'mode' } } }, 'gridDivisions', { mode: undefined })).toBe(true);
    });

    it('compares a choice of non-string options by the option the config value stands for', () => {
      const argTypes = {
        size: { control: 'select', options: [8, 12] },
        gap: { control: 'number', if: { arg: 'size', eq: 12 } },
      } as const;
      const node = argsToSchema({ size: 8, gap: 1 }, argTypes).nodes.gap as ConfigNode<unknown>;
      expect(node.options.showIf?.({ size: '12' })).toBe(true);
      expect(node.options.showIf?.({ size: '8' })).toBe(false);
    });

    it('reads a global condition under the globals the story renders with', () => {
      const argTypes = { gridDivisions: { control: 'number', if: { global: 'theme', eq: 'dark' } } } as const;
      let theme = 'light';
      const node = argsToSchema(args, argTypes, {}, undefined, () => theme).nodes.gridDivisions as ConfigNode<unknown>;
      expect(node.options.showIf?.({})).toBe(false);
      theme = 'dark';
      expect(node.options.showIf?.({})).toBe(true);
    });
  });
});

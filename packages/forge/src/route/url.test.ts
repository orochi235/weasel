import { sentPart, withUnsent } from '../csf/portSafe';
import { decodeJson, encodeJson } from './knobJson';
import { pref, type PrefObject } from '@weasel-js/prefs-schema';
import { describeSchema, schemaFromDescription } from '../protocol/schema';
import { f } from '@weasel-js/labkit/config';
import { describe, expect, it } from 'vitest';
import { argsToSchema } from '../csf/argsToSchema';
import {
  decodeKnob,
  encodeKnob,
  formatRoute,
  knobParams,
  knobPaths,
  knobsToParams,
  paramsToKnobs,
  paramsToPins,
  parseRoute,
  pinParams,
  reservedParams,
  sameKnob,
  storyHref,
  withoutPins,
} from './url';

const schema = f.schema({
  label: f.string('Save'),
  size: f.number(12),
  dark: f.boolean(false),
  tone: f.enum('neutral', ['neutral', 'accent']),
  ink: f.color('#000000'),
  tags: f.list(['a']),
  free: f.value(3),
  look: f.group({ px: f.number(4), round: f.boolean(true), inner: f.group({ name: f.string('x') }) }),
});

describe('parseRoute / formatRoute', () => {
  it('reads the story and its params from one hash', () => {
    expect(parseRoute('#/kit-button--primary?label=Go&look.px=8')).toEqual({
      story: 'kit-button--primary',
      params: { label: 'Go', 'look.px': '8' },
    });
  });

  it('names no story for a hash in any other form', () => {
    expect(parseRoute('#kit-button')).toEqual({ story: null, params: {} });
    expect(parseRoute('')).toEqual({ story: null, params: {} });
    expect(parseRoute('#/?a=1').story).toBeNull();
  });

  it('survives a malformed escape in the story id', () => {
    expect(parseRoute('#/%E0%A4%A').story).toBeNull();
  });

  it('round-trips ids and values that need escaping', () => {
    const route = { story: 'a b/c?d', params: { label: 'x & y=z', 'look.px': '4', t: '1.5' } };
    expect(parseRoute(formatRoute(route))).toEqual(route);
  });

  it('formats a bare hash when there are no params', () => {
    expect(formatRoute({ story: 'a', params: {} })).toBe('#/a');
  });

  it('leaves an index id’s colon readable, and still reads the encoded form', () => {
    expect(formatRoute({ story: 'ui-button:index', params: {} })).toBe('#/ui-button:index');
    expect(parseRoute('#/ui-button%3Aindex').story).toBe('ui-button:index');
  });
});

describe('reserved params', () => {
  it('keeps t out of the knobs and in the reserved set', () => {
    const params = { t: '2', label: 'Go', $globals: 'x' };
    expect(knobParams(params)).toEqual({ label: 'Go' });
    expect(reservedParams(params)).toEqual({ t: '2', $globals: 'x' });
  });

  it('never reads t as a knob, even when the story has an arg named t', () => {
    expect(paramsToKnobs(f.schema({ t: f.number(0) }), { t: '5' })).toEqual({});
  });

  it('never writes an arg named t, which would read back as the playhead', () => {
    const schema = f.schema({ t: f.number(0), label: f.string('') });
    expect(knobsToParams(schema, { t: 5, label: 'Go' })).toEqual({ label: 'Go' });
    expect(knobPaths(schema).map(({ path }) => path)).toEqual(['label']);
  });
});

describe('decodeKnob', () => {
  const leaf = (kind: string | null, def: unknown, options?: string[]) => ({
    kind,
    default: def,
    ...(options ? { annotations: { options: options.map((value) => ({ value })) } } : {}),
  });

  it('reads numbers, refusing what is not one', () => {
    expect(decodeKnob('8', leaf('number', 0))).toEqual({ value: 8 });
    expect(decodeKnob('-1.5', leaf('number', 0))).toEqual({ value: -1.5 });
    expect(decodeKnob('Infinity', leaf('number', 0))).toEqual({ value: Infinity });
    expect(decodeKnob('wide', leaf('number', 0))).toBeUndefined();
    expect(decodeKnob('', leaf('number', 0))).toBeUndefined();
  });

  it('reads booleans, with a bare param as true', () => {
    expect(decodeKnob('true', leaf('boolean', false))).toEqual({ value: true });
    expect(decodeKnob('0', leaf('boolean', true))).toEqual({ value: false });
    expect(decodeKnob('', leaf('boolean', false))).toEqual({ value: true });
    expect(decodeKnob('yes', leaf('boolean', false))).toBeUndefined();
  });

  it('accepts only an enum option the leaf lists', () => {
    expect(decodeKnob('accent', leaf('enum', 'neutral', ['neutral', 'accent']))).toEqual({ value: 'accent' });
    expect(decodeKnob('loud', leaf('enum', 'neutral', ['neutral', 'accent']))).toBeUndefined();
  });

  it('checks a list shape and accepts any valid JSON for a JSON leaf', () => {
    expect(decodeKnob('["x","y"]', leaf('list', []))).toEqual({ value: ['x', 'y'] });
    expect(decodeKnob('[1]', leaf('list', []))).toBeUndefined();
  });

  it('reads a list of numbers or booleans by what its entry holds', () => {
    const numbers = f.list([1], f.number(0));
    expect(decodeKnob('[2,3]', numbers)).toEqual({ value: [2, 3] });
    expect(decodeKnob('["x"]', numbers)).toBeUndefined();
    expect(decodeKnob('[true]', f.list([false], f.boolean(false)))).toEqual({ value: [true] });
    expect(decodeKnob('{"a":1}', leaf('json', { a: 0 }))).toEqual({ value: { a: 1 } });
    expect(decodeKnob('[1]', leaf('json', { a: 0 }))).toEqual({ value: [1] });
    expect(decodeKnob('{oops', leaf('json', {}))).toBeUndefined();
  });

  it("refuses an object, union, list or map param whose fields, tag or entries the leaf's own do not hold", () => {
    const pos = f.object({ x: f.number(0), label: f.string('a') });
    expect(decodeKnob('{"x":3}', pos)).toEqual({ value: { x: 3 } });
    expect(decodeKnob('{"x":"abc"}', pos)).toBeUndefined();
    expect(decodeKnob('[1]', pos)).toBeUndefined();
    const look = f.union('kind', { solid: f.object({ width: f.number(1) }), dashed: f.object({ gap: f.number(2) }) });
    expect(decodeKnob('{"kind":"dashed","gap":4}', look)).toEqual({ value: { kind: 'dashed', gap: 4 } });
    expect(decodeKnob('{"kind":"nope"}', look)).toBeUndefined();
    expect(decodeKnob('{"kind":"solid","width":"wide"}', look)).toBeUndefined();
    const points = f.list([{ x: 0, label: 'a' }], pos);
    expect(decodeKnob('[{"x":1}]', points)).toEqual({ value: [{ x: 1 }] });
    expect(decodeKnob('[{"x":true}]', points)).toBeUndefined();
    const sizes = f.map({ a: 1 }, f.number(0));
    expect(decodeKnob('{"b":2}', sizes)).toEqual({ value: { b: 2 } });
    expect(decodeKnob('{"b":"2"}', sizes)).toBeUndefined();
  });

  it('reads a union by a dotted tag, holding the fields beside the tag to their leaves and their ranges', () => {
    const paint = f.union('paint.type', {
      linear: f.object({ angle: f.number(0).range(0, 90) }),
      radial: f.object({ paint: f.object({ radius: f.number(1) }) }),
    });
    expect(decodeKnob('{"paint":{"type":"radial","radius":3}}', paint)).toEqual({ value: { paint: { type: 'radial', radius: 3 } } });
    expect(decodeKnob('{"paint":{"type":"radial","radius":"x"}}', paint)).toBeUndefined();
    expect(decodeKnob('{"paint":{"type":"linear"},"angle":200}', paint)).toEqual({ value: { paint: { type: 'linear' }, angle: 90 } });
    expect(decodeKnob('{"paint.type":"radial"}', paint)).toBeUndefined();
  });

  it('refuses a list shorter or longer than its leaf allows, nested ones included', () => {
    const point = f.list([0, 0], f.number(0)).count(2, 2);
    expect(decodeKnob('[5]', point)).toBeUndefined();
    expect(decodeKnob('[5,6,7]', point)).toBeUndefined();
    expect(decodeKnob('[5,6]', point)).toEqual({ value: [5, 6] });
    expect(decodeKnob('{"at":[5]}', f.object({ at: point }))).toBeUndefined();
  });

  it('reads a list entry the story keeps in its frame, whatever its leaf holds', () => {
    expect(decodeKnob('["x",{"$unsent":["1"]}]', f.list(['a']))).toEqual({ value: ['x', { $unsent: ['1'] }] });
    expect(decodeKnob('["x",{"other":["1"]}]', f.list(['a']))).toBeUndefined();
  });

  it('reads an unset entry of a list or map only where its leaf is clearable', () => {
    const raw = '~[{"$type":"undefined","value":null},24]';
    expect(decodeKnob(raw, f.list([12, 24], f.number(12).clearable()))).toEqual({ value: [undefined, 24] });
    expect(decodeKnob(raw, f.list([12, 24], f.number(12)))).toBeUndefined();
    expect(decodeKnob('~{"a":{"$type":"undefined","value":null}}', f.map({ a: 1 }, f.number(12).clearable()))).toEqual({ value: { a: undefined } });
  });

  it('falls back to the type of the default for a leaf with no declared kind, or a custom one', () => {
    expect(decodeKnob('7', leaf(null, 3))).toEqual({ value: 7 });
    expect(decodeKnob('false', leaf('my-toggle', true))).toEqual({ value: false });
    expect(decodeKnob('anything', leaf('my-thing', undefined))).toBeUndefined();
  });
});

describe('knobsToParams', () => {
  it('writes a cleared clearable leaf as an empty param, which reads back cleared', () => {
    const schema = f.schema({ size: f.number(12).clearable(), count: f.number(1) });
    const params = knobsToParams(schema, { size: undefined, count: 1 });
    expect(params).toEqual({ size: '' });
    expect(paramsToKnobs(schema, params)).toEqual({ size: undefined });
    expect(knobsToParams(schema, { count: 1 })).toEqual({});
    expect(paramsToKnobs(schema, { count: '' })).toEqual({});
  });

  it('compares a story arg holding a cycle to its default, after a port has cloned it, without throwing', () => {
    const tree: Record<string, unknown> = { name: 'root' };
    tree.self = tree;
    const csf = argsToSchema({ tree, label: 'x' }, {}, {});
    expect(knobsToParams(csf, structuredClone(csf.defaults()))).toEqual({});
  });

  it('writes only the leaves that differ from their defaults, grouped ones by dotted path', () => {
    const config = {
      ...schema.defaults(),
      size: 20,
      tone: 'accent',
      tags: ['a', 'b'],
      look: { px: 4, round: false, inner: { name: 'y' } },
    };
    expect(knobsToParams(schema, config)).toEqual({
      size: '20',
      tone: 'accent',
      tags: '["a","b"]',
      'look.round': 'false',
      'look.inner.name': 'y',
    });
  });

  it('writes nothing for a config at its defaults, or one missing keys', () => {
    expect(knobsToParams(schema, schema.defaults())).toEqual({});
    expect(knobsToParams(schema, {})).toEqual({});
  });

  it('writes a JSON knob set to null, which reads back null rather than the default', () => {
    const json = f.schema({ flag: f.custom('json', true as unknown), options: f.custom('json', {} as unknown) });
    const config = { flag: 'true', options: null };
    expect(paramsToKnobs(json, knobsToParams(json, config))).toEqual(config);
    const params = knobsToParams(json, { flag: null });
    expect(params).toEqual({ flag: 'null' });
    expect(paramsToKnobs(json, params)).toEqual({ flag: null });
  });

  it('leaves out a structured knob JSON cannot write, rather than throwing', () => {
    const json = f.schema({ tree: f.custom('json', {} as unknown), size: f.number(1) });
    const tree: Record<string, unknown> = {};
    tree.self = tree;
    expect(knobsToParams(json, { tree, size: 2 })).toEqual({ size: '2' });
    expect(encodeKnob({ n: 1n })).toBeUndefined();
  });

  it('leaves out forge’s own $globals pins', () => {
    const withGlobals = f.schema({ size: f.number(1), $globals: f.group({ mode: f.string('lab') }) });
    expect(knobsToParams(withGlobals, { size: 1, $globals: { mode: 'dark' } })).toEqual({});
  });
});

describe('paramsToKnobs', () => {
  it('coerces each param by its leaf and skips what does not parse or names no leaf', () => {
    expect(
      paramsToKnobs(schema, {
        size: '20',
        dark: 'true',
        tone: 'loud',
        'look.px': '9',
        'look.inner.name': 'z',
        free: 'nope',
        missing: '1',
        t: '3',
      }),
    ).toEqual({ size: 20, dark: true, 'look.px': 9, 'look.inner.name': 'z' });
  });

  it('reads a knob named for a key every object inherits only from a param of that name', () => {
    const odd = f.schema({ constructor: f.number(1), toString: f.string('s') });
    expect(paramsToKnobs(odd, parseRoute('#/x').params)).toEqual({});
    expect(paramsToKnobs(odd, parseRoute('#/x?constructor=4').params)).toEqual({ constructor: 4 });
  });

  it('round-trips with knobsToParams', () => {
    const config = { ...schema.defaults(), label: 'a=b&c', ink: '#ff0000', look: { px: 0, round: true, inner: { name: 'x' } } };
    const knobs = paramsToKnobs(schema, knobsToParams(schema, config));
    expect(knobs).toEqual({ label: 'a=b&c', ink: '#ff0000', 'look.px': 0 });
  });

  it('marks an enum value its options do not list, and reads it back as it was, type and all', () => {
    const csf = argsToSchema({ size: 'small' }, { size: { control: 'select', options: ['small', 'large', '~odd', '~"x"', 2] } });
    const link = (size: unknown) => knobsToParams(csf, { size });
    expect(link('large')).toEqual({ size: 'large' });
    expect(link('~odd')).toEqual({ size: '~odd' });
    expect(link('auto')).toEqual({ size: '~"auto"' });
    for (const size of ['large', '~odd', '~"x"', 'x', 'auto', '~~2', 3, null, true]) expect(paramsToKnobs(csf, link(size))).toEqual({ size });
    expect(paramsToKnobs(csf, { size: 'auto' })).toEqual({});
    expect(paramsToKnobs(csf, { size: '~auto' })).toEqual({});
  });

  it('reads a CSF story’s args by their control types', () => {
    const csf = argsToSchema(
      { variant: 'primary', count: 1, open: false },
      { variant: { control: 'select', options: ['primary', 'ghost'] }, count: { control: { type: 'range', min: 0, max: 5 } } },
    );
    expect(paramsToKnobs(csf, { variant: 'ghost', count: '3', open: '1' })).toEqual({ variant: 'ghost', count: 3, open: true });
    expect(paramsToKnobs(csf, { variant: 'loud' })).toEqual({});
  });
});

describe('storyHref', () => {
  it('builds a link from values, keeping reserved params and refusing reserved knob names', () => {
    expect(storyHref('kit-button--primary', { label: 'Go', 'look.px': 8, t: 1 }, { t: '2.5' })).toBe(
      '#/kit-button--primary?label=Go&look.px=8&t=2.5',
    );
  });

  it('is read back by paramsToKnobs', () => {
    const href = storyHref('s', { size: 20, dark: true, tags: ['q'] });
    expect(paramsToKnobs(schema, parseRoute(href).params)).toEqual({ size: 20, dark: true, tags: ['q'] });
  });
});

describe('pins in the URL', () => {
  const pinned = f.schema({
    label: f.string('Save'),
    $globals: f.group({ mode: f.enum('lab', [{ value: 'lab', label: 'Lab' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]) }),
  });

  it('writes each global as a param named by its pin’s config path, which is never a knob', () => {
    const params = pinParams({ mode: 'dark' });
    expect(params).toEqual({ '$globals.mode': 'dark' });
    expect(knobParams(params)).toEqual({});
    expect(withoutPins({ ...params, t: '2', label: 'Go' })).toEqual({ t: '2', label: 'Go' });
  });

  it('reads back only a pin the schema declares, at a value it offers', () => {
    expect(paramsToPins(pinned, { '$globals.mode': 'dark', '$globals.font': 'serif', label: 'Go' })).toEqual({ '$globals.mode': 'dark' });
    for (const mode of ['sepia', '~"sepia"']) expect(paramsToPins(pinned, { '$globals.mode': mode })).toEqual({});
    expect(paramsToPins(schema, { '$globals.mode': 'dark' })).toEqual({});
  });
});

describe('a number param outside its range', () => {
  const ranged = f.schema({
    size: f.number(5).range(0, 10),
    look: f.object({ px: f.number(4).range(0, 8) }),
  });

  it('is held to the range, as a stored trial is', () => {
    expect(paramsToKnobs(ranged, { size: '99999' })).toEqual({ size: 10 });
    expect(paramsToKnobs(ranged, { size: '-Infinity' })).toEqual({ size: 0 });
    expect(paramsToKnobs(ranged, { look: '{"px":20}' })).toEqual({ look: { px: 8 } });
  });
});

describe('sameKnob', () => {
  it.each([
    [new Date(123), new Date(124)],
    [new Date(NaN), new Date(123)],
    [/a/g, /a/i],
    [new Map([[{ key: 1 }, 2]]), new Map([[{ key: 1 }, 3]])],
    [new Set([1, 2]), new Set([1, 3])],
    [new Uint8Array([1]).buffer, new Uint8Array([2]).buffer],
    [new Uint8Array([1]), new Int8Array([1])],
    [new DataView(new Uint8Array([1]).buffer), new DataView(new Uint8Array([2]).buffer)],
  ])('compares cloned built-ins by contents', (value, different) => {
    expect(sameKnob(value, structuredClone(value))).toBe(true);
    expect(sameKnob(value, different)).toBe(false);
  });

  it('tells the infinities, NaN, and null apart', () => {
    expect(sameKnob(Infinity, -Infinity)).toBe(false);
    expect(sameKnob(NaN, null)).toBe(false);
    expect(sameKnob([Infinity], [null])).toBe(false);
    expect(sameKnob(NaN, NaN)).toBe(true);
    expect(sameKnob({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(sameKnob(0, -0)).toBe(true);
  });

  it('holds a list member that is undefined, where an undefined field is absent', () => {
    expect(sameKnob([1, undefined], [1])).toBe(false);
    expect(sameKnob([undefined], [])).toBe(false);
    expect(sameKnob([1, undefined], [1, undefined])).toBe(true);
    expect(sameKnob(Object.assign(new Array<number>(2), { 1: 1 }), [5, 1])).toBe(false);
    expect(sameKnob({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });

  it('writes a param for a value that differs from its default only as an infinity', () => {
    const endless = f.schema({ reach: f.number(Infinity).endless('never', 'both') });
    expect(knobsToParams(endless, { reach: -Infinity })).toEqual({ reach: '-Infinity' });
  });
});

describe('a story key starting with $', () => {
  const dollar = f.schema({ $tint: f.string('red'), look: f.group({ $px: f.number(1) }) });

  it('is a knob, as only the keys forge owns are not', () => {
    expect(knobPaths(dollar).map((k) => k.path)).toEqual(['$tint', 'look.$px']);
    expect(knobsToParams(dollar, { $tint: 'blue', look: { $px: 2 } })).toEqual({ $tint: 'blue', 'look.$px': '2' });
    expect(paramsToKnobs(dollar, { $tint: 'green' })).toEqual({ $tint: 'green' });
    expect(knobParams({ $tint: 'x', '$globals.mode': 'dark', t: '1' })).toEqual({ $tint: 'x' });
  });
});

it('keeps named array fields in linked JSON knobs', () => {
  const value = Object.assign(['Open'], { '01': undefined, title: 'Menu' });
  expect(decodeJson(encodeJson(value)!)).toEqual(value);
  expect(encodeJson([1, 2])).toBe('[1,2]');

  const open = () => 'open';
  const close = () => 'close';
  const rows = [['Open', open], ['Close', close]];
  const edited = (sentPart(rows)?.value as [unknown[], unknown[]]).reverse();
  edited[0][0] = 'Dismiss';
  const leaf = f.list([], f.list([], f.custom('json', null)));
  const linked = decodeKnob(encodeKnob(edited)!, leaf);
  expect(linked).toBeDefined();
  expect(withUnsent(linked?.value, rows)).toEqual([['Dismiss', close], ['Open', open]]);
});

it('keeps named array fields when an entry is held to its range', () => {
  const leaf = { kind: 'list', default: [], annotations: { item: pref.number('Width', 1, { max: 10 }) } };
  const linked = encodeJson(Object.assign([20, 5], { title: 'Widths' }))!;
  expect(decodeKnob(linked, leaf)).toEqual({ value: Object.assign([10, 5], { title: 'Widths' }) });
});

it('accepts bounds in a public number knob literal', () => {
  expect(decodeKnob('20', { kind: 'number', default: 5, annotations: { min: 1, max: 10 } })).toEqual({ value: 10 });
});

it('keeps scalar storage for object knobs in both document and isolated stories', () => {
  const stroke: PrefObject = {
    kind: 'object', name: 'Stroke', description: '', default: { paint: '#000000', width: 1 },
    children: { paint: pref.string('Paint', '#000000'), width: pref.number('Width', 1, { max: 10 }) },
    fromScalar: (held) => ({ paint: held, width: held === 'wide' ? 20 : 1 }),
  };
  const schema = f.prefs(pref.section('Drawing', { stroke }));
  const rebuilt = schemaFromDescription(describeSchema(schema), { hidden: () => false, errors: () => [] });
  for (const candidate of [schema, rebuilt]) {
    const config = { stroke: '#ff0000' };
    expect(paramsToKnobs(candidate, knobsToParams(candidate, config))).toEqual(config);
  }
  expect(paramsToKnobs(schema, { stroke: '"wide"' })).toEqual({ stroke: { paint: 'wide', width: 10 } });
  expect(decodeKnob('"#ff0000"', f.object({ paint: f.string('#000000') }))).toBeUndefined();
});

it.each([['', 'Small'], ['Medium', 'Small']])('keeps a clear separate from the choices %j and %j', (first, second) => {
  const base = f.schema({ size: f.enum(second, [first, second]) });
  const described = describeSchema(base);
  const size = described.nodes.size;
  if (!size || size.branch) throw new Error('Expected a size knob');
  size.annotations.clearable = true;
  const schema = schemaFromDescription(described, { hidden: () => false, errors: () => [] });
  for (const size of [first, undefined]) {
    const params = knobsToParams(schema, { size });
    expect(paramsToKnobs(schema, params)).toStrictEqual({ size });
  }
});

it('reads an empty-string selection in a clearable preference enum whose default is unset', () => {
  const schema = f.prefs(pref.section('Sizing', {
    size: { ...pref.enum('Size', 'Small', ['Small', '']), clearable: true, default: undefined },
  }));
  expect(paramsToKnobs(schema, knobsToParams(schema, { size: '' }))).toStrictEqual({ size: '' });
});

import { f, isRowEnabled, isRowVisible, resolveAutoConfig, resolveConfigSchema } from '@weasel-js/labkit/config';
import { createAnswerBook } from '../shell/answers';
import { readyKey } from '../shell/readyKey';
import { pref, prefLeafAt, type PrefValueBase } from '@weasel-js/prefs-schema';
import { knobsToParams, paramsToKnobs } from '../route/url';
import { stableStringify } from './messages';
import { describe, expect, it, vi } from 'vitest';
import { answerSchema, describeSchema, schemaActionAt, schemaFromDescription } from './schema';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    motif: PrefValueBase<'motif', { name: string; draw: () => null }>;
    point: PrefValueBase<'point', { x: number }>;
  }
}

const original = f.schema({
  size: f.number(12).range(8, 48).step(1).slider().label('Size'),
  weight: f.enum('regular', ['light', 'regular', 'bold']).radio(),
  grid: f
    .group({
      on: f.boolean(true),
      spacing: f.number(10).showIf((c) => (c.grid as { on: boolean }).on),
    })
    .section('Grid'),
});

const noAnswers = { hidden: () => false, errors: () => [] };

describe('schema descriptions', () => {
  it('survive structured cloning', () => {
    const description = describeSchema(original);
    expect(structuredClone(description)).toEqual(description);
  });

  it('rebuild to the same defaults and controls', () => {
    const rebuilt = schemaFromDescription(structuredClone(describeSchema(original)), noAnswers);
    expect(rebuilt.defaults()).toEqual(original.defaults());
    expect(resolveConfigSchema(rebuilt, []).group).toEqual(resolveConfigSchema(original, []).group);
    expect(resolveConfigSchema(rebuilt, []).sections).toEqual(
      resolveConfigSchema(original, []).sections,
    );
  });

  it('answers showIf in the frame and applies the answer in the workshop', () => {
    const off = { ...original.defaults(), grid: { on: false, spacing: 10 } };
    const { hidden } = answerSchema(original, off);
    expect(hidden).toEqual(['grid.spacing']);
    const rebuilt = schemaFromDescription(describeSchema(original), {
      hidden: (path) => hidden.includes(path),
      errors: () => [],
    });
    const resolved = resolveConfigSchema(rebuilt, []);
    expect(resolved.showIf.get('grid.spacing')?.(off as never)).toBe(false);
  });

  it('answers an enableIf written as code in the frame, and carries a group reset', () => {
    const schema = f.schema({
      on: f.boolean(false),
      size: f.number(1).enableIf((c) => c.on === true),
      look: f.group({ px: f.number(4) }).resettable(),
    });
    const off = { on: false, size: 1, look: { px: 4 } };
    const { disabled } = answerSchema(schema, off);
    expect(disabled).toEqual(['size']);
    expect(answerSchema(schema, { ...off, on: true }).disabled).toEqual([]);
    const rebuilt = schemaFromDescription(structuredClone(describeSchema(schema)), {
      ...noAnswers,
      disabled: (path) => disabled.includes(path),
    });
    const resolved = resolveConfigSchema(rebuilt, []);
    expect(resolved.enableIf?.get('size')?.(off)).toBe(false);
    expect(resolved.group.children.look).toMatchObject({ resettable: true });
  });

  it('carries an auto leaf, quoting it, and answers its autoResolve in the frame', () => {
    const schema = f.schema({
      size: f.number(10),
      gap: f.number(2).auto((c) => (c.size as number) / 5).quote(),
      pad: f.number(1).auto(),
    });
    const config = { size: 20, gap: 2, pad: 1 };
    const { resolved } = answerSchema(schema, config);
    expect(resolved).toEqual({ gap: 4 });
    const rebuilt = schemaFromDescription(structuredClone(describeSchema(schema)), {
      ...noAnswers,
      resolved: (path) => resolved[path],
    });
    const nodes = rebuilt.nodes as Record<string, { options: Record<string, unknown> }>;
    const own = schema.nodes as Record<string, { options: Record<string, unknown> }>;
    const gap = nodes.gap!.options;
    expect(gap.auto).toEqual(own.gap!.options.auto);
    expect(gap.autoQuote).toBe(true);
    expect((gap.autoResolve as (c: unknown) => unknown)(config)).toBe(4);
    expect(nodes.pad!.options.auto).toEqual(own.pad!.options.auto);
    expect(own.pad!.options.auto).toBeDefined();
    expect(nodes.pad!.options.autoResolve).toBeUndefined();
  });

  it("resolves an auto leaf in the workshop from the frame's answer for the config it was handed", () => {
    const schema = f.schema({ size: f.number(10), gap: f.number(2).auto((c) => (c.size as number) / 5) });
    const book = createAnswerBook();
    const rebuilt = resolveConfigSchema(schemaFromDescription(structuredClone(describeSchema(schema)), book), []);
    const auto = new Set(['gap']);
    // The trial's instrument reads the stored config with each auto path resolved; the frame answers what it gets.
    let sent = resolveAutoConfig(rebuilt, { size: 20, gap: 2 }, auto);
    for (let i = 0; i < 3; i++) {
      book.record({ configKey: stableStringify(sent), ...answerSchema(schema, sent) });
      sent = resolveAutoConfig(rebuilt, { size: 20, gap: 2 }, auto);
    }
    expect(sent).toEqual({ size: 20, gap: 4 });
  });

  it('answers a showIf written as data too, and ships the condition itself', () => {
    const schema = f.schema({
      on: f.boolean(false),
      spacing: f.number(10).showIf({ path: 'on' }),
      more: f.group({ deep: f.number(1) }).showIf({ path: 'on' }),
    });
    expect(answerSchema(schema, { on: false }).hidden).toEqual(['spacing', 'more']);
    expect(answerSchema(schema, { on: true }).hidden).toEqual([]);
    const described = describeSchema(schema);
    expect(described.nodes.spacing).toMatchObject({ conditional: false, annotations: { showIf: { path: 'on' } } });
    expect(structuredClone(described)).toEqual(described);
  });

  it("keeps a nested leaf's encoding as a marker, so a link's encoded entries still read", () => {
    const schema = f.schema({ styles: f.list([true], f.boolean(false)) });
    const item = (schema.nodes.styles as unknown as { annotations: { item: Record<string, unknown> } }).annotations.item;
    item.encoding = { read: (stored: unknown) => stored === 'italic', write: (on: boolean) => (on ? 'italic' : 'normal') };
    const description = describeSchema(schema);
    expect(structuredClone(description)).toEqual(description);
    const rebuilt = schemaFromDescription(description, { hidden: () => false, errors: () => [] });
    expect(paramsToKnobs(rebuilt, { styles: '["normal","italic"]' })).toEqual({ styles: ['normal', 'italic'] });
  });

  it('keeps a top-level leaf’s encoding as a marker, so its link carries what it stores and its default is nothing', () => {
    const italic = { read: (stored: unknown) => stored === 'italic', write: (on: boolean) => (on ? 'italic' : 'normal') };
    const schema = f.prefs(pref.section('Text', { slant: pref.boolean('Italic', false, { encoding: italic }) }));
    const description = describeSchema(schema);
    expect(structuredClone(description)).toEqual(description);
    const rebuilt = schemaFromDescription(description, noAnswers);
    expect(rebuilt.defaults()).toEqual({});
    for (const at of [schema, rebuilt]) {
      const params = knobsToParams(at, { slant: 'italic' });
      expect(paramsToKnobs(at, params)).toEqual({ slant: 'italic' });
      expect(knobsToParams(at, at.defaults())).toEqual({});
    }
  });

  it('keeps the schema it is drawn over and the selectors it admits, so what points into either still resolves', () => {
    const base = (max: number) => pref.section('Base', {
      theme: pref.enum('Theme', 'light', ['light', 'dark']),
      grid: pref.section('Grid', { gap: { ...pref.number('Gap', 4, { max }), display: () => 'px' } as never }, { showIf: () => true } as never),
    });
    const schemaOver = (max: number) => f
      .schema({ theme: f.alias('theme'), glow: f.number(1).showIf({ path: 'theme', is: 'dark' }), ink: f.string('black').per('mode') }, { over: base(max) });
    const schema = schemaOver(8).admits('mode');
    const description = describeSchema(schema);
    expect(structuredClone(description)).toEqual(description);
    const rebuilt = schemaFromDescription(structuredClone(description), noAnswers);
    const [was, now] = [schema, rebuilt].map((s) => resolveConfigSchema(s, []));
    expect(now!.group).toEqual(was!.group);
    expect(prefLeafAt(now!.over!, 'gap')).toMatchObject({ kind: 'number', max: 8 });
    const key = (s: Parameters<typeof describeSchema>[0]) => readyKey({ type: 'ready', schema: describeSchema(s), layout: 'centered', viewport: null });
    expect(key(schemaOver(8).admits('mode'))).toBe(key(schema));
    expect(key(schemaOver(9).admits('mode'))).not.toBe(key(schema));
    expect(key(schemaOver(8).admits('mode', 'size'))).not.toBe(key(schema));
  });

  it('preserves cyclic defaults in nested list items across the port', () => {
    const value: { links: unknown[] } = { links: [] };
    value.links.push(value.links, value);
    const schema = f.schema({ items: f.list([value], f.custom('json', value)) });

    const { nodes } = structuredClone(describeSchema(schema));
    const { item } = nodes.items!.annotations as unknown as { item: { default: typeof value } };
    expect(item.default.links[0]).toBe(item.default.links);
    expect(item.default.links[1]).toBe(item.default);
  });

  it('ships only the part of a default or an annotation a port delivers', () => {
    class Point {
      constructor(readonly x: number) {}
      norm() {
        return Math.abs(this.x);
      }
    }
    const schema = f.schema({
      motif: f.custom('motif', { name: 'dots', draw: () => null }),
      at: f.custom('point', new Point(1)),
      plain: f.custom('json', { n: 1 }).describe('plain'),
    });
    const withPoint = f.schema({ n: f.number(1) });
    (withPoint.nodes.n as { annotations: Record<string, unknown> }).annotations.origin = new Point(0);
    const description = describeSchema(schema);
    expect(() => structuredClone(description)).not.toThrow();
    const nodes = description.nodes as Record<string, { default?: unknown }>;
    expect(nodes.motif!.default).toEqual({ name: 'dots' });
    expect(nodes.at!.default).toBeUndefined();
    expect(nodes.plain!.default).toEqual({ n: 1 });
    const n = describeSchema(withPoint).nodes.n as unknown as { annotations: Record<string, unknown> };
    expect(Object.hasOwn(n.annotations, 'origin')).toBe(false);
  });

  it('marks a custom control without shipping it', () => {
    const custom = f.schema({ blob: f.custom('json', { a: 1 }) });
    const d = describeSchema(custom);
    expect(d.nodes.blob).toMatchObject({ branch: false, kind: 'json', default: { a: 1 } });
  });

  it('flags a node-level render and ships no function', () => {
    const d = describeSchema(f.schema({ size: f.number(1).render(() => null) }));
    expect(d.nodes.size).toMatchObject({ customControl: true });
    expect(structuredClone(d)).toEqual(d);
  });

  it('ships no function an annotation holds, and runs an action in the frame through the answers', () => {
    const run = vi.fn();
    const schema = f.schema({
      go: f.action(run),
      gain: f.number(1).scale({ to: Math.log, from: Math.exp }).unit({ suffix: 'dB', toDisplay: (v) => v, fromDisplay: (v) => v }),
      pos: f.object({ x: f.number(0) }).summary((v) => String(v.x)),
      list: f.list([{ x: 0 }], f.object({ x: f.number(0) }).summary((v) => String(v.x))),
    });
    const d = describeSchema(schema);
    expect(() => structuredClone(d)).not.toThrow();
    expect(d.nodes.go).toMatchObject({ kind: 'action', runsInFrame: true });
    expect(d.nodes.gain).toMatchObject({ kind: 'number', annotations: {} });
    expect(d.nodes.gain).not.toHaveProperty('annotations.scale');
    expect(d.nodes.list).toMatchObject({ annotations: { item: { kind: 'object', children: { x: { kind: 'number' } } } } });

    const asked = vi.fn();
    const rebuilt = schemaFromDescription(structuredClone(d), { ...noAnswers, run: asked });
    const go = rebuilt.nodes.go;
    const ctx = { path: 'go', config: {}, setConfig: () => {} };
    if (!('children' in go)) (go.annotations.run as (c: typeof ctx) => void)(ctx);
    expect(asked).toHaveBeenCalledWith('go', ctx);
    expect(schemaActionAt(schema, 'go')).toBe(run);
    expect(schemaActionAt(schema, 'gain')).toBeUndefined();
  });

  it('refuses to answer a key holding a dot, which no control could reach the value of', () => {
    const schema = f.schema({ 'a.b': f.custom('json', 1), a: f.group({ b: f.custom('json', 2) }) });
    expect(() => answerSchema(schema, schema.defaults())).toThrow(/config key "a\.b" contains "\."/);
  });

  it('finds an action whose key holds a dot by its escaped path, apart from the nested one', () => {
    const flat = vi.fn();
    const nested = vi.fn();
    const schema = f.schema({ 'go.now': f.action(flat), go: f.group({ now: f.action(nested) }) });
    expect(schemaActionAt(schema, 'go\\.now')).toBe(flat);
    expect(schemaActionAt(schema, 'go.now')).toBe(nested);
  });

  it('answers validate in the frame and serves it to the rebuilt leaf', () => {
    const schema = f.schema({
      blob: f.custom('json', { a: 1 }, (leaf, config) =>
        leaf.kind === 'json' && (config.blob as { a: number }).a > 1 ? ['bad blob'] : [],
      ),
    });
    expect(answerSchema(schema, schema.defaults()).errors).toEqual({});
    const config = { blob: { a: 2 } };
    const { errors } = answerSchema(schema, config);
    expect(errors).toEqual({ blob: ['bad blob'] });

    const d = describeSchema(schema);
    expect(d.nodes.blob).toMatchObject({ validated: true });
    const rebuilt = schemaFromDescription(d, {
      hidden: () => false,
      errors: (path, c) => (c === config ? (errors[path] ?? []) : []),
    });
    const leaf = rebuilt.nodes.blob;
    const validate = 'children' in leaf ? undefined : leaf.options.validate;
    expect(validate?.({ kind: 'json', name: 'Blob', description: '', default: {} } as never, config)).toEqual([
      'bad blob',
    ]);
  });
});

it('evaluates sibling visibility inside a group whose key contains a backslash', () => {
  const key = 'tools\\draft';
  const schema = f.schema({
    [key]: f.group({
      enabled: f.boolean(true),
      size: f.number(1).showIf({ from: 'group', path: 'enabled' }),
    }),
  });
  expect(answerSchema(schema, schema.defaults()).hidden).toEqual([]);
});

it('runs a validator on an object-valued config leaf', () => {
  const range = f.object({ start: f.number(2), end: f.number(1) });
  const schema = f.schema({
    range: {
      ...range,
      options: { validate: () => ['Start must precede end'] },
    },
  });
  expect(answerSchema(schema, schema.defaults()).errors).toEqual({ range: ['Start must precede end'] });
});

it('does not ask enable predicates on hidden rows or their descendants', () => {
  const enabled = vi.fn(() => { throw new Error('missing settings'); });
  const schema = f.schema({
    settings: f.group({ size: f.number(1).enableIf(enabled) }).showIf(() => false).enableIf(enabled),
    size: f.number(1).showIf(() => false).enableIf(enabled),
  });
  expect(answerSchema(schema, {}).hidden).toEqual(['settings', 'size']);
  expect(enabled).not.toHaveBeenCalled();
});

it('asks the frame about data conditions that read encoded controls', () => {
  const slant = pref.boolean('Italic', false, {
    encoding: { read: (stored: unknown) => stored === 'italic', write: (on) => on ? 'italic' : 'normal' },
  });
  const schema = f.schema({
    text: f.group({
      slant: f.prefs(pref.section('Text', { slant })).nodes.slant,
      size: f.number(12).showIf({ from: 'group', path: 'slant', is: true }),
      weight: f.number(400).enableIf({ path: 'text.slant', is: true }),
    }),
  });
  const description = describeSchema(schema);
  for (const value of ['normal', 'italic']) {
    const config = { text: { slant: value } };
    const answer = answerSchema(schema, config);
    const rebuilt = schemaFromDescription(description, {
      hidden: (path) => answer.hidden.includes(path),
      disabled: (path) => answer.disabled.includes(path),
      errors: () => [],
    });
    expect(isRowVisible(resolveConfigSchema(rebuilt), 'text.size', config)).toBe(value === 'italic');
    expect(isRowEnabled(resolveConfigSchema(rebuilt), 'text.weight', config)).toBe(value === 'italic');
  }
});

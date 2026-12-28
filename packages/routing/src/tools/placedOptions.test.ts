/** Options that name each other, in the schema `toolOptionsPrefs` makes of them, as a form over the host's prefs asks. */
import { describe, expect, it } from 'vitest';
import {
  prefBoundedNumber, prefLeaves, prefValueAt, type PrefBoundReader, type PrefCondition, type PrefGroup, type PrefLeaf, type PrefNumber,
} from '@weasel-js/prefs-schema';
import { placedNode } from './placedOptions';
import { toolOptionsPrefs } from './toolOptionPrefs';
import type { ToolOptionsSpec } from './toolOptions';

const num = (over: object = {}) => ({ kind: 'number', name: 'N', description: '', default: 20, min: 0, max: 100, ...over }) as PrefNumber;
const minimum = (read: PrefBoundReader) => read('minimum') as number;
const tool = (id: string, children: PrefGroup['children'], share: Record<string, string | null> = {}) =>
  ({ id, options: { actionId: 'paint', prefs: { name: id, children }, share } satisfies ToolOptionsSpec });

/** The leaf at `path` in the schema of `tools` mounted at `tools`, bounded as a form holding `values` bounds it. */
function boundedAt(tools: ReturnType<typeof tool>[], path: string, values: object): PrefNumber {
  const schema = { name: 'Host', children: { tools: toolOptionsPrefs(tools, { base: 'tools' }) } };
  return prefBoundedNumber(prefLeaves(schema).get(path) as PrefNumber, (p) => prefValueAt(values, p));
}

describe('a bound that reads another option', () => {
  const options = { size: num({ minAt: minimum }), minimum: num() };

  it('reads it under its own tool, a dotted id and a group included', () => {
    expect(boundedAt([tool('brush', options)], 'tools.brush.size', { tools: { brush: { minimum: 10 } } }).min).toBe(10);
    expect(boundedAt([tool('path.brush', { tip: { name: 'Tip', children: options }, minimum: num() })], 'tools.path.brush.tip.size',
      { tools: { path: { brush: { minimum: 10 } } } }).min).toBe(10);
  });

  it('reads one kept shared under its shared key', () => {
    const own = tool('brush', options, { minimum: 'floor' });
    expect(boundedAt([own], 'tools.brush.size', { tools: { shared: { floor: 10 } } }).min).toBe(10);
    const both = ['a', 'b'].map((id) => tool(id, options, { minimum: 'floor', size: 'size' }));
    expect(boundedAt(both, 'tools.shared.size', { tools: { shared: { floor: 10 } } }).min).toBe(10);
  });

  it('is no bound of a shared option where each tool keeps the option it reads', () => {
    const both = ['a', 'b'].map((id) => tool(id, options, { size: 'size' }));
    expect(boundedAt(both, 'tools.shared.size', { tools: { a: { minimum: 10 }, b: { minimum: 30 } } }).min).toBe(0);
  });
});

describe('a condition that tests another option', () => {
  const at = (tools: ReturnType<typeof tool>[], path: string) =>
    prefLeaves(toolOptionsPrefs(tools, { base: 'tools' })).get(path)!.showIf;
  const showing = (showIf: PrefCondition, share?: Record<string, string>) =>
    tool('brush', { size: num({ showIf }), on: num(), other: num() }, share);

  it('tests it where the schema keeps it', () => {
    expect(at([showing({ path: 'on' })], 'brush.size')).toEqual({ path: 'tools.brush.on' });
    expect(at([showing({ any: [{ not: { path: 'on', is: 1 } }, { path: 'other' }] }, { other: 'o' })], 'brush.size'))
      .toEqual({ any: [{ not: { path: 'tools.brush.on', is: 1 } }, { path: 'tools.shared.o' }] });
  });

  it('keeps a test of its own group, unless the option it tests is kept elsewhere', () => {
    expect(at([showing({ from: 'group', path: 'on' })], 'brush.size')).toEqual({ from: 'group', path: 'on' });
    expect(at([showing({ from: 'group', path: 'on' }, { on: 'on' })], 'brush.size')).toEqual({ path: 'tools.shared.on' });
  });

  it('goes from a shared option where it tests one a tool keeps', () => {
    expect(at([showing({ path: 'on' }, { size: 'size' })], 'shared.size')).toBeUndefined();
  });
});

describe('an option shared apart from its group', () => {
  const tipped = (showIf?: PrefCondition) => tool('brush', {
    tip: { name: 'Tip', children: { size: num({ minAt: minimum, ...(showIf ? { showIf } : {}) }), on: num() } },
    minimum: num(),
  }, { 'tip.size': 'size' });

  it('reads a bound from where the schema keeps the option it names', () => {
    expect(boundedAt([tipped()], 'tools.shared.size', { tools: { brush: { minimum: 10 } } }).min).toBe(0);
    const both = ['a', 'b'].map((id) => ({ ...tipped(), id, options: { ...tipped().options, share: { 'tip.size': 'size', minimum: 'floor' } } }));
    expect(boundedAt(both, 'tools.shared.size', { tools: { shared: { floor: 10 } } }).min).toBe(10);
  });

  it('tests a sibling of its group where the schema keeps it, and drops one each tool keeps', () => {
    const schema = (share: Record<string, string | null>) =>
      prefLeaves(toolOptionsPrefs([{ ...tipped({ from: 'group', path: 'on' }), options: { ...tipped({ from: 'group', path: 'on' }).options, share } }], { base: 'tools' }));
    expect(schema({ 'tip.size': 'size', 'tip.on': 'on' }).get('shared.size')!.showIf).toEqual({ from: 'group', path: 'on' });
    expect(schema({ 'tip.size': 'size', tip: 'tip' }).get('shared.size')!.showIf).toEqual({ path: 'tools.shared.tip.on' });
    expect(schema({ 'tip.size': 'size' }).get('shared.size')!.showIf).toBeUndefined();
  });
});

const place = { at: (path: string) => `tools.brush.${path}`, group: '', placed: 'tools.brush' };
const activeIf = { path: 'enabled' };
const action = { kind: 'action', name: 'Toggle', description: '', default: undefined, run: () => {}, activeIf } as const;

describe('placing tool option schema', () => {
  it('places action highlights at every schema depth', () => {
    const placed = { ...action, activeIf: { path: 'tools.brush.enabled' } };
    expect(placedNode(action, place, 'toggle')).toEqual(placed);
    expect(placedNode({ name: 'Group', children: { toggle: action } }, place, 'group'))
      .toMatchObject({ children: { toggle: placed } });
    expect(placedNode({ kind: 'object', name: 'Object', description: '', default: {}, children: { toggle: action } }, place, 'object'))
      .toMatchObject({ children: { toggle: placed } });
  });

  it('preserves fields that a custom renderer owns', () => {
    const rendererData = {
      kind: 'swatches', name: 'Swatches', default: '',
      variants: ['red', 'green'], children: { toggle: action }, members: { toggle: action }, item: action, activeIf,
    };
    const placed = placedNode(rendererData as unknown as PrefLeaf, place, 'swatches');
    expect(placed).toEqual(rendererData);
  });
});

describe('shared aliases', () => {
  const alias = { kind: 'alias', name: '', description: '', default: undefined, of: 'size' } as const;

  it('omits aliases and groups whose target has no shared placement', () => {
    const brush = tool('brush', {
      size: num(), quick: alias, panel: { name: 'Panel', children: { quick: alias } },
    }, { quick: 'quick', panel: 'panel' });
    expect(toolOptionsPrefs([brush], { base: 'tools' }).children.shared).toBeUndefined();
  });

  it('places a shared alias of a shared target', () => {
    const brush = tool('brush', { size: num(), quick: alias }, { quick: 'quick', size: 'size' });
    expect(prefLeaves(toolOptionsPrefs([brush], { base: 'tools' })).get('shared.quick'))
      .toMatchObject({ of: 'tools.shared.size' });
  });
});

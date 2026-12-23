import { describe, expect, it } from 'vitest';
import type { PrefBoundReader, PrefNumber } from '@weasel-js/prefs-schema';
import { ActionDisabledReason } from '../interactions/actions/action';
import type { ImmediateInvoker } from '../interactions/actions/invoker';
import { createToolOptionValues, heldToolOptions, keepToolOptions, toolOptionParams, type ToolOptionsSpec } from './toolOptions';
import { toolOptionSteps } from './toolOptionSteps';
import { defineTool } from './defineTool';
import { findScopedConflicts } from './routing/reflection/conflicts';

const brush: ToolOptionsSpec = {
  actionId: 'paint',
  prefs: { name: 'Brush', children: { size: { kind: 'number', name: 'Size', description: '', default: 10 } } },
  size: { option: 'size', plus: 1 },
};

const grow = (id: string) => toolOptionSteps(id, id, brush).actions.find((a) => a.id === `${id}.grow`)!;
const enabled = (id: string, deps: object) => (grow(id).enabled as (d: never) => unknown)(deps as never);

describe('step actions of a tool held on its key', () => {
  it('are enabled for the held tool and not for the active one under it', () => {
    const values = createToolOptionValues();
    const deps = { activeTool: { active: 'select', hotkeyStack: ['brush'] }, toolOptionValues: values };
    expect(enabled('brush', deps)).toBe(true);
    expect(enabled('select', deps)).toBe(ActionDisabledReason.NotApplicable);
    (grow('brush').invoker as ImmediateInvoker).run(deps as never, undefined);
    expect(toolOptionParams('brush', brush, values).size).toBe(11);
  });

  it('are enabled for the active tool while nothing is held', () => {
    const deps = { activeTool: { active: 'brush', hotkeyStack: [] }, toolOptionValues: createToolOptionValues() };
    expect(enabled('brush', deps)).toBe(true);
  });
});

describe('step bindings of two tools held on keys', () => {
  it('are not reported as a conflict, as only the live tool\'s step runs', () => {
    const tool = (id: string, key: string) => defineTool({ id, hotkey: key, options: brush, presentation: { label: id } });
    expect(findScopedConflicts({ registry: [tool('brush', 'b'), tool('eraser', 'e')] })).toEqual([]);
  });
});

describe('the wheel size step', () => {
  it('starts a burst of its own on each canvas\'s option values', () => {
    const wheel = toolOptionSteps('brush', 'Brush', brush).actions.find((a) => a.id === 'brush.wheelSize')!;
    const run = (values: ReturnType<typeof createToolOptionValues>, deltaY: number) =>
      (wheel.invoker as ImmediateInvoker).run({ activeTool: { active: 'brush', hotkeyStack: [] }, toolOptionValues: values } as never, { deltaY });
    const a = createToolOptionValues();
    const b = createToolOptionValues();
    run(a, -10);
    run(b, -10);
    expect(toolOptionParams('brush', brush, a).size).toBe(11);
    expect(toolOptionParams('brush', brush, b).size).toBe(11);
  });

  it('steps on the first event of a reversal, even when the burst has no travel left over', () => {
    const wheel = toolOptionSteps('brush', 'Brush', brush).actions.find((a) => a.id === 'brush.wheelSize')!;
    const values = createToolOptionValues();
    const run = (deltaY: number) =>
      (wheel.invoker as ImmediateInvoker).run({ activeTool: { active: 'brush', hotkeyStack: [] }, toolOptionValues: values } as never, { deltaY });
    run(-10);
    expect(toolOptionParams('brush', brush, values).size).toBe(11);
    run(10);
    expect(toolOptionParams('brush', brush, values).size).toBe(10);
  });
});

describe('an option bounded by a sibling option', () => {
  const capped: ToolOptionsSpec = {
    actionId: 'paint',
    prefs: {
      name: 'Brush',
      children: {
        limit: { kind: 'number', name: 'Limit', description: '', default: 100, min: 0, max: 100 },
        width: { kind: 'number', name: 'Width', description: '', default: 10, min: 0, max: 100, maxAt: (read) => read('limit') as number },
      },
    },
    size: { option: 'width', plus: 5 },
  };

  it('reaches the action and its step held inside the bound it reads', () => {
    const values = createToolOptionValues();
    values.set('brush', 'width', 60);
    values.set('brush', 'limit', 40);
    expect(toolOptionParams('brush', capped, values).width).toBe(40);
    expect(heldToolOptions('brush', capped, values).width).toBe(40);
    const deps = { activeTool: { active: 'brush', hotkeyStack: [] }, toolOptionValues: values };
    const step = toolOptionSteps('brush', 'Brush', capped).actions.find((a) => a.id === 'brush.grow')!;
    values.set('brush', 'width', 38);
    (step.invoker as ImmediateInvoker).run(deps as never, undefined);
    expect(values.get('brush').width).toBe(40);
  });

  it('keeps a value given beside the bound that was limiting it, in either order', () => {
    const { limit, width } = capped.prefs.children;
    for (const children of [{ limit, width }, { width, limit }]) {
      const options = { ...capped, prefs: { ...capped.prefs, children } } as ToolOptionsSpec;
      const values = createToolOptionValues();
      values.set('brush', 'width', 80);
      values.set('brush', 'limit', 50);
      keepToolOptions('brush', options, values, { width: 50, limit: 100 });
      expect(toolOptionParams('brush', options, values)).toEqual({ limit: 100, width: 50 });
    }
  });

  const num = (over: object) => ({ kind: 'number', name: 'N', description: '', default: 0, ...over }) as PrefNumber;
  const inEveryOrder = (leaves: Record<string, PrefNumber>, held: Record<string, number>) => {
    const permute = (keys: string[]): string[][] =>
      keys.length < 2 ? [keys] : keys.flatMap((k) => permute(keys.filter((o) => o !== k)).map((rest) => [k, ...rest]));
    return permute(Object.keys(leaves)).map((order) => {
      const values = createToolOptionValues();
      for (const [k, v] of Object.entries(held)) values.set('b', k, v);
      const children = Object.fromEntries(order.map((k) => [k, leaves[k]!]));
      return toolOptionParams('b', { actionId: 'paint', prefs: { name: 'B', children } }, values);
    });
  };

  it('reads a chain of bounds the same whatever order its options are declared in', () => {
    const reads = inEveryOrder({
      width: num({}),
      tip: num({ maxAt: (read: PrefBoundReader) => Number(read('width')) / 3 }),
      inner: num({ maxAt: (read: PrefBoundReader) => read('tip') as number }),
    }, { width: 60, tip: 40, inner: 30 });
    for (const params of reads) expect(params).toEqual({ width: 60, tip: 20, inner: 20 });
  });

  it('reads options that bound each other the same in either order', () => {
    const reads = inEveryOrder({
      a: num({ maxAt: (read: PrefBoundReader) => read('b') as number }),
      b: num({ maxAt: (read: PrefBoundReader) => Number(read('a')) - 10 }),
    }, { a: 30, b: 30 });
    for (const params of reads) expect(params).toEqual({ a: 20, b: 20 });
  });
});

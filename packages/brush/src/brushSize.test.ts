import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  createToolOptionValues, prefsToolOptionValues, setToolOption, shareToolOptions, SHARED_TOOL_OPTIONS, toolOptionParams,
  toolOptionsPrefs, toolOptionSteps, type ImmediateInvoker, type ToolOptionPrefsStore, type ToolOptionsSpec,
  type ToolOptionValues,
} from '@weasel-js/routing';
import { BRUSH_SIZE_PX, shareBrushSize } from './brushSize';

const brush = (max: number): ToolOptionsSpec => ({
  actionId: 'paint',
  prefs: {
    name: 'Brush',
    description: '',
    children: {
      radiusPx: { kind: 'number', name: 'Size', description: '', default: Math.min(40, max), min: 2, max, step: 1 },
      strength: { kind: 'number', name: 'Strength', description: '', default: 0.5 },
    },
  },
  size: { option: 'radiusPx', times: 1.25 },
});

describe('shareBrushSize', () => {
  it('names a brush’s size option, and nothing for a tool with none', () => {
    expect(shareBrushSize(brush(400))).toEqual({ radiusPx: BRUSH_SIZE_PX });
    expect(shareBrushSize({}, 'other')).toEqual({});
  });

  it('refuses an empty key, and a size in world units under the screen-pixel key', () => {
    const inWorld = (extra: object) => {
      const opts = brush(400);
      return { ...opts, prefs: { ...opts.prefs, children: { ...opts.prefs.children, radiusPx: { ...opts.prefs.children.radiusPx, ...extra } } } } as ToolOptionsSpec;
    };
    expect(() => shareBrushSize(brush(400), '')).toThrow(/key/);
    expect(() => shareBrushSize(inWorld({ measure: 'length' }))).toThrow(/screen pixels/);
    expect(() => shareBrushSize(inWorld({ unit: { scale: 1, suffix: 'mm' } }))).toThrow(/screen pixels/);
    expect(shareBrushSize(inWorld({ measure: 'length' }), 'brushSizeWorld')).toEqual({ radiusPx: 'brushSizeWorld' });
    expect(shareBrushSize(inWorld({ unit: { scale: 1, suffix: 'px' } }))).toEqual({ radiusPx: BRUSH_SIZE_PX });
    expect(() => shareBrushSize(inWorld({ kind: 'string', default: 'big' }))).toThrow(/screen pixels/);
    expect(shareBrushSize(inWorld({ kind: 'string', default: 'big' }), 'brushSizeName')).toEqual({ radiusPx: 'brushSizeName' });
  });

  it('returns the same share for the same size option and key, so a tool hook memoed on it holds across renders', () => {
    expect(shareBrushSize(brush(400))).toBe(shareBrushSize(brush(30)));
    expect(shareBrushSize(brush(400), 'other')).not.toBe(shareBrushSize(brush(400)));
    expect(shareBrushSize({})).toBe(shareBrushSize({}, 'other'));
  });

  it('lets go of a share nothing holds, and makes a new one for its key after', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const held = (() => new WeakRef(shareBrushSize(brush(400), 'closed-document')))();
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    gc();
    expect(held.deref()).toBeUndefined();
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    const again = shareBrushSize(brush(400), 'closed-document');
    expect(again).toEqual({ radiusPx: 'closed-document' });
    expect(shareBrushSize(brush(30), 'closed-document')).toBe(again);
  });

  it('gives brushes one size, held to each one’s bounds, and leaves their other options their own', () => {
    const big = shareToolOptions(brush(400), shareBrushSize(brush(400)));
    const small = shareToolOptions(brush(30), shareBrushSize(brush(30)));
    const values = createToolOptionValues();
    setToolOption('knead', big, values, 'radiusPx', 120);
    setToolOption('small', small, values, 'strength', 0.9);
    expect(values.get(SHARED_TOOL_OPTIONS)).toEqual({ [BRUSH_SIZE_PX]: 120 });
    expect(toolOptionParams('small', small, values)).toEqual({ radiusPx: 30, strength: 0.9 });
    expect(toolOptionParams('knead', big, values)).toEqual({ radiusPx: 120, strength: 0.5 });
  });

  it('moves every sharing brush’s size when one’s step action runs', () => {
    const big = shareToolOptions(brush(400), shareBrushSize(brush(400)));
    const small = shareToolOptions(brush(30), shareBrushSize(brush(30)));
    const values = createToolOptionValues();
    const shrink = toolOptionSteps('small', 'Small', small).actions.find((a) => a.id === 'small.shrink')!;
    (shrink.invoker as ImmediateInvoker).run({ activeTool: { active: 'small' }, toolOptionValues: values } as never, undefined);
    expect(toolOptionParams('knead', big, values).radiusPx).toBe(24);
  });

  it('leaves the shared size alone when a step cannot move a brush held at its own bound', () => {
    const big = shareToolOptions(brush(400), shareBrushSize(brush(400)));
    const small = shareToolOptions(brush(30), shareBrushSize(brush(30)));
    const values = createToolOptionValues();
    setToolOption('knead', big, values, 'radiusPx', 120);
    const steps = toolOptionSteps('small', 'Small', small).actions;
    const deps = { activeTool: { active: 'small' }, toolOptionValues: values } as never;
    (steps.find((a) => a.id === 'small.grow')!.invoker as ImmediateInvoker).run(deps, undefined);
    (steps.find((a) => a.id === 'small.wheelSize')!.invoker as ImmediateInvoker).run(deps, { deltaY: -100 });
    expect(values.get(SHARED_TOOL_OPTIONS)).toEqual({ [BRUSH_SIZE_PX]: 120 });
    expect(toolOptionParams('knead', big, values).radiusPx).toBe(120);
  });
});

/** A brush whose size is a leaf in its `tip` group, beside an option of the tip that stays its own. */
const tipped = (max: number, extra: object = {}): ToolOptionsSpec => ({
  actionId: 'paint',
  prefs: {
    name: 'Tipped',
    description: '',
    children: {
      tip: {
        name: 'Tip',
        children: {
          radius: { kind: 'number', name: 'Radius', description: '', default: Math.min(10, max), min: 1, max, step: 1, ...extra },
          hardness: { kind: 'number', name: 'Hardness', description: '', default: 0.5 },
        },
      },
    },
  },
  size: { option: 'tip.radius', plus: 1 },
});

/** A store over a map of dotted paths, read back nested as a `PrefsStore`'s values are. */
function pathStore(): ToolOptionPrefsStore {
  const held = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  return {
    values() {
      const tree: Record<string, unknown> = {};
      for (const [path, v] of held) {
        const parts = path.split('.');
        let at = tree;
        for (const p of parts.slice(0, -1)) at = (at[p] ??= {}) as Record<string, unknown>;
        at[parts.at(-1)!] = v;
      }
      return tree;
    },
    set(path, value) {
      held.set(path, value);
      for (const l of listeners) l();
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

describe('shareBrushSize for a size in a group', () => {
  it('refuses a nested size in world units, or one that is no number, under the screen-pixel key', () => {
    expect(() => shareBrushSize(tipped(50, { measure: 'length' }))).toThrow(/"tip\.radius" is not a number of screen pixels/);
    expect(() => shareBrushSize(tipped(50, { kind: 'string', default: 'big' }))).toThrow(/screen pixels/);
    expect(shareBrushSize(tipped(50, { measure: 'length' }), 'brushSizeWorld')).toEqual({ 'tip.radius': 'brushSizeWorld' });
    expect(shareBrushSize(tipped(50))).toEqual({ 'tip.radius': BRUSH_SIZE_PX });
  });

  it('refuses a size naming a group, and passes one prefs does not declare', () => {
    const group = { ...tipped(50), size: { option: 'tip' } };
    expect(() => shareBrushSize(group)).toThrow(/screen pixels/);
    expect(shareBrushSize({ ...tipped(50), size: { option: 'tip.missing' } })).toEqual({ 'tip.missing': BRUSH_SIZE_PX });
    expect(shareBrushSize({ size: { option: 'tip.radius' } })).toEqual({ 'tip.radius': BRUSH_SIZE_PX });
  });

  const sharing = (values: ToolOptionValues) => {
    const flat = shareToolOptions(brush(400), shareBrushSize(brush(400)));
    const nested = shareToolOptions(tipped(50), shareBrushSize(tipped(50)));
    setToolOption('flat', flat, values, 'radiusPx', 120);
    expect(toolOptionParams('nested', nested, values)).toEqual({ tip: { radius: 50, hardness: 0.5 } });
    setToolOption('nested', nested, values, 'tip.hardness', 0.9);
    const shrink = toolOptionSteps('nested', 'Nested', nested).actions.find((a) => a.id === 'nested.shrink')!;
    (shrink.invoker as ImmediateInvoker).run({ activeTool: { active: 'nested' }, toolOptionValues: values } as never, undefined);
    expect(toolOptionParams('flat', flat, values)).toEqual({ radiusPx: 49, strength: 0.5 });
    expect(toolOptionParams('nested', nested, values)).toEqual({ tip: { radius: 49, hardness: 0.9 } });
    return { flat, nested };
  };

  it('shares one size between a flat and a nested brush, each in its own bounds, the tip’s other options its own', () => {
    const values = createToolOptionValues();
    sharing(values);
    expect(values.get(SHARED_TOOL_OPTIONS)).toEqual({ [BRUSH_SIZE_PX]: 49 });
    expect(values.get('nested')).toEqual({ tip: { hardness: 0.9 } });
  });

  it('shares it in a prefs store, laid out with the size once under the shared key', () => {
    const store = pathStore();
    const { flat, nested } = sharing(prefsToolOptionValues(store, 'tools'));
    expect(store.values()).toEqual({ tools: { shared: { [BRUSH_SIZE_PX]: 49 }, nested: { tip: { hardness: 0.9 } } } });
    const schema = toolOptionsPrefs([{ id: 'flat', options: flat }, { id: 'nested', options: nested }]);
    const children = (node: unknown) => (node as { children: Record<string, { max?: number }> }).children;
    expect(Object.keys(children(schema.children[SHARED_TOOL_OPTIONS]))).toEqual([BRUSH_SIZE_PX]);
    expect(children(schema.children[SHARED_TOOL_OPTIONS])[BRUSH_SIZE_PX]!.max).toBe(400);
    expect(Object.keys(children(children(schema.children.nested).tip))).toEqual(['hardness']);
  });
});

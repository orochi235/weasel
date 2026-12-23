import { describe, expect, it, vi } from 'vitest';
import { ActionDisabledReason, createToolOptionValues, defineTool, type ActionTuning, type ToolOptionsSpec, type ToolOptionValues } from '../index';
import { tuneAction } from '../interactions/actions/tuning';
import { tuneToolOptions } from './tuneToolOptions';

const OPTIONS: ToolOptionsSpec = {
  actionId: 'brush',
  prefs: {
    name: 'Brush', description: '',
    children: { radiusPx: { kind: 'number', name: 'Size', description: '', default: 40 } },
  },
};

const depsOf = (values: ToolOptionValues, active: { active: string | null; hotkeyStack?: string[] } = { active: 'b' }) => ({
  get: (name: string) => (name === 'toolOptionValues' ? values : name === 'activeTool' ? active : undefined),
});

type Keep = ((params: Readonly<Record<string, unknown>>) => void) | null;

/** What the last-operation panel does as it takes a run: read each tuning's form, bind its keep, then read its
 *  params. Returns the bound keeps, which a later change to that run goes to. */
const hold = (tunings: readonly ActionTuning[]): Keep[] => {
  for (const t of tunings) (t.form as (p: Record<string, unknown>) => unknown)({});
  const keeps = tunings.map((t) => t.bindKeep!());
  for (const t of tunings) (t.params as () => Record<string, unknown>)();
  return keeps;
};
const keepAll = (keeps: readonly Keep[], params: Readonly<Record<string, unknown>>) => { for (const k of keeps) k?.(params); };

describe('tuneToolOptions', () => {
  it("tunes each tool's action with the values the toolOptionValues dep holds, read per invocation", () => {
    const tunings = new Map<string, ActionTuning>();
    const release = vi.fn();
    const registry = { tune: (id: string, t: ActionTuning) => { tunings.set(id, t); return release; } };
    const values = createToolOptionValues();
    const deps = depsOf(values);
    const tools = [defineTool({ id: 'b', options: OPTIONS }), defineTool({ id: 'plain' })];
    const done = tuneToolOptions(registry, deps as never, tools);
    expect([...tunings.keys()]).toEqual(['brush']);
    const params = tunings.get('brush')!.params as () => Record<string, unknown>;
    // Nothing held: the option's default.
    expect(params()).toEqual({ radiusPx: 40 });
    values.set('b', 'radiusPx', 25);
    expect(params()).toEqual({ radiusPx: 25 });
    done();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('writes what the last-operation panel keeps back to the dep, so the options row and the panel agree', () => {
    const tunings = new Map<string, ActionTuning>();
    const registry = { tune: (id: string, t: ActionTuning) => { tunings.set(id, t); return () => {}; } };
    const values = createToolOptionValues();
    const set = vi.spyOn(values, 'set');
    const deps = depsOf(values);
    tuneToolOptions(registry, deps as never, [defineTool({ id: 'b', options: OPTIONS })]);
    const tuning = tunings.get('brush')!;
    const keep = tuning.bindKeep!()!;
    // The default already: nothing to write. Not an option: never written.
    keep({ radiusPx: 40, strength: 0.2 });
    expect(set).not.toHaveBeenCalled();
    keep({ radiusPx: 60 });
    expect(values.get('b')).toEqual({ radiusPx: 60 });
    expect((tuning.params as () => Record<string, unknown>)()).toEqual({ radiusPx: 60 });
  });

  it('reaches an action several tools bind with only the active tool’s options', () => {
    const tunings = new Map<string, ActionTuning[]>();
    const registry = {
      tune: (id: string, t: ActionTuning) => { tunings.set(id, [...(tunings.get(id) ?? []), t]); return () => {}; },
    };
    const values = createToolOptionValues();
    const active = { active: 'b' as string | null };
    const shared: ToolOptionsSpec = { ...OPTIONS, actionId: ['brush', 'tap'] };
    tuneToolOptions(registry, depsOf(values, active) as never, [
      defineTool({ id: 'b', options: shared }), defineTool({ id: 'c', options: shared }),
    ]);
    expect([...tunings.keys()]).toEqual(['brush', 'tap']);
    values.set('b', 'radiusPx', 10);
    values.set('c', 'radiusPx', 20);
    const read = () => tunings.get('tap')!.map((t) => (t.params as () => Record<string, unknown>)());
    expect(read()).toEqual([{ radiusPx: 10 }, {}]);
    active.active = 'c';
    expect(read()).toEqual([{}, { radiusPx: 20 }]);
    keepAll(tunings.get('brush')!.map((t) => t.bindKeep!()), { radiusPx: 30 });
    expect(values.get('b')).toEqual({ radiusPx: 10 });
    expect(values.get('c')).toEqual({ radiusPx: 30 });
  });

  it("reaches a shared action with the options of a tool held on its key, not the active tool's", () => {
    const tunings = new Map<string, ActionTuning[]>();
    const registry = {
      tune: (id: string, t: ActionTuning) => { tunings.set(id, [...(tunings.get(id) ?? []), t]); return () => {}; },
    };
    const values = createToolOptionValues();
    const slot = { active: 'b' as string | null, hotkeyStack: ['hand', 'c'] };
    tuneToolOptions(registry, depsOf(values, slot) as never, [
      defineTool({ id: 'b', options: OPTIONS }), defineTool({ id: 'c', options: OPTIONS }),
    ]);
    values.set('b', 'radiusPx', 10);
    values.set('c', 'radiusPx', 20);
    const read = () => tunings.get('brush')!.map((t) => (t.params as () => Record<string, unknown>)());
    expect(read()).toEqual([{}, { radiusPx: 20 }]);
    slot.hotkeyStack = ['hand'];
    expect(read()).toEqual([{ radiusPx: 10 }, {}]);
  });

  it('keeps a panel change made after a tool switch in the options of the tool its operation ran with', () => {
    const tunings: ActionTuning[] = [];
    const registry = { tune: (_id: string, t: ActionTuning) => { tunings.push(t); return () => {}; } };
    const values = createToolOptionValues();
    const active = { active: 'c' as string | null };
    tuneToolOptions(registry, depsOf(values, active) as never, [
      defineTool({ id: 'b', options: OPTIONS }), defineTool({ id: 'c', options: OPTIONS }),
    ]);
    // The operation is held while `c` is active; the user then switches tools and adjusts it, which reruns it.
    const keeps = hold(tunings);
    active.active = 'select';
    for (const t of tunings) (t.params as () => Record<string, unknown>)();
    keepAll(keeps, { radiusPx: 30 });
    expect(values.get('b')).toEqual({});
    expect(values.get('c')).toEqual({ radiusPx: 30 });
  });

  it('keeps a panel change to a run no tool was live for in no tool’s options', () => {
    const tunings: ActionTuning[] = [];
    const registry = { tune: (_id: string, t: ActionTuning) => { tunings.push(t); return () => {}; } };
    const values = createToolOptionValues();
    const active = { active: 'c' as string | null };
    tuneToolOptions(registry, depsOf(values, active) as never, [
      defineTool({ id: 'b', options: OPTIONS }), defineTool({ id: 'c', options: OPTIONS }),
    ]);
    hold(tunings);
    // A later run, from a menu while a tool with no options is active, replaces the held one.
    active.active = 'select';
    keepAll(hold(tunings), { radiusPx: 30 });
    expect(values.get('b')).toEqual({});
    expect(values.get('c')).toEqual({});
  });

  it('keeps a panel change in the options of the run it holds, though another tool’s check read params since', () => {
    const tunings: ActionTuning[] = [];
    const registry = { tune: (_id: string, t: ActionTuning) => { tunings.push(t); return () => {}; } };
    const values = createToolOptionValues();
    const active = { active: 'c' as string | null };
    tuneToolOptions(registry, depsOf(values, active) as never, [
      defineTool({ id: 'b', options: OPTIONS }), defineTool({ id: 'c', options: OPTIONS }),
    ]);
    const keeps = hold(tunings);
    // `b` becomes active, and its cursor or an enabled check reads the action's params; nothing new is held.
    active.active = 'b';
    for (const t of tunings) (t.params as () => Record<string, unknown>)();
    keepAll(keeps, { radiusPx: 30 });
    expect(values.get('b')).toEqual({});
    expect(values.get('c')).toEqual({ radiusPx: 30 });
  });

  it('keeps a panel change in the options of the run it holds, though a later run that was not held read the form', () => {
    const tunings: ActionTuning[] = [];
    const registry = { tune: (_id: string, t: ActionTuning) => { tunings.push(t); return () => {}; } };
    const values = createToolOptionValues();
    const active = { active: 'c' as string | null };
    const tools = [defineTool({ id: 'b', options: OPTIONS }), defineTool({ id: 'c', options: OPTIONS })];
    tuneToolOptions(registry, depsOf(values, active) as never, tools);
    const keeps = hold(tunings);
    // `b` runs the action too, reading its form, but commits nothing, so the panel still holds `c`'s run.
    active.active = 'b';
    hold(tunings);
    // The tools are refreshed, which makes their tunings again.
    tuneToolOptions(registry, depsOf(values, active) as never, tools);
    keepAll(keeps, { radiusPx: 30 });
    expect(values.get('b')).toEqual({});
    expect(values.get('c')).toEqual({ radiusPx: 30 });
  });
});

describe('tuneToolOptions over a host that changes its option store', () => {
  it('keeps a panel change in the store the held run read', () => {
    const tunings: ActionTuning[] = [];
    const registry = { tune: (_id: string, t: ActionTuning) => { tunings.push(t); return () => {}; } };
    const [first, second] = [createToolOptionValues(), createToolOptionValues()];
    let values = first;
    const deps = { get: (name: string) => (name === 'toolOptionValues' ? values : { active: 'b' }) };
    tuneToolOptions(registry, deps as never, [defineTool({ id: 'b', options: OPTIONS })]);
    const keeps = hold(tunings);
    values = second;
    keepAll(keeps, { radiusPx: 30 });
    expect(first.get('b')).toEqual({ radiusPx: 30 });
    expect(second.get('b')).toEqual({});
  });
});

describe('tuneToolOptions and the step actions', () => {
  it("enable a tool's step actions while a tool held from another canvas tops the hotkey stack", () => {
    const tunings = new Map<string, ActionTuning>();
    const registry = { tune: (id: string, t: ActionTuning) => { tunings.set(id, t); return () => {}; } };
    const values = createToolOptionValues();
    const activeTool = { active: 'b', hotkeyStack: ['elsewhere'] };
    const sized: ToolOptionsSpec = { ...OPTIONS, size: { option: 'radiusPx', plus: 1 } };
    const tool = defineTool({ id: 'b', options: sized });
    tuneToolOptions(registry, depsOf(values, activeTool) as never, [tool]);
    const grow = tuneAction(tool.actions!.find((a) => a.id === 'b.grow')!, [tunings.get('b.grow')!]);
    const enabled = (params?: object) => grow.enabled!({ activeTool, toolOptionValues: values } as never, undefined, undefined, params as never);
    expect(enabled()).toBe(true);
    activeTool.active = 'select';
    expect(enabled({ liveTool: 'b' })).toBe(ActionDisabledReason.NotApplicable);
  });

  it('follows the routed tool when given, so a held tool the mode leaves out tunes nothing', () => {
    const tunings = new Map<string, ActionTuning[]>();
    const registry = { tune: (id: string, t: ActionTuning) => { tunings.set(id, [...(tunings.get(id) ?? []), t]); return () => {}; } };
    const values = createToolOptionValues();
    values.set('b', 'radiusPx', 25);
    values.set('h', 'radiusPx', 90);
    const deps = depsOf(values, { active: 'b', hotkeyStack: ['h'] });
    const sized: ToolOptionsSpec = { ...OPTIONS, size: { option: 'radiusPx', plus: 1 } };
    const tools = [defineTool({ id: 'b', options: sized }), defineTool({ id: 'h', options: sized })];
    tuneToolOptions(registry, deps as never, tools, () => 'b');
    const read = () => Object.assign({}, ...tunings.get('brush')!.map((t) => (t.params as () => Record<string, unknown>)()));
    expect(read()).toEqual({ radiusPx: 25 });
    expect(tunings.get('brush')!.map((t) => (t.form as (p: object) => unknown)({}) !== null)).toEqual([true, false]);
    const enabled = (id: string) => tunings.get(id)![0]!.enabled!({ toolOptionValues: values } as never);
    expect([enabled('b.grow'), enabled('h.grow')]).toEqual([true, ActionDisabledReason.NotApplicable]);
  });
});

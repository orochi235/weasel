import { act, renderHook } from '@testing-library/react';
import type { Tool, ToolsApi } from '@weasel-js/core';
import type { Action, ResolvedBindingOverrides } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { slottedTools, toolSetSignature, toolSlotOf, useToolReflection } from './useToolReflection';

const tool = (id: string): Tool => ({ id, bindings: [] }) as unknown as Tool;

function api(active: string | null, held: string | null = null): ToolsApi {
  return {
    registry: { ellipse: tool('ellipse'), select: tool('select') },
    ambient: [],
    active,
    routed: held ?? active,
    hotkeyEngaged: held,
    hotkeyStack: held ? [held] : [],
  } as unknown as ToolsApi;
}

describe('useToolReflection', () => {
  it("reports the canvas's active tool, not the first registry id", () => {
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(api('select')));
    expect(result.current.activeToolId).toBe('select');
  });

  it('follows the active tool as it changes, and reports a held tool on the hotkey stack', () => {
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(api('select')));
    act(() => result.current.onToolsCreated(api('ellipse')));
    expect(result.current.activeToolId).toBe('ellipse');
    expect(result.current.hotkeyStack).toEqual([]);
    act(() => result.current.onToolsCreated(api('ellipse', 'select')));
    expect(result.current.activeToolId).toBe('ellipse');
    expect(result.current.hotkeyStack).toEqual(['select']);
    act(() => result.current.onToolsCreated(api(null)));
    expect(result.current.activeToolId).toBe('');
  });

  it('keeps every held tool, not only the newest, and the same array while the stack is unchanged', () => {
    const { result } = renderHook(() => useToolReflection());
    const held = (stack: string[]) => ({ ...api('select', stack.at(-1) ?? null), hotkeyStack: stack }) as ToolsApi;
    act(() => result.current.onToolsCreated(held(['ellipse', 'hand'])));
    expect(result.current.hotkeyStack).toEqual(['ellipse', 'hand']);
    const first = result.current.hotkeyStack;
    act(() => result.current.onToolsCreated(held(['ellipse', 'hand'])));
    expect(result.current.hotkeyStack).toBe(first);
    act(() => result.current.onToolsCreated(held(['hand'])));
    expect(result.current.hotkeyStack).toEqual(['hand']);
  });

  it("serves the canvas's own switch keys", () => {
    const shortcuts = { select: [{ key: 'v' }] };
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated({ ...api('select'), shortcuts } as unknown as ToolsApi));
    expect(result.current.shortcuts).toEqual(shortcuts);
  });

  it('serves a new tool object when only a function or its eligibility changed', () => {
    const withTarget = (kindOf: () => boolean): ToolsApi => ({
      registry: { rect: { id: 'rect', bindings: [{ spec: { kind: 'drag', target: { kindOf } }, actionId: 'insert' }] } },
      ambient: [], active: 'rect', routed: 'rect', hotkeyStack: [],
    }) as unknown as ToolsApi;
    const second = () => false;
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(withTarget(() => true)));
    act(() => result.current.onToolsCreated(withTarget(second)));
    expect((result.current.tools[0]!.bindings![0]!.spec as unknown as { target: { kindOf: unknown } }).target.kindOf).toBe(second);
  });

  it('serves the new bindings when a tool keeps its id but rebinds', () => {
    const bound = (kind: string): ToolsApi => ({
      registry: { rect: { id: 'rect', bindings: [{ spec: { kind }, actionId: 'insert' }] } },
      ambient: [], active: 'rect', routed: 'rect', hotkeyStack: [],
    }) as unknown as ToolsApi;
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(bound('drag')));
    act(() => result.current.onToolsCreated(bound('click')));
    expect(result.current.tools[0]!.bindings![0]!.spec.kind).toBe('click');
    expect(result.current.routes.map((r) => r.gesture)).toEqual(['click']);
  });
});

describe('routes and conflicts in force', () => {
  const keyed = (id: string, k: string): Tool =>
    ({ id, bindings: [{ spec: { kind: 'key', key: k }, actionId: `${id}.run` }] }) as unknown as Tool;
  const set = (registry: Tool[], ambient: Tool[]): ToolsApi =>
    ({ registry: Object.fromEntries(registry.map((t) => [t.id, t])), ambient, active: null, routed: null, hotkeyStack: [] }) as unknown as ToolsApi;

  it('reports no tie between registry tools, which take turns in the active slot', () => {
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(set([keyed('rect', 'L'), keyed('ellipse', 'L')], [])));
    expect(result.current.conflicts).toEqual([]);
  });

  it("lays binding overrides over the tools' routes and conflicts", () => {
    const overrides = new Map([['b#0', { kind: 'key', key: 'L' }]]) as ResolvedBindingOverrides;
    const { result } = renderHook(() => useToolReflection({ bindingOverrides: overrides }));
    act(() => result.current.onToolsCreated(set([], [keyed('a', 'L'), keyed('b', 'M')])));
    expect(result.current.routes.map((r) => r.arg)).toEqual(['L', 'L']);
    expect(result.current.conflicts.map((c) => c.ownerIds)).toEqual([['a', 'b']]);
  });

  it("checks the actions' bindings against the tools'", () => {
    const actions = [{ id: 'act', defaultBinding: { kind: 'key', key: 'L' } }] as unknown as Action[];
    const { result } = renderHook(() => useToolReflection({ actions }));
    act(() => result.current.onToolsCreated(set([], [keyed('a', 'L')])));
    expect(result.current.conflicts).toHaveLength(1);
  });
});

describe('the entry an id routes to', () => {
  const dragging = (id: string, button: 'primary' | 'middle'): Tool =>
    ({ id, bindings: [{ spec: { kind: 'drag', button }, actionId: `${id}.${button}` }] }) as unknown as Tool;

  it('routes an id in the registry and the ambient slot to its ambient entry', () => {
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated({
      registry: { hand: dragging('hand', 'primary') }, ambient: [dragging('hand', 'middle')], active: 'hand', routed: 'hand', hotkeyStack: [],
    } as unknown as ToolsApi));
    expect(result.current.routes.map((r) => r.actionId)).toEqual(['hand.middle']);
    expect(result.current.bindingTools.map((t) => t.bindings![0]!.actionId)).toEqual(['hand.middle']);
    // The dev pages still show the id under registry.
    expect(result.current.slots.registry).toEqual(['hand']);
  });

  it('routes an id a preset brings and the ambient slot holds to its ambient entry', () => {
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(
      { registry: {}, ambient: [dragging('move', 'middle')], active: null, routed: null, hotkeyStack: [] } as unknown as ToolsApi,
      [dragging('move', 'primary')],
    ));
    expect(result.current.routes.map((r) => r.actionId)).toEqual(['move.middle']);
    expect(result.current.bindingTools).toHaveLength(1);
    expect(result.current.bindingTools[0]!.bindings![0]!.actionId).toBe('move.middle');
  });
});

describe('tool slots', () => {
  const both = { registry: { hand: tool('hand') }, ambient: [tool('hand'), tool('resize')] };

  it('gives an id in both slots the registry, in the list and on the dev pages alike', () => {
    expect(slottedTools(both).map(({ slot, tool: t }) => `${slot}:${t.id}`)).toEqual(['registry:hand', 'ambient:resize']);
    const slots = { registry: ['hand'], ambient: ['hand', 'resize'] };
    expect(toolSlotOf(slots, 'hand')).toBe('registry');
    expect(toolSlotOf(slots, 'resize')).toBe('ambient');
  });

  it('counts an id in both slots once, under registry', () => {
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated({ ...both, active: 'hand', routed: 'hand', hotkeyStack: [] } as unknown as ToolsApi));
    expect(result.current.slots).toEqual({ registry: ['hand'], ambient: ['resize'], contribution: [] });
  });
});

describe('toolSetSignature', () => {
  const slots = (registry: string[], ambient: string[]) => ({
    registry: Object.fromEntries(registry.map((id) => [id, tool(id)])),
    ambient: ambient.map(tool),
  });

  it('changes when only the ambient slot does', () => {
    expect(toolSetSignature(slots(['select'], ['resize']))).not.toBe(toolSetSignature(slots(['select'], ['resize', 'rotate'])));
  });

  it('tells a tool in the registry from the same id in the ambient slot', () => {
    expect(toolSetSignature(slots(['hand'], []))).not.toBe(toolSetSignature(slots([], ['hand'])));
  });
});

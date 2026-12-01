import { act, renderHook } from '@testing-library/react';
import type { Tool, ToolsApi } from '@weasel-js/core';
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

  it('serves the new bindings when a tool keeps its id but rebinds', () => {
    const bound = (kind: string): ToolsApi => ({
      registry: { rect: { id: 'rect', bindings: [{ spec: { kind }, actionId: 'insert' }] } },
      ambient: [], active: 'rect', routed: 'rect',
    }) as unknown as ToolsApi;
    const { result } = renderHook(() => useToolReflection());
    act(() => result.current.onToolsCreated(bound('drag')));
    act(() => result.current.onToolsCreated(bound('click')));
    expect(result.current.tools[0]!.bindings![0]!.spec.kind).toBe('click');
    expect(result.current.routes.map((r) => r.gesture)).toEqual(['click']);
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
    act(() => result.current.onToolsCreated({ ...both, active: 'hand', routed: 'hand' } as unknown as ToolsApi));
    expect(result.current.slots).toEqual({ registry: ['hand'], ambient: ['resize'] });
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

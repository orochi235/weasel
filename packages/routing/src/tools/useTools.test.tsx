/**
 * `useTools` compares each render's tools against the last ones it kept, and
 * `has` answers from them. A render React throws away must leave neither its
 * tools nor its comparison behind.
 */
import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useLayoutEffect, useState } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { ActiveToolContextProvider, useActiveToolContext, type ActiveToolContextValue } from '../interactions/actions/activeToolContext';
import { useTools, type ToolsApi } from './useTools';
import type { AnyTool } from './types';
import { defineTool } from './defineTool';
import { useToolOptionTunings } from './useToolOptionValues';
import type { ActionTuning } from '../interactions/actions/tuning';

const tool = (id: string): AnyTool => ({ id, eligibility: { focus: true }, bindings: [] }) as unknown as AnyTool;
const a = tool('a');
const b = tool('b');

function setup(): { committed: () => ToolsApi; bump: () => void } {
  let committed!: ToolsApi;
  let bump!: () => void;
  function Host({ registry }: { registry: Record<string, AnyTool> }): null {
    const [, set] = useState(0);
    bump = () => set((n) => n + 1);
    // A fresh literal every render, as callers commonly pass it.
    const tools = useTools({ registry: { ...registry } });
    useLayoutEffect(() => { committed = tools; });
    return null;
  }
  renderThenAbandon<Record<string, AnyTool>>({ a }, { a, b }, (registry) => (
    <ActiveToolContextProvider><Host registry={registry} /></ActiveToolContextProvider>
  ));
  return { committed: () => committed, bump: () => bump() };
}

describe('useTools ids', () => {
  it('treats an id named like an Object.prototype member as no tool', () => {
    let tools!: ToolsApi<unknown>;
    function Host(): null {
      tools = useTools({ registry: { a } });
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    expect(tools.has('toString')).toBe(false);
    expect(() => tools.setActive('constructor')).toThrow(/not in registry/);
    expect(() => tools.engageHotkey('toString')).toThrow(/not in registry/);
  });
});

describe('useTools registry ids', () => {
  function mount(opts: Parameters<typeof useTools>[0]): ToolsApi<unknown> {
    let tools!: ToolsApi<unknown>;
    function Host(): null {
      tools = useTools(opts);
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    return tools;
  }

  it('throws when a registry key differs from its tool id', () => {
    expect(() => mount({ registry: { pen: a } })).toThrow(/registry key "pen" holds the tool "a"/);
  });

  it('throws when two different tools share an id', () => {
    expect(() => mount({ registry: { a }, ambient: [tool('a')] })).toThrow(/two different tools share the id "a"/);
  });

  it('merges one tool object passed in both registry and ambient', () => {
    expect(mount({ registry: { a }, ambient: [a] }).has('a')).toBe(true);
  });

  it('routes to a tool passed in both registry and ambient that declares no focus of its own', () => {
    const quiet = { id: 'q', eligibility: { focus: false }, bindings: [] } as unknown as AnyTool;
    expect(mount({ active: 'q', registry: { q: quiet }, ambient: [quiet] }).routed).toBe('q');
  });

  it('takes a registry passed again in a new order', () => {
    let tools!: ToolsApi<unknown>;
    function Host({ registry }: { registry: Record<string, AnyTool> }): null {
      tools = useTools({ registry });
      return null;
    }
    const view = render(<ActiveToolContextProvider><Host registry={{ a, b }} /></ActiveToolContextProvider>);
    view.rerender(<ActiveToolContextProvider><Host registry={{ b, a }} /></ActiveToolContextProvider>);
    expect(Object.keys(tools.registry)).toEqual(['b', 'a']);
  });
});

describe('useTools after an abandoned render', () => {
  it('answers has() from the committed registry', () => {
    expect(setup().committed().has('b')).toBe(false);
  });

  it('keeps its identity on the next render of the same tools', () => {
    const { committed, bump } = setup();
    const before = committed();
    act(() => { bump(); });
    expect(committed()).toBe(before);
  });
});

describe('useTools hotkey holds', () => {
  it('releases its own hold, not a tool held on a key above it', () => {
    let tools!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function Host(): null {
      tools = useTools({ registry: { a, b } });
      ctx = useActiveToolContext();
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    act(() => { tools.engageHotkey('a'); });
    // What `tool.offhand` does while its key is down.
    act(() => { ctx.pushHotkey('b'); });
    act(() => { tools.disengageHotkey(); });
    expect(ctx.hotkeyStack).toEqual(['b']);
  });

  it('releases its own hold of a tool, not a later hold of the same tool on its key', () => {
    let tools!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function Host(): null {
      tools = useTools({ registry: { a, b } });
      ctx = useActiveToolContext();
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    act(() => { tools.engageHotkey('a'); });
    act(() => { ctx.pushHotkey('b'); });
    act(() => { ctx.pushHotkey('a'); });
    act(() => { tools.disengageHotkey(); });
    expect(ctx.hotkeyStack).toEqual(['b', 'a']);
  });

  it('releases nothing when it holds nothing, leaving a tool held on its key', () => {
    let tools!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function Host(): null {
      tools = useTools({ registry: { a, b } });
      ctx = useActiveToolContext();
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    act(() => { ctx.pushHotkey('b'); });
    act(() => { tools.disengageHotkey(); });
    expect(ctx.hotkeyStack).toEqual(['b']);
  });

  it('releases its holds when it unmounts, under a provider that stays', () => {
    let tools!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function Host(): null {
      tools = useTools({ registry: { a, b } });
      return null;
    }
    function Probe(): null {
      ctx = useActiveToolContext();
      return null;
    }
    const { rerender } = render(<ActiveToolContextProvider><Probe /><Host /></ActiveToolContextProvider>);
    act(() => { ctx.pushHotkey('b'); });
    act(() => { tools.engageHotkey('a'); });
    rerender(<ActiveToolContextProvider><Probe /></ActiveToolContextProvider>);
    expect(ctx.hotkeyStack).toEqual(['b']);
  });
});

describe('useTools holds of a tool leaving the registry', () => {
  it('releases the hold for good, and its disengage releases no other', () => {
    let tools!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function Host({ registry }: { registry: Record<string, AnyTool> }): null {
      tools = useTools({ registry });
      ctx = useActiveToolContext();
      return null;
    }
    const tree = (registry: Record<string, AnyTool>) => <ActiveToolContextProvider><Host registry={registry} /></ActiveToolContextProvider>;
    const { rerender } = render(tree({ a, b }));
    act(() => { tools.engageHotkey('a'); });
    act(() => { tools.engageHotkey('b'); });
    rerender(tree({ a }));
    expect(ctx.hotkeyStack).toEqual(['a']);
    rerender(tree({ a, b }));
    expect(ctx.hotkeyStack).toEqual(['a']);
    act(() => { tools.disengageHotkey(); });
    expect(ctx.hotkeyStack).toEqual(['a']);
    act(() => { tools.disengageHotkey(); });
    expect(ctx.hotkeyStack).toEqual([]);
  });
});

describe('useTools hotkeyEngaged', () => {
  it('names only a tool of its own registry, under a provider shared with another canvas', () => {
    let one!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function One(): null {
      one = useTools({ registry: { a } });
      ctx = useActiveToolContext();
      return null;
    }
    function Two(): null {
      useTools({ registry: { b } });
      return null;
    }
    render(<ActiveToolContextProvider><One /><Two /></ActiveToolContextProvider>);
    act(() => { ctx.pushHotkey('a'); });
    act(() => { ctx.pushHotkey('b'); });
    expect(one.hotkeyEngaged).toBe('a');
  });

  it('reports the whole hotkey stack the dispatcher walks, held entries of any slot, and again when a lower hold changes', () => {
    let tools!: ToolsApi<unknown>;
    let ctx!: ActiveToolContextValue;
    function Host(): null {
      tools = useTools({ registry: { a, b } });
      ctx = useActiveToolContext();
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    act(() => { ctx.pushHotkey('b'); });
    act(() => { ctx.pushHotkey('a'); });
    act(() => { ctx.pushHotkey('ambient-hand'); });
    expect(tools.hotkeyStack).toEqual(['b', 'a', 'ambient-hand']);
    expect(tools.hotkeyEngaged).toBe('a');
    const before = tools;
    act(() => { ctx.popHotkey('b'); });
    expect(tools.hotkeyStack).toEqual(['a', 'ambient-hand']);
    // The newest hold is unchanged, and the api is still a new one, so `onToolsCreated` reports the lower change.
    expect(tools.hotkeyEngaged).toBe('a');
    expect(tools).not.toBe(before);
  });
});

describe('useTools routedNow', () => {
  it('names the tool made active earlier in the same event, and tunes its action with that tool’s options', () => {
    const sized = (id: string, size: number) => defineTool({
      id,
      options: { actionId: 'paint', prefs: { name: id, children: { size: { kind: 'number', name: 'Size', description: '', default: size } } } },
    });
    const registry = { pen: sized('pen', 3), brush: sized('brush', 40) };
    const tunings: ActionTuning[] = [];
    const actions = { tune: (_id: string, t: ActionTuning) => { tunings.push(t); return () => {}; } };
    let tools!: ToolsApi<unknown>;
    function Host(): null {
      tools = useTools({ active: 'pen', registry });
      useToolOptionTunings(actions, registry, tools.routedNow);
      return null;
    }
    render(<ActiveToolContextProvider><Host /></ActiveToolContextProvider>);
    const params = () => Object.assign({}, ...tunings.map((t) => (t.params as () => object)()));
    expect(params()).toEqual({ size: 3 });
    act(() => {
      tools.setActive('brush');
      expect(tools.activeNow()).toBe('brush');
      expect(tools.active).toBe('pen');
      expect(tools.routedNow()).toBe('brush');
      expect(params()).toEqual({ size: 40 });
    });
    expect(tools.routed).toBe('brush');
  });
});

describe('useTools active', () => {
  it('checks the initial tool on mount only, so a later registry may drop it', () => {
    let tools!: ToolsApi<unknown>;
    function Host({ registry }: { registry: Record<string, AnyTool> }): null {
      tools = useTools({ active: 'a', registry });
      return null;
    }
    const view = render(<ActiveToolContextProvider><Host registry={{ a, b }} /></ActiveToolContextProvider>);
    act(() => { tools.setActive('b'); });
    view.rerender(<ActiveToolContextProvider><Host registry={{ b }} /></ActiveToolContextProvider>);
    expect(tools.active).toBe('b');
    expect(() => render(<ActiveToolContextProvider><Host registry={{ b }} /></ActiveToolContextProvider>)).toThrow(/not in registry/);
  });
});

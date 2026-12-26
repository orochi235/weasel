/**
 * A mode's `defaultTool` becomes active as the mode is entered, and the tool it
 * replaced comes back as the mode is left.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { type ReactNode, useEffect, useRef } from 'react';
import { createModeRegistry, NORMAL, type ModeDefinition } from '@weasel-js/modes';
import { ActiveToolContextProvider } from '../interactions/actions/activeToolContext';
import { useTools } from './useTools';
import type { AnyTool } from './types';
import type { ToolsApi } from './useTools';

const tool = (id: string): AnyTool => ({ id, eligibility: { focus: true }, bindings: [] }) as unknown as AnyTool;
const registry = { select: tool('select'), anchors: tool('anchors'), brush: tool('brush') };

const EDIT: ModeDefinition = { id: 'edit', kind: 'soft', allows: [], scoping: false, defaultTool: 'anchors' };
const BARE: ModeDefinition = { id: 'bare', kind: 'soft', allows: [], scoping: false };
const AMBIENT: ModeDefinition = { id: 'ambient', kind: 'soft', allows: [], scoping: false, defaultTool: 'laser' };
const MISSING: ModeDefinition = { id: 'missing', kind: 'soft', allows: [], scoping: false, defaultTool: 'nope' };

function setup(initial = 'normal') {
  const modes = createModeRegistry({ modes: [NORMAL, EDIT, BARE, AMBIENT, MISSING], initial });
  const wrapper = ({ children }: { children: ReactNode }) => <ActiveToolContextProvider>{children}</ActiveToolContextProvider>;
  // StrictMode runs every effect twice, as a re-run would; a StrictMode inside an arrow wrapper does not.
  const { result, rerender } = renderHook(() => useTools({ active: 'select', registry, ambient: [tool('laser')], modes }), { wrapper, reactStrictMode: true });
  const enter = (id: string) => act(() => modes.setMode(id));
  return { result, rerender, enter, modes };
}

describe('a mode with a default tool', () => {
  it('activates it on entry and restores the prior tool on exit', () => {
    const { result, enter } = setup();
    enter('edit');
    expect(result.current.active).toBe('anchors');
    act(() => result.current.setActive('brush'));
    enter('normal');
    expect(result.current.active).toBe('select');
  });

  it('says which tool leaving the mode returns to, which the tool active on entry sets', () => {
    const { result, enter } = setup();
    expect(result.current.modeReturnTool()).toBeUndefined();
    act(() => result.current.setActive('brush'));
    enter('edit');
    expect(result.current.modeReturnTool()).toBe('brush');
    enter('normal');
    expect([result.current.active, result.current.modeReturnTool()]).toEqual(['brush', undefined]);
    enter('bare');
    expect(result.current.modeReturnTool()).toBeUndefined();
  });

  it('activates it when the canvas mounts already in the mode', () => {
    const { result, enter } = setup('edit');
    expect(result.current.active).toBe('anchors');
    enter('normal');
    expect(result.current.active).toBe('select');
  });

  it('keeps a tool picked in the mode through a re-render', () => {
    const { result, rerender } = setup('edit');
    act(() => result.current.setActive('brush'));
    rerender();
    expect(result.current.active).toBe('brush');
  });

  it('keeps a tool another effect picks as the canvas mounts, when StrictMode re-runs the effects', () => {
    const modes = createModeRegistry({ modes: [NORMAL, EDIT], initial: 'edit' });
    const wrapper = ({ children }: { children: ReactNode }) => <ActiveToolContextProvider>{children}</ActiveToolContextProvider>;
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry, modes });
      const { setActive } = tools;
      const picked = useRef(false);
      useEffect(() => {
        if (picked.current) return;
        picked.current = true;
        setActive('brush');
      }, [setActive]);
      return tools;
    }, { wrapper, reactStrictMode: true });
    expect(result.current.active).toBe('brush');
    act(() => modes.setMode('normal'));
    expect(result.current.active).toBe('select');
  });

  it('restores the prior tool when leaving for a mode with none', () => {
    const { result, enter } = setup();
    enter('edit');
    enter('bare');
    expect(result.current.active).toBe('select');
  });

  it('leaves the tool alone in a mode with none, or one the canvas does not mount', () => {
    const { result, enter } = setup();
    enter('bare');
    expect(result.current.active).toBe('select');
    enter('missing');
    expect(result.current.active).toBe('select');
  });

  it('leaves the tool alone in a mode whose default is an ambient tool, which cannot be made active', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { result, enter } = setup('ambient');
      expect(result.current.active).toBe('select');
      enter('normal');
      enter('ambient');
      expect(result.current.active).toBe('select');
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });

  it('restores the prior tool when the mode is entered and left in one event', () => {
    const { result, modes } = setup();
    act(() => { modes.setMode('edit'); modes.setMode('normal'); });
    expect(result.current.active).toBe('select');
  });

  it('restores the prior tool when the mode registry goes away', () => {
    const modes = createModeRegistry({ modes: [NORMAL, EDIT], initial: 'normal' });
    const wrapper = ({ children }: { children: ReactNode }) => <ActiveToolContextProvider>{children}</ActiveToolContextProvider>;
    const { result, rerender } = renderHook(
      ({ on }: { on: boolean }) => useTools({ active: 'select', registry, ...(on ? { modes } : {}) }),
      { wrapper, initialProps: { on: true } },
    );
    act(() => modes.setMode('edit'));
    expect(result.current.active).toBe('anchors');
    rerender({ on: false });
    expect(result.current.active).toBe('select');
  });

  it('activates a default tool that registers after its mode was entered', () => {
    const modes = createModeRegistry({ modes: [NORMAL, EDIT], initial: 'normal' });
    const wrapper = ({ children }: { children: ReactNode }) => <ActiveToolContextProvider>{children}</ActiveToolContextProvider>;
    const early = { select: registry.select, brush: registry.brush };
    const { result, rerender } = renderHook(
      ({ tools }: { tools: Record<string, AnyTool> }) => useTools({ active: 'select', registry: tools, modes }),
      { wrapper, initialProps: { tools: early as Record<string, AnyTool> } },
    );
    act(() => modes.setMode('edit'));
    expect(result.current.active).toBe('select');
    rerender({ tools: registry });
    expect(result.current.active).toBe('anchors');
    act(() => modes.setMode('normal'));
    expect(result.current.active).toBe('select');
  });

  it('restores the tool a late default replaced when the one active at entry is gone, whenever it went', () => {
    const { select, anchors, brush } = registry;
    const goneBefore: Record<string, AnyTool>[] = [{ brush }, { brush, anchors }];
    const goneAfter: Record<string, AnyTool>[] = [{ select, brush, anchors }, { brush, anchors }];
    for (const steps of [goneBefore, goneAfter]) {
      const modes = createModeRegistry({ modes: [NORMAL, EDIT], initial: 'normal' });
      const wrapper = ({ children }: { children: ReactNode }) => <ActiveToolContextProvider>{children}</ActiveToolContextProvider>;
      const { result, rerender } = renderHook(
        ({ tools }: { tools: Record<string, AnyTool> }) => useTools({ active: 'select', registry: tools, modes }),
        { wrapper, initialProps: { tools: { select, brush } as Record<string, AnyTool> } },
      );
      act(() => modes.setMode('edit'));
      act(() => result.current.setActive('brush'));
      for (const tools of steps) rerender({ tools });
      expect(result.current.active).toBe('anchors');
      act(() => modes.setMode('normal'));
      expect(result.current.active).toBe('brush');
    }
  });
});

describe('a mode with a default tool, over canvases sharing the active tool', () => {
  const full = { select: registry.select, anchors: registry.anchors, brush: registry.brush };
  const plain = { select: registry.select, brush: registry.brush };

  function mount(canvases: Record<string, Record<string, AnyTool>>, initial = 'normal') {
    const modes = createModeRegistry({ modes: [NORMAL, EDIT, BARE], initial });
    let tools!: ToolsApi<unknown>;
    function Canvas({ held }: { held: Record<string, AnyTool> }): null {
      tools = useTools({ active: 'select', registry: held, modes });
      return null;
    }
    const tree = (shown: Record<string, Record<string, AnyTool>>) => (
      <ActiveToolContextProvider>
        {Object.entries(shown).map(([id, held]) => <Canvas key={id} held={held} />)}
      </ActiveToolContextProvider>
    );
    const { rerender } = render(tree(canvases), { reactStrictMode: true });
    return {
      active: () => tools.active,
      pick: (id: string) => act(() => tools.setActive(id)),
      enter: (id: string) => act(() => modes.setMode(id)),
      show: (shown: Record<string, Record<string, AnyTool>>) => rerender(tree(shown)),
    };
  }

  it('restores the tool active before entry, whichever canvas mounts first or lacks the default', () => {
    for (const [a, b] of [[full, full], [full, plain], [plain, full]] as const) {
      for (const initial of ['normal', 'edit']) {
        const t = mount({ a, b }, initial);
        t.enter('edit');
        expect(t.active()).toBe('anchors');
        t.pick('brush');
        t.enter('bare');
        expect(t.active()).toBe('select');
      }
    }
  });

  it('stays in the mode while a canvas is left, and leaves it with the last', () => {
    const t = mount({ a: full, b: full });
    t.enter('edit');
    t.show({ b: full });
    expect(t.active()).toBe('anchors');
    t.show({});
    t.show({ c: full });
    expect(t.active()).toBe('anchors');
    t.enter('normal');
    expect(t.active()).toBe('select');
  });
});

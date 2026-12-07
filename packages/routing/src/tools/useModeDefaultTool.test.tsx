/**
 * A mode's `defaultTool` becomes active as the mode is entered, and the tool it
 * replaced comes back as the mode is left.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createModeRegistry, NORMAL, type ModeDefinition } from '@weasel-js/modes';
import { ActiveToolContextProvider } from '../interactions/actions/activeToolContext';
import { useTools } from './useTools';
import type { AnyTool } from './types';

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
});


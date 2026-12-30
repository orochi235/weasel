// src/tools/useKeybindings.test.ts
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { useTools } from './overlayBinding';
import { useKeybindings } from './useKeybindings';
import { createMiddleDragPanContribution, MIDDLE_DRAG_PAN_ID } from './builtin/hand/createDragPanContribution';
import { defineTool } from './overlayBinding';
import { ActiveToolContextProvider, useActiveToolContext } from '@weasel-js/routing/react';
import { ActionsProvider } from '@weasel-js/routing/react';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import { useGestureDispatcher } from '@weasel-js/routing/react';
import { useEffect, useRef } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { declaredToolShortcuts } from '@weasel-js/routing';
import { createModeRegistry, type CapabilityPattern, type ModeDefinition, type ModeRegistry } from '@weasel-js/modes';

const mode = (id: string, allows: CapabilityPattern[]): ModeDefinition => ({ id, kind: 'soft', allows, scoping: false });
const modesAllowing = (allows: CapabilityPattern[]): ModeRegistry =>
  createModeRegistry({ modes: [mode('only', allows)], initial: 'only' });

function press(key: string, type: 'keydown' | 'keyup' = 'keydown'): void {
  document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
}

/**
 * Pumps window key events into the dispatcher and publishes the `activeTool`
 * dep, which is what `tool.activate` / `tool.resetToDefault` need to run.
 *
 * Tool activation used to work in this file without any of this, because
 * `useKeybindings` also attached its own document `keydown` listener that
 * called `ToolsApi.setActive` directly. That second listener is gone (audit
 * 3.8) — activation is the `tool.activate` Action and nothing else — so a
 * harness that wants to assert activation BEHAVIOR has to mount the
 * dispatcher. Tests that only assert registration don't need it.
 */
function KeyDispatchHarness() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actions = useActionsRegistry();
  const ctx = useActiveToolContext();
  useDepSource('activeTool', () => ctx);
  useGestureDispatcher({
    canvasRef,
    actions: actions!,
    entriesById: new Map(),
  });
  return null;
}

function makeWrapper(initialActive = 'select', dispatch = false) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      DepRegistryProvider,
      null,
      createElement(
        ActionsProvider,
        null,
        createElement(ActiveToolContextProvider, {
          initialActive,
          children: dispatch
            ? [children, createElement(KeyDispatchHarness, { key: 'dispatch' })]
            : children,
        }),
      ),
    );
  };
}

describe('the keys a palette shows', () => {
  it('are the same read from the live bindings as from what the tools declare', () => {
    for (const keybinding of [
      { key: 'v' }, { key: ['v', 'V'] }, { key: ['[', '{'] }, { key: [']', '\u2018'] }, { key: ['p', 'b'] },
      { key: ['a', 'A'], mod: true, shift: true }, { key: 'x', shift: 'optional' as const }, { key: ['', 'v'] }, { key: '' },
    ]) {
      const pen = defineTool({ id: 'pen', keybinding });
      const { result } = renderHook(() => {
        const tools = useTools({ registry: { pen } });
        useKeybindings(tools);
        return tools;
      }, { wrapper: makeWrapper() });
      expect(result.current.shortcuts, JSON.stringify(keybinding)).toEqual(declaredToolShortcuts({ pen }));
    }
    const chips = (key: string[]) => declaredToolShortcuts({ pen: defineTool({ id: 'pen', keybinding: { key } }) }).pen!.map((c) => c.key);
    expect([chips(['v', 'V']), chips(['[', '{']), chips(['p', 'b'])]).toEqual([['v'], ['['], ['p', 'b']]);
  });
});

describe('useKeybindings', () => {
  it('switches active tool on ToolDef keybinding press', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools);
      return tools;
    }, { wrapper: makeWrapper('select', true) });

    expect(result.current.active).toBe('select');
    act(() => press('p'));
    expect(result.current.active).toBe('pen');
    act(() => press('v'));
    expect(result.current.active).toBe('select');
  });

  it('honors the keybinding a tool declares, whatever its id', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen',    keybinding: { key: 'b' } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools);
      return tools;
    }, { wrapper: makeWrapper('select', true) });

    act(() => press('p'));
    expect(result.current.active).toBe('select');
    act(() => press('b'));
    expect(result.current.active).toBe('pen');
  });

  it('gives a tool that declares no keybinding no activation key', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen' });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools);
      return useActionsRegistry();
    }, { wrapper: makeWrapper('select') });

    const activate = result.current?.list().find((a) => a.id === 'tool.activate');
    const bindings = (activate?.defaultBinding ?? []) as unknown as Array<{ opts: { params: { toolId: string } } }>;
    expect(bindings.map((b) => b.opts.params.toolId)).toEqual(['select']);
  });

  it('registers a single tool.activate action with one binding entry per tool keybinding', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools);
      return useActionsRegistry();
    }, { wrapper: makeWrapper('select') });

    const ids = result.current?.list().map((a) => a.id) ?? [];
    expect(ids).toContain('tool.activate');
    // No per-tool activate/shortcut actions any more.
    expect(ids).not.toContain('tool.activate.select');
    expect(ids).not.toContain('tool.shortcut.select');

    const activate = result.current?.list().find((a) => a.id === 'tool.activate');
    const bindings = (activate?.defaultBinding ?? []) as unknown as Array<{ opts: { params: { toolId: string } } }>;
    const toolIds = bindings.map((b) => b.opts.params.toolId);
    expect(toolIds).toContain('select');
    expect(toolIds).toContain('pen');
  });

  it('appends an entry for each ToolDef.keybinding to tool.activate.defaultBinding', () => {
    const select = defineTool({ id: 'select' });
    const lasso  = defineTool({ id: 'lasso',  keybinding: { key: 'L' } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, lasso } });
      useKeybindings(tools);
      return useActionsRegistry();
    }, { wrapper: makeWrapper('select') });

    const activate = result.current?.list().find((a) => a.id === 'tool.activate');
    expect(activate).toBeDefined();
    const bindings = (activate?.defaultBinding ?? []) as unknown as Array<{
      spec: { kind: string; key: string };
      opts: { params: { toolId: string } };
    }>;
    const lassoEntry = bindings.find((b) => b.opts.params.toolId === 'lasso');
    expect(lassoEntry).toBeDefined();
    expect(lassoEntry?.spec).toMatchObject({ kind: 'key', key: 'L' });
  });

  it('leaves tool.offhand to assembly, and registers it exactly once', () => {
    // Held-key engagement moved to the tool's own `hotkey` declaration, which
    // `useTools` reads. A second registration here is how Space-for-hand
    // would engage twice.
    const select = defineTool({ id: 'select' });
    const hand   = defineTool({ id: 'hand', hotkey: 'space' });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, hand } });
      useKeybindings(tools);
      return useActionsRegistry();
    }, { wrapper: makeWrapper('select') });

    const offhands = result.current?.list().filter((a) => a.id === 'tool.offhand') ?? [];
    expect(offhands).toHaveLength(1);
    const bindings = (offhands[0].defaultBinding ?? []) as unknown as Array<{
      spec: { kind: string; key: string };
      opts: { params: { toolId: string } };
    }>;
    expect(bindings).toHaveLength(1);
    expect(bindings[0].opts.params.toolId).toBe('hand');
    expect(bindings[0].spec).toMatchObject({ kind: 'keyHeld', key: ' ' });
  });

  it('does not register tool.offhand when no tool declares a held key', () => {
    const select = defineTool({ id: 'select' });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select } });
      useKeybindings(tools);
      return useActionsRegistry();
    }, { wrapper: makeWrapper('select') });

    const ids = result.current?.list().map((a) => a.id) ?? [];
    expect(ids).not.toContain('tool.offhand');
  });

  it('lets meta/ctrl combos through (system shortcuts like Cmd-R reload)', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const insert = defineTool({ id: 'insert', keybinding: { key: 'r' } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, insert } });
      useKeybindings(tools);
      return tools;
    }, { wrapper: makeWrapper('select', true) });

    // Cmd-R must NOT switch tools (browser reload).
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', metaKey: true, bubbles: true }));
    });
    expect(result.current.active).toBe('select');

    // Ctrl-R likewise.
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', ctrlKey: true, bubbles: true }));
    });
    expect(result.current.active).toBe('select');

    // Bare R still switches.
    act(() => press('r'));
    expect(result.current.active).toBe('insert');
  });

  it('supports mod-aware bindings (Cmd/Ctrl+D)', () => {
    // `mod` is now resolved by the dispatcher's matcher, which is
    // PLATFORM-AWARE: meta on mac, ctrl elsewhere, with the other platform's
    // key forbidden. The deleted document listener used the looser
    // `matchesKeyBinding`, where `mod` meant "meta OR ctrl" on every
    // platform — so Cmd+D fired on Windows too. jsdom reports non-mac, so
    // the modifier under test here is Ctrl.
    const IS_MAC = /mac/i.test(
      (navigator as { platform?: string }).platform ?? navigator.userAgent,
    );
    const select  = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const stylize = defineTool({ id: 'stylize', keybinding: { key: 'd', mod: true } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, stylize } });
      useKeybindings(tools);
      return tools;
    }, { wrapper: makeWrapper('select', true) });

    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'd', bubbles: true,
        ...(IS_MAC ? { metaKey: true } : { ctrlKey: true }),
      }));
    });
    expect(result.current.active).toBe('stylize');

    // The other platform's modifier must NOT fire it.
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'd', bubbles: true,
        ...(IS_MAC ? { ctrlKey: true } : { metaKey: true }),
      }));
    });
    expect(result.current.active).toBe('select');
  });

  it('enabled: false skips all wiring', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' } });
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools, { enabled: false });
      return tools;
    }, { wrapper: makeWrapper('select', true) });

    act(() => press('p'));
    expect(result.current.active).toBe('select');
  });

  it('follows enabled when it changes', () => {
    const registry = {
      select: defineTool({ id: 'select', keybinding: { key: 'v' } }),
      pen: defineTool({ id: 'pen', keybinding: { key: 'p' } }),
    };
    const ids = (reg: ReturnType<typeof useActionsRegistry>) => (reg?.list() ?? []).map((a) => a.id);
    const { result, rerender } = renderHook(({ enabled }: { enabled: boolean }) => {
      const tools = useTools({ active: 'select', registry });
      useKeybindings(tools, { enabled });
      return useActionsRegistry();
    }, { wrapper: makeWrapper('select'), initialProps: { enabled: true } });

    expect(ids(result.current)).toContain('tool.activate');
    rerender({ enabled: false });
    expect(ids(result.current)).not.toContain('tool.activate');
    rerender({ enabled: true });
    expect(ids(result.current)).toContain('tool.activate');
  });

  it('skips when focus is in an editable element', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' } });
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools);
      return tools;
    }, { wrapper: makeWrapper('select', true) });

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
    });
    expect(result.current.active).toBe('select');

    document.body.removeChild(input);
  });

  describe('Escape returns to default tool', () => {
    it('Escape switches active tool back to the initial active by default', () => {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', keybinding: { key: 'p' } });
      const { result } = renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools);
        return tools;
      }, { wrapper: makeWrapper('select', true) });

      act(() => press('p'));
      expect(result.current.active).toBe('pen');
      act(() => press('Escape'));
      expect(result.current.active).toBe('select');
    });

    it('returns to the tool active when the hook was enabled, not the one at its first render', () => {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', keybinding: { key: 'p' } });
      const hand   = defineTool({ id: 'hand' });
      const { result, rerender } = renderHook(({ on }: { on: boolean }) => {
        const tools = useTools({ active: 'select', registry: { select, pen, hand } });
        useKeybindings(tools, { enabled: on });
        return tools;
      }, { wrapper: makeWrapper('select', true), initialProps: { on: false } });

      act(() => { result.current.setActive('hand'); });
      rerender({ on: true });
      act(() => press('p'));
      expect(result.current.active).toBe('pen');
      act(() => press('Escape'));
      expect(result.current.active).toBe('hand');
    });

    it('explicit defaultTool wins over the snapshotted initial', () => {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', keybinding: { key: 'p' } });
      const hand   = defineTool({ id: 'hand', keybinding: { key: 'h' } });
      const { result } = renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen, hand } });
        useKeybindings(tools, { defaultTool: 'hand' });
        return tools;
      }, { wrapper: makeWrapper('select', true) });

      act(() => press('p'));
      expect(result.current.active).toBe('pen');
      act(() => press('Escape'));
      expect(result.current.active).toBe('hand');
    });

    it('returns to the replacing api\'s default after a tools takeover is replaced, and to the first\'s on return', () => {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', keybinding: { key: 'p' } });
      const hand   = defineTool({ id: 'hand' });
      const registry = { select, pen, hand };
      const { result, rerender } = renderHook(({ which }: { which: 'a' | 'b' }) => {
        const a = useTools({ active: 'select', registry });
        const b = useTools({ active: 'select', registry });
        const tools = which === 'a' ? a : b;
        useKeybindings(tools);
        return tools;
      }, { wrapper: makeWrapper('select', true), initialProps: { which: 'a' as 'a' | 'b' } });

      act(() => { result.current.setActive('hand'); });
      rerender({ which: 'b' });
      act(() => press('p'));
      expect(result.current.active).toBe('pen');
      act(() => press('Escape'));
      expect(result.current.active).toBe('hand');

      rerender({ which: 'a' });
      act(() => press('p'));
      act(() => press('Escape'));
      expect(result.current.active).toBe('select');
    });

    it('keeps an api\'s default through a change to its registry', () => {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', keybinding: { key: 'p' } });
      const hand   = defineTool({ id: 'hand' });
      const { result, rerender } = renderHook(({ more }: { more: boolean }) => {
        const tools = useTools({ active: 'select', registry: more ? { select, pen, hand } : { select, pen } });
        useKeybindings(tools);
        return tools;
      }, { wrapper: makeWrapper('select', true), initialProps: { more: false } });

      rerender({ more: true });
      act(() => { result.current.setActive('hand'); });
      act(() => press('p'));
      act(() => press('Escape'));
      expect(result.current.active).toBe('select');
    });

    it('defaultTool: null disables the Escape behavior', () => {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', keybinding: { key: 'p' } });
      const { result } = renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools, { defaultTool: null });
        return tools;
      }, { wrapper: makeWrapper('select', true) });

      act(() => press('p'));
      expect(result.current.active).toBe('pen');
      act(() => press('Escape'));
      expect(result.current.active).toBe('pen');
    });
  });

  describe('modes gate', () => {
    // `ToolDef.capabilities` used to describe an intent the runtime never
    // enforced: `ToolPalette` greyed an ineligible tool's button while its
    // keyboard shortcut still activated it, and once active its routes ran
    // unfiltered (audit 3.10). Activation now consults the same predicate.
    function setup(modes?: ModeRegistry) {
      const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
      const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' }, capabilities: ['path.create'] });
      return renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools, modes ? { modes } : {});
        return tools;
      }, { wrapper: makeWrapper('select', true) });
    }

    it('refuses activation when the tool is ineligible', () => {
      const { result } = setup(modesAllowing([]));
      act(() => press('p'));
      expect(result.current.active).toBe('select');
    });

    it('allows activation when the tool is eligible', () => {
      const { result } = setup(modesAllowing(['path.create']));
      act(() => press('p'));
      expect(result.current.active).toBe('pen');
    });

    it('passes a barred tool\'s key on to the next binding, rather than swallowing it', () => {
      const ran = vi.fn();
      const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
      const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' }, capabilities: ['path.create'] });
      const modes = modesAllowing([]);
      renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools, { modes });
        const registry = useActionsRegistry();
        useEffect(() => registry?.register({
          id: 'other.p', label: 'other', defaultBinding: { kind: 'key', key: 'p' },
          invoker: { timing: 'immediate', run: ran },
        }), [registry]);
        return tools;
      }, { wrapper: makeWrapper('select', true) });
      act(() => press('p'));
      expect(ran).toHaveBeenCalledTimes(1);
    });

    it('resets the tool after an activation in the same event', () => {
      const select = defineTool({ id: 'select' });
      const pen = defineTool({ id: 'pen' });
      const { result } = renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools, { defaultTool: 'select' });
        return { tools, actions: useActionsRegistry() };
      }, { wrapper: makeWrapper('select', true) });
      act(() => {
        const { tools, actions } = result.current;
        tools.setActive('pen');
        expect(tools.activeNow()).toBe('pen');
        expect(actions!.trigger('tool.resetToDefault')).toBe(true);
        expect(tools.activeNow()).toBe('select');
      });
    });

    it('leaves the active tool alone when defaultTool names an ambient entry', () => {
      const select = defineTool({ id: 'select' });
      const pan = createMiddleDragPanContribution();
      const { result } = renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select }, ambient: [pan] });
        useKeybindings(tools, { defaultTool: MIDDLE_DRAG_PAN_ID });
        return { tools, actions: useActionsRegistry() };
      }, { wrapper: makeWrapper('select', true) });
      expect(result.current.tools.has(MIDDLE_DRAG_PAN_ID)).toBe(true);
      act(() => { expect(result.current.actions!.trigger('tool.resetToDefault')).toBe(false); });
      act(() => press('Escape'));
      expect(result.current.tools.active).toBe('select');
    });

    it('refuses Escape a default tool the mode bars, as it refuses that tool\'s key', () => {
      const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
      const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' }, capabilities: ['path.create'] });
      const { result } = renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools, { modes: modesAllowing([]), defaultTool: 'pen' });
        return tools;
      }, { wrapper: makeWrapper('select', true) });
      act(() => press('Escape'));
      expect(result.current.active).toBe('select');
    });

    it('reads the mode at the keypress, not at mount', () => {
      const modes = createModeRegistry({
        modes: [mode('look', []), mode('draw', ['path.create'])], initial: 'look',
      });
      const { result } = setup(modes);
      act(() => press('p'));
      expect(result.current.active).toBe('select');
      act(() => { modes.setMode('draw'); });
      act(() => press('p'));
      expect(result.current.active).toBe('pen');
    });
  });

  it('gates on the committed modes, not an abandoned render\'s', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    const pen    = defineTool({ id: 'pen',    keybinding: { key: 'p' } });
    const Wrapper = makeWrapper('select', true);
    const committed = modesAllowing([]);
    const abandoned = modesAllowing([]);
    const committedRead = vi.spyOn(committed, 'current');
    const abandonedRead = vi.spyOn(abandoned, 'current');
    function Probe({ modes }: { modes: ModeRegistry }) {
      const tools = useTools({ active: 'select', registry: { select, pen } });
      useKeybindings(tools, { modes });
      return null;
    }
    renderThenAbandon<ModeRegistry>(
      committed,
      abandoned,
      (modes) => createElement(Wrapper, null, createElement(Probe, { modes })),
    );
    act(() => press('p'));
    expect(abandonedRead).not.toHaveBeenCalled();
    expect(committedRead).toHaveBeenCalled();
  });

  it('refuses a trigger naming a tool the registry does not hold', () => {
    const select = defineTool({ id: 'select', keybinding: { key: 'v' } });
    let ran: boolean | undefined;
    const { result } = renderHook(() => {
      const tools = useTools({ active: 'select', registry: { select } });
      useKeybindings(tools);
      return { tools, registry: useActionsRegistry() };
    }, { wrapper: makeWrapper('select', true) });
    act(() => { ran = result.current.registry!.trigger('tool.activate', { toolId: 'nope' }); });
    expect(ran).toBe(false);
    expect(result.current.tools.active).toBe('select');
  });

  describe('tools that declare no keybinding', () => {
    function setup(modes?: ModeRegistry) {
      const select = defineTool({ id: 'select' });
      const pen    = defineTool({ id: 'pen', capabilities: ['path.create'] });
      return renderHook(() => {
        const tools = useTools({ active: 'select', registry: { select, pen } });
        useKeybindings(tools, modes ? { modes } : {});
        return { tools, registry: useActionsRegistry() };
      }, { wrapper: makeWrapper('select', true) });
    }

    it('still activate through a trigger', () => {
      const { result } = setup();
      let ran: boolean | undefined;
      act(() => { ran = result.current.registry!.trigger('tool.activate', { toolId: 'pen' }); });
      expect(ran).toBe(true);
      expect(result.current.tools.active).toBe('pen');
    });

    it('refuse a trigger naming an id the registry lacks, or a tool the mode bars', () => {
      const { result } = setup(modesAllowing([]));
      let missing: boolean | undefined;
      let barred: boolean | undefined;
      act(() => { missing = result.current.registry!.trigger('tool.activate', { toolId: 'nope' }); });
      act(() => { barred = result.current.registry!.trigger('tool.activate', { toolId: 'pen' }); });
      expect(missing).toBe(false);
      expect(barred).toBe(false);
      expect(result.current.tools.active).toBe('select');
    });
  });
});

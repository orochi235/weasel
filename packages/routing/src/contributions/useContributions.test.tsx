/**
 * Assembly reads declared eligibility, so an entry lands in a scope tier
 * because of what it says about itself — not because of which argument the
 * consumer passed it in.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useContributions } from './useContributions';
import type { Contribution } from './types';
import {
  ActiveToolContextProvider,
  useActiveToolContext,
  type ActiveToolContextValue,
} from '../interactions/actions/activeToolContext';
import { DepRegistryProvider, useDepSource } from '../interactions/actions/depRegistry';
import { useGestureDispatcher } from '../interactions/dispatcher/useGestureDispatcher';
import { ActionsProvider, useAction, useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { Action } from '../interactions/actions/action';
import { heldKeySpec } from '../interactions/actions/toolOffhand';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { hitPredicate } from '@weasel-js/gestures';
import { createModeRegistry, type CapabilityPattern, type ModeDefinition } from '@weasel-js/modes';
import { createKeymapStack } from '../keymaps/keymapStack';
import { dynamicActionId } from '../interactions/actions/actionIds';

const rect: Contribution = {
  id: 'rect',
  eligibility: { focus: true },
  bindings: [{ spec: { kind: 'drag' }, actionId: 'insert' }],
};
const hud: Contribution = {
  id: 'weasel-hud',
  eligibility: { claimed: true },
  bindings: [{ spec: { kind: 'drag', target: { kindOf: hitPredicate(() => true) } }, actionId: 'hud.drag' }],
};

function wrapper({ children }: { children: ReactNode }) {
  return <ActiveToolContextProvider>{children}</ActiveToolContextProvider>;
}

const overlayIds = (api: { overlays(): unknown[] }): string[] =>
  api.overlays().map((o) => (o as { id: string }).id);
const withOverlay = (entry: Contribution): Contribution => ({ ...entry, overlay: { id: entry.id } as never });

describe('useContributions', () => {
  it('draws a focused entry and a claimed entry, the active tier first', () => {
    const { result } = renderHook(
      () => useContributions({ entries: [withOverlay(hud), withOverlay(rect)], focused: 'rect' }),
      { wrapper },
    );
    expect(overlayIds(result.current)).toEqual(['rect', 'weasel-hud']);
  });

  it('includes a scalar zero overlay handle', () => {
    const { result } = renderHook(
      () => useContributions({ entries: [{ id: 'zero', eligibility: { always: true }, overlay: 0 }], focused: null }),
      { wrapper },
    );
    expect(result.current.overlays()).toEqual([0]);
  });

  it('omits an unfocused focus-only entry entirely', () => {
    const { result } = renderHook(
      () => useContributions({ entries: [withOverlay(rect), withOverlay(hud)], focused: 'other' }),
      { wrapper },
    );
    expect(overlayIds(result.current)).toEqual(['weasel-hud']);
  });
});

describe('a malformed capability tag', () => {
  const wild: Contribution = { id: 'app.stamp', eligibility: { always: true, capabilities: ['*.create'] } };
  const message = /contribution "app\.stamp" names capability "\*\.create"/;

  it('throws where the entry joins a canvas\'s registry', () => {
    expect(() => renderHook(() => useContributions({ entries: [wild], focused: null }), { wrapper })).toThrow(message);
  });

  it('throws where the entry is handed straight to a dispatcher', () => {
    const entriesById = new Map([[wild.id, wild]]);
    const mount = () => renderHook(() => useGestureDispatcher({
      canvasRef: { current: null }, actions: useActionsRegistry()!, entriesById,
    }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ActiveToolContextProvider><DepRegistryProvider><ActionsProvider>{children}</ActionsProvider></DepRegistryProvider></ActiveToolContextProvider>
      ),
    });
    expect(mount).toThrow(message);
  });
});

describe('overlays follow the assembly the dispatcher routes by', () => {
  const held = (id: string): Contribution => withOverlay({ id, eligibility: { focus: true } });

  it('orders two held entries newest hold first', () => {
    const { result } = renderHook(() => {
      const ctx = useActiveToolContext();
      const api = useContributions({ entries: [held('hand'), held('zoom')], focused: null });
      return { ctx, api };
    }, { wrapper });
    act(() => { result.current.ctx.pushHotkey('hand'); });
    act(() => { result.current.ctx.pushHotkey('zoom'); });
    expect(overlayIds(result.current.api)).toEqual(['zoom', 'hand']);
  });

  it('stops drawing an entry the active mode bars, and draws it again when the mode allows it', () => {
    const mode = (id: string, allows: CapabilityPattern[]): ModeDefinition =>
      ({ id, kind: 'soft', allows, scoping: false });
    const modes = createModeRegistry({ modes: [mode('draw', ['shape.create']), mode('view', [])], initial: 'draw' });
    const pen = withOverlay({ id: 'pen', eligibility: { always: true, capabilities: ['shape.create'] } });
    const { result } = renderHook(() => useContributions({ entries: [pen], focused: null, modes }), { wrapper });
    expect(overlayIds(result.current)).toEqual(['pen']);
    const before = result.current.overlays;
    act(() => { modes.setMode('view'); });
    expect(overlayIds(result.current)).toEqual([]);
    // A new function, so a layer list memoized on it is rebuilt.
    expect(result.current.overlays).not.toBe(before);
    act(() => { modes.setMode('draw'); });
    expect(overlayIds(result.current)).toEqual(['pen']);
  });
});

// `entries` was once captured inside a memo keyed only on the focused tool, so
// a consumer adding a tool without switching tools saw a live, hittable
// binding with no palette entry and no chrome — the "visible implies hittable"
// invariant inverted.
describe('a keymap draws its overlay while it is the innermost one open', () => {
  it('draws at its position while open and stops when it closes', () => {
    const stack = createKeymapStack();
    const loupe: Contribution = { ...withOverlay({ id: 'loupe', eligibility: { keymap: true } }), overlayPosition: 'after-selection' };
    const { result } = renderHook(() => {
      useDepSource('keymaps', () => stack);
      return useContributions({ entries: [loupe], focused: null });
    }, { wrapper: ({ children }) => <DepRegistryProvider>{wrapper({ children })}</DepRegistryProvider> });
    const closed = result.current.overlays;
    expect(closed('after-selection')).toEqual([]);
    act(() => { stack.push('loupe', 'Loupe'); });
    expect(result.current.overlays).not.toBe(closed);
    expect(overlayIds({ overlays: () => result.current.overlays('after-selection') })).toEqual(['loupe']);
    expect(result.current.overlays('top')).toEqual([]);
    act(() => { stack.closeAll(); });
    expect(result.current.overlays('after-selection')).toEqual([]);
  });
});

describe('ContributionsApi.entries tracks the entry list', () => {
  const pen: Contribution = {
    id: 'pen',
    eligibility: { always: true },
    bindings: [{ spec: { kind: 'drag' }, actionId: 'pen.draw' }],
  };

  it('shows an entry added with no change of focused tool', () => {
    const { result, rerender } = renderHook(
      ({ entries }: { entries: Contribution[] }) => useContributions({ entries, focused: 'rect' }),
      { wrapper, initialProps: { entries: [rect, hud] } },
    );
    expect(result.current.entries.map((e) => e.id)).toEqual(['rect', 'weasel-hud']);
    rerender({ entries: [rect, hud, pen] });
    expect(result.current.entries.map((e) => e.id)).toEqual(['rect', 'weasel-hud', 'pen']);
  });

  it('keeps one API identity while a rebuilt list holds the same entries', () => {
    const { result, rerender } = renderHook(
      ({ entries }: { entries: Contribution[] }) => useContributions({ entries, focused: 'rect' }),
      { wrapper, initialProps: { entries: [rect, hud] } },
    );
    const before = result.current;
    rerender({ entries: [rect, hud] });
    expect(result.current).toBe(before);
  });

  // Read while rendering — `<Canvas>` composes its layer list from
  // `overlays()` in a memo — so each render's API has to answer with that
  // render's entries, and an abandoned render's must not linger.
  it('answers a render-time read with that render\'s entries, and drops an abandoned render\'s', () => {
    const overlayOf = (id: string): Contribution => ({ id, eligibility: { always: true }, overlay: { id } as never });
    const a = overlayOf('a');
    const b = overlayOf('b');
    const seen: string[][] = [];
    let api!: ReturnType<typeof useContributions>;
    function Probe({ entries }: { entries: Contribution[] }): null {
      const rendered = useContributions({ entries, focused: null });
      seen.push(rendered.overlays().map((o) => (o as { id: string }).id));
      useLayoutEffect(() => { api = rendered; });
      return null;
    }
    renderThenAbandon([a], [a, b], (entries) => (
      <ActiveToolContextProvider><Probe entries={entries} /></ActiveToolContextProvider>
    ));
    expect(seen).toContainEqual(['a', 'b']);
    expect(api.overlays().map((o) => (o as { id: string }).id)).toEqual(['a']);
    expect(api.entries.map((e) => e.id)).toEqual(['a']);
  });
});

describe('route-conflict reporting sees action default bindings', () => {
  const collidingSpec = { kind: 'click', target: 'empty' } as const;

  const ambientEntry: Contribution = {
    id: 'ambient-entry',
    eligibility: { always: true },
    bindings: [{ spec: collidingSpec, actionId: 'entry.click' }],
  };

  const collidingAction: Action = {
    id: 'colliding.action',
    kind: 'immediate',
    deps: [],
    defaultBinding: collidingSpec,
    run: () => {},
  } as unknown as Action;

  function actionsWrapper({ children }: { children: ReactNode }) {
    return (
      <ActionsProvider>
        <ActiveToolContextProvider>{children}</ActiveToolContextProvider>
      </ActionsProvider>
    );
  }

  it('reports an entry binding that collides with an action default binding', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(
      () => {
        useAction(collidingAction);
        return useContributions({ entries: [ambientEntry], focused: 'select' });
      },
      { wrapper: actionsWrapper },
    );
    const messages = warn.mock.calls.map((args) => String(args[0]));
    const conflict = messages.find((m) => m.includes('route conflict'));
    warn.mockRestore();
    expect(conflict).toBeDefined();
    expect(conflict).toContain('ambient-entry');
    expect(conflict).toContain('colliding.action');
  });
});

describe('route-conflict reporting sees binding overrides', () => {
  const keyed = (id: string, key: string): Contribution => ({
    id, eligibility: { always: true }, bindings: [{ spec: { kind: 'key', key }, actionId: `${id}.run` }],
  });

  it('checks again when an override moves a binding onto a taken key', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(
      () => {
        useContributions({ entries: [keyed('a', 'L'), keyed('b', 'M')], focused: null });
        return useActionsRegistry()!;
      },
      { wrapper: ({ children }) => <ActionsProvider><ActiveToolContextProvider>{children}</ActiveToolContextProvider></ActionsProvider> },
    );
    const conflicts = () => warn.mock.calls.map((args) => String(args[0])).filter((m) => m.includes('route conflict'));
    expect(conflicts()).toEqual([]);
    await act(async () => { result.current.overrideBindings({ 'b#0': { kind: 'key', key: 'L' } }); });
    const said = conflicts();
    warn.mockRestore();
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('a, b');
  });
});

describe('route-conflict reporting checks again when what it compares changes', () => {
  const keyed = (id: string, key: string): Contribution => ({
    id, eligibility: { always: true }, bindings: [{ spec: { kind: 'key', key }, actionId: `${id}.run` }],
  });
  const conflicts = (warn: { mock: { calls: unknown[][] } }) =>
    warn.mock.calls.map((args) => String(args[0])).filter((m) => m.includes('route conflict'));
  const providers = ({ children }: { children: ReactNode }) => (
    <ActionsProvider><ActiveToolContextProvider>{children}</ActiveToolContextProvider></ActionsProvider>
  );

  it('reports an entry whose bindings move onto a taken key under the same id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = renderHook(
      ({ key }: { key: string }) => useContributions({ entries: [keyed('a', 'L'), keyed('b', key)], focused: null }),
      { wrapper: providers, initialProps: { key: 'M' } },
    );
    expect(conflicts(warn)).toEqual([]);
    rerender({ key: 'L' });
    const said = conflicts(warn);
    warn.mockRestore();
    expect(said).toHaveLength(1);
  });

  it('reports a binding that comes to share another binding\'s predicate target', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const p1 = hitPredicate(() => true);
    const p2 = hitPredicate(() => true);
    const aimed = (id: string, kindOf: typeof p1): Contribution => ({
      id, eligibility: { always: true }, bindings: [{ spec: { kind: 'drag', target: { kindOf } }, actionId: `${id}.drag` }],
    });
    const { rerender } = renderHook(
      ({ second }: { second: typeof p1 }) => useContributions({ entries: [aimed('a', p1), aimed('b', second)], focused: null }),
      { wrapper: providers, initialProps: { second: p2 } },
    );
    expect(conflicts(warn)).toEqual([]);
    rerender({ second: p1 });
    const said = conflicts(warn);
    warn.mockRestore();
    expect(said).toHaveLength(1);
  });

  it('checks a binding whose params hold a cyclic object or a bigint without throwing', () => {
    const model: { self?: unknown } = {};
    model.self = model;
    const entry: Contribution = {
      id: 'p', eligibility: { always: true },
      bindings: [{ spec: { kind: 'key', key: 'L' }, actionId: dynamicActionId('p.run'), opts: { params: { model, big: 1n } } }],
    };
    expect(() => renderHook(() => useContributions({ entries: [entry], focused: null }), { wrapper: providers }))
      .not.toThrow();
  });

  it('reports an action registered after the first check whose binding collides', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const late = { id: 'late.action', kind: 'immediate', deps: [], defaultBinding: { kind: 'key', key: 'L' }, run: () => {} } as unknown as Action;
    function Late(): null { useAction(late); return null; }
    function Host({ mounted }: { mounted: boolean }): ReactNode {
      useContributions({ entries: [keyed('a', 'L')], focused: null });
      return mounted ? <Late /> : null;
    }
    const { rerender } = render(providers({ children: <Host mounted={false} /> }));
    expect(conflicts(warn)).toEqual([]);
    rerender(providers({ children: <Host mounted /> }));
    const said = conflicts(warn);
    warn.mockRestore();
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('late.action');
  });

  it('does not report a conflict again when the registry changes in nothing the check reads', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const clash = { id: 'clash.action', kind: 'immediate', deps: [], defaultBinding: { kind: 'key', key: 'L' }, run: () => {} } as unknown as Action;
    const { result } = renderHook(
      () => {
        useAction(clash);
        useContributions({ entries: [keyed('a', 'L')], focused: null });
        return useActionsRegistry()!;
      },
      { wrapper: providers },
    );
    expect(conflicts(warn)).toHaveLength(1);
    // A params tuning changes the registry, and every action object it lists, but no binding.
    for (let i = 0; i < 3; i++) await act(async () => { result.current.tune('clash.action', { params: { step: i } }); });
    const said = conflicts(warn);
    warn.mockRestore();
    expect(said).toHaveLength(1);
  });

  it('checks a burst of registry changes once, when it is over', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(
      () => {
        useContributions({ entries: [keyed('a', 'L')], focused: null });
        return useActionsRegistry()!;
      },
      { wrapper: providers },
    );
    const clash = (i: number) => ({ id: `clash.${i}`, kind: 'immediate', deps: [], defaultBinding: { kind: 'key', key: 'L' }, run: () => {} }) as unknown as Action;
    // Each registration alone changes what collides with 'a', as a remount's do; the check sees only where they end.
    await act(async () => { for (let i = 0; i < 3; i++) result.current.register(clash(i)); });
    const said = conflicts(warn);
    warn.mockRestore();
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('clash.0');
    expect(said[0]).toContain('clash.2');
  });
});

// Every tool `defineTool` builds declares `focus: true`, and `useTools`'
// `declareSlot(tool, 'always')` adds `always: true` on top of it. Bucketing on
// "not focus-eligible" therefore put every ambient tool in the registry
// bucket, which `findScopedConflicts` never compares against itself — so the
// whole ambient-vs-ambient collision class was reported by nothing.
describe('conflict buckets follow declared eligibility', () => {
  const drag = (id: string) => ({
    id,
    eligibility: { focus: true, always: true },
    bindings: [{ spec: { kind: 'drag' }, actionId: `${id}.drag` }],
  } as Contribution);

  it('reports two always-on entries that also declare focus', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(
      () => useContributions({ entries: [drag('rotate'), drag('mySnap')], focused: 'rotate' }),
      { wrapper },
    );
    const said = warn.mock.calls.flat().join('\n');
    warn.mockRestore();
    expect(said).toContain('rotate');
    expect(said).toContain('mySnap');
  });
});

describe('conflict buckets reach every entry routing can make live', () => {
  const said = (entries: Contribution[]): string => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(() => useContributions({ entries, focused: null }), { wrapper });
    const out = warn.mock.calls.flat().join('\n');
    warn.mockRestore();
    return out;
  };

  it('reports a keymap binding the same key twice', () => {
    const loupe: Contribution = {
      id: 'loupe',
      eligibility: { keymap: true },
      bindings: [{ spec: { kind: 'key', key: '2' }, actionId: 'zoom' }, { spec: { kind: 'key', key: '2' }, actionId: 'pin' }],
    };
    expect(said([loupe])).toContain('loupe, loupe');
  });

  it('reports two entries held only on a key, which can stack', () => {
    const held = (id: string): Contribution => ({
      id, eligibility: { offhand: id === 'a' ? 'space' : 'z' }, bindings: [{ spec: { kind: 'drag' }, actionId: `${id}.drag` }],
    });
    expect(said([held('a'), held('b')])).toContain('a, b');
  });
});

describe('a declared offhand trigger engages its entry', () => {
  const hand: Contribution = {
    id: 'hand',
    eligibility: { focus: true, offhand: 'space' },
    bindings: [{ spec: { kind: 'drag' }, actionId: 'viewport.dragPan' }],
  };

  function OffhandHarness({ children }: { children: ReactNode }) {
    return (
      <DepRegistryProvider>
        <ActiveToolContextProvider>
          <ActionsProvider>{children}</ActionsProvider>
        </ActiveToolContextProvider>
      </DepRegistryProvider>
    );
  }

  function ActiveToolDepSource() {
    const ctx = useActiveToolContext();
    useDepSource('activeTool', () => ctx);
    return null;
  }

  function Mount({ onCtx }: { onCtx: (v: ActiveToolContextValue) => void }) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const registry = useActionsRegistry();
    onCtx(useActiveToolContext());
    useContributions({ entries: [hand], focused: 'select' });
    useGestureDispatcher({ canvasRef, actions: registry!, entriesById: new Map() });
    return <canvas ref={canvasRef} />;
  }

  it('holds the entry at hotkey scope while its trigger is down, with no host wiring', () => {
    // Nothing here calls buildToolOffhandBindings or registers tool.offhand.
    let ctx!: ActiveToolContextValue;
    render(
      <OffhandHarness>
        <ActiveToolDepSource />
        <Mount onCtx={(v) => { ctx = v; }} />
      </OffhandHarness>,
    );
    expect(ctx.hotkeyStack).toEqual([]);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); });
    expect(ctx.hotkeyStack).toEqual(['hand']);
    act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })); });
    expect(ctx.hotkeyStack).toEqual([]);
  });

  it('registers exactly one tool.offhand action', () => {
    // Two registrations of the same id is how space-for-hand engages twice.
    let registry: ReturnType<typeof useActionsRegistry> = null;
    function Capture() { registry = useActionsRegistry(); return null; }
    render(
      <OffhandHarness>
        <ActiveToolDepSource />
        <Mount onCtx={() => {}} />
        <Capture />
      </OffhandHarness>,
    );
    const offhands = (registry!.list()).filter((a) => a.id === 'tool.offhand');
    expect(offhands).toHaveLength(1);
    expect(offhands[0].defaultBinding).toEqual([
      {
        spec: { ...heldKeySpec(' '), phase: [{ channel: '*', phase: 'initial' }] },
        opts: { id: 'tool.offhand.hand', params: { toolId: 'hand' } },
      },
    ]);
  });
});

describe('useContributions: first-mount seeding', () => {
  it('lets the first of two callers mounting in one commit seed the shared tool', () => {
    let active: string | null = 'unread';
    function Caller({ focused }: { focused: string }): ReactNode {
      useContributions({ entries: [], focused });
      return null;
    }
    function Probe(): ReactNode {
      active = useActiveToolContext().active;
      return null;
    }
    render(
      <ActiveToolContextProvider>
        <Caller focused="first" />
        <Caller focused="second" />
        <Probe />
      </ActiveToolContextProvider>,
    );
    expect(active).toBe('first');
  });
});

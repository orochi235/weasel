import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { ActionsProvider, DepRegistryProvider, useActionsRegistry, useDepRegistry } from '@weasel-js/routing/react';
import type { Action, ActionsRegistry } from '@weasel-js/routing';
import { isPrefLeaf, type PrefGroup } from '@weasel-js/prefs';
import { DRAW_MENU_BAR } from '../menuBar';
import { EDITOR_CONTEXT_MENUS } from '@weasel-js/editor';
import { DRAW_MENUS } from '../menus';
import { RegistryProbe, snapshotEnabled, summarizeSurface, type RegistrySnapshot } from './registryProbe';
import { GESTURE_CATALOG_KEYS } from './registryEntries';

// jsdom doesn't implement getContext or pointer capture; stub minimally so
// SceneCanvas can mount and synthesize tools/actions. Done at module scope
// (not in beforeAll) so it's in place before render() during the first test.
{
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: vi.fn(() => ({
      canvas: { width: 0, height: 0 },
      clearRect: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn(),
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), setTransform: vi.fn(),
      scale: vi.fn(), setLineDash: vi.fn(), beginPath: vi.fn(), closePath: vi.fn(),
      moveTo: vi.fn(), lineTo: vi.fn(), arc: vi.fn(), stroke: vi.fn(), fill: vi.fn(),
      fillText: vi.fn(), measureText: vi.fn(() => ({ width: 10 })),
      font: '', textBaseline: '', globalAlpha: 1,
      fillStyle: '', strokeStyle: '', lineWidth: 1,
    })),
  });
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
}

describe('RegistryProbe', () => {
  it('reports tool and action entries after mount', async () => {
    const snapshots: RegistrySnapshot[] = [];
    const onSnapshot = (s: RegistrySnapshot) => {
      snapshots.push(s);
    };
    render(
      <ActionsProvider>
        <RegistryProbe onSnapshot={onSnapshot} />
      </ActionsProvider>,
    );
    await waitFor(() => {
      const last = snapshots[snapshots.length - 1];
      expect(last).toBeTruthy();
      expect(last!.tools.length).toBeGreaterThan(3);
      expect(last!.actions.length).toBeGreaterThan(3);
    });
    const last = snapshots[snapshots.length - 1]!;
    const toolIds = last.tools.map((t) => t.id);
    expect(toolIds).toContain('rect');
    // The presets' own entries too, which hold the selection's resize.
    expect(last.tools.filter((t) => t.slot === 'contribution').flatMap((t) => t.declaredRoutes.map((r) => r.actionId))).toContain('resize');
  });

  it("reports the property kinds its canvas merges, draw's presets' own included", async () => {
    let properties: readonly { name: string }[] = [];
    render(
      <ActionsProvider>
        <RegistryProbe onSnapshot={(snap) => { properties = snap.properties; }} />
      </ActionsProvider>,
    );
    await waitFor(() => expect(properties.length).toBeGreaterThan(0));
    expect(properties.map((p) => p.name)).toContain('text');
  });

  // Built-in tools route most gestures through `ToolDef.bindings` rather than
  // legacy phase-table channels. The probe must reflect both into
  // `ToolEntry.routes`, otherwise the inspector's per-tool route list shows
  // empty for tools like `rect` (whose drag flows through insertAction).
  it('reflects ToolDef.bindings into ToolEntry.routes', async () => {
    const snapshots: { tools: readonly { id: string; routes: readonly string[] }[] }[] = [];
    const onSnapshot = (s: {
      tools: readonly { id: string; routes: readonly string[] }[];
    }) => { snapshots.push(s); };
    render(
      <ActionsProvider>
        <RegistryProbe onSnapshot={onSnapshot} />
      </ActionsProvider>,
    );
    await waitFor(() => {
      const last = snapshots[snapshots.length - 1];
      expect(last).toBeTruthy();
      expect(last!.tools.length).toBeGreaterThan(3);
    });
    const last = snapshots[snapshots.length - 1]!;
    const rect = last.tools.find((t) => t.id === 'rect');
    expect(rect, 'rect tool should be probed').toBeTruthy();
    // rect's only routing path is `bindings: [{ spec: { kind: 'drag' }, ... }]`, which allows a draw
    // begun with Shift, Alt or Ctrl held; an allowed modifier formats as `?key`.
    expect(rect!.routes).toContain('[*:*] drag ?shift ?alt ?ctrl');
  });

  // `useSelectTool` attaches its bindings to the Tool it returns (it spreads
  // the `defineTool` result and appends `bindings`), not to the ToolDef. The
  // probe used to read `def.bindings` only, so select's eight drag/click
  // bindings — the bulk of what the tool does — were absent from the
  // inspector entirely. Reading them off the runtime Tool is what the
  // dispatcher does; the probe must match.
  it('reflects Tool-level bindings, not just ToolDef.bindings', async () => {
    const snapshots: {
      tools: readonly {
        id: string;
        declaredRoutes: readonly { route: string; actionId?: string }[];
      }[];
    }[] = [];
    render(
      <ActionsProvider>
        <RegistryProbe onSnapshot={(s) => { snapshots.push(s); }} />
      </ActionsProvider>,
    );
    await waitFor(() => {
      expect(snapshots[snapshots.length - 1]?.tools.length).toBeGreaterThan(3);
    });
    const select = snapshots[snapshots.length - 1]!.tools.find((t) => t.id === 'select');
    expect(select, 'select tool should be probed').toBeTruthy();
    const actionIds = select!.declaredRoutes.map((d) => d.actionId).filter(Boolean);
    expect(actionIds).toEqual(
      expect.arrayContaining(['select.pick', 'select.collapseDeferred', 'areaSelect', 'clearSelection']),
    );
    // Moving and transforming the selection are ambient bindings of the
    // `move` / `transform` presets, not the select tool's.
    expect(actionIds).not.toContain('move');
    const predicateDrags = select!.declaredRoutes.filter((d) => d.route === '[*:*] drag => predicate ?shift');
    expect(predicateDrags.map((d) => d.actionId)).toEqual(['areaSelect']);
  });

  // Parity: every built-in tool surfaced by the probe must carry the kit
  // barrel's hook name on its def (e.g. id 'rect' → hookName 'useRectTool').
  // Drift here means a hook was renamed without updating the def — surfaces
  // before it can land in the inspector's Hook column.
  it('every probed builtin tool carries its kit barrel hookName on the def', async () => {
    const snapshots: { tools: readonly { id: string; hookName?: string }[] }[] = [];
    const onSnapshot = (s: { tools: readonly { id: string; hookName?: string }[] }) => {
      snapshots.push(s);
    };
    render(
      <ActionsProvider>
        <RegistryProbe onSnapshot={onSnapshot} />
      </ActionsProvider>,
    );
    const expectedByToolId: Readonly<Record<string, string>> = {
      select: 'useSelectTool',
      hand: 'useHandTool',
      rect: 'useRectTool',
      ellipse: 'useEllipseTool',
      line: 'useLineTool',
      polygon: 'usePolygonTool',
      star: 'useStarTool',
      pen: 'usePenTool',
      pencil: 'usePencilTool',
      lasso: 'useLassoTool',
      text: 'useTextTool',
      eyedropper: 'useEyedropperTool',
    };
    await waitFor(() => {
      const last = snapshots[snapshots.length - 1];
      expect(last).toBeTruthy();
      expect(last!.tools.length).toBeGreaterThan(3);
    });
    const last = snapshots[snapshots.length - 1]!;
    for (const t of last.tools) {
      const expected = expectedByToolId[t.id];
      if (!expected) continue; // consumer-authored / unknown tools tolerated
      expect(t.hookName, `tool id '${t.id}' missing hookName on its def`).toBe(expected);
    }
  });

  // The asset editor previews the app's menus against what the probe registers, so a row the app
  // shows and the probe lacks previews as missing.
  it('registers every action the app\'s menus name', async () => {
    const snapshots: { actions: readonly { id: string }[] }[] = [];
    render(
      <ActionsProvider>
        <RegistryProbe onSnapshot={(s) => { snapshots.push(s); }} />
      </ActionsProvider>,
    );
    const named: string[] = [];
    const walk = (g: PrefGroup) => {
      for (const child of Object.values(g.children)) {
        if (!isPrefLeaf(child)) walk(child);
        else if (child.kind === 'action' && 'action' in child && child.action) named.push(child.action.split(':')[0]!);
      }
    };
    walk(DRAW_MENU_BAR);
    for (const m of [...DRAW_MENUS, ...EDITOR_CONTEXT_MENUS]) walk(m.menu);
    await waitFor(() => {
      const registered = new Set(snapshots.at(-1)?.actions.map((a) => a.id));
      expect(named.filter((id) => !registered.has(id))).toEqual([]);
    });
  });

  it('reports an action registered, and one redefined under its id, after the tools settle', async () => {
    const snapshots: RegistrySnapshot[] = [];
    let registry: ActionsRegistry | null = null;
    const Grab = () => { registry = useActionsRegistry(); return null; };
    render(
      <ActionsProvider>
        <Grab />
        <RegistryProbe onSnapshot={(s) => { snapshots.push(s); }} />
      </ActionsProvider>,
    );
    await waitFor(() => expect(snapshots.at(-1)?.tools.length).toBeGreaterThan(3));
    const settled = snapshots.length;
    await new Promise((r) => setTimeout(r, 50));
    expect(snapshots.length).toBe(settled);
    const late = (label: string): Action => ({ id: 'probe.late', label, invoker: { timing: 'immediate', run: () => {} } }) as unknown as Action;
    act(() => { registry!.register(late('First')); });
    await waitFor(() => expect(snapshots.at(-1)?.actions.find((a) => a.id === 'probe.late')?.label).toBe('First'));
    act(() => { registry!.register(late('Second')); });
    await waitFor(() => expect(snapshots.at(-1)?.actions.find((a) => a.id === 'probe.late')?.label).toBe('Second'));
  });

  it("reports an action's enabled answer with the deps it requires", async () => {
    const snapshots: RegistrySnapshot[] = [];
    let registry: ActionsRegistry | null = null;
    const Grab = () => {
      registry = useActionsRegistry();
      const deps = useDepRegistry();
      useEffect(() => deps.register('probeDep' as never, (() => 1) as never), [deps]);
      return null;
    };
    render(
      <DepRegistryProvider>
        <ActionsProvider>
          <Grab />
          <RegistryProbe onSnapshot={(s) => { snapshots.push(s); }} />
        </ActionsProvider>
      </DepRegistryProvider>,
    );
    await waitFor(() => expect(snapshots.at(-1)?.tools.length).toBeGreaterThan(3));
    act(() => {
      registry!.register({
        id: 'probe.needsDep', requires: ['probeDep'],
        enabled: (deps?: Record<string, unknown>) => (deps?.probeDep === 1 ? true : 'dep-missing'),
        invoker: { timing: 'immediate', run: () => {} },
      } as unknown as Action);
    });
    await waitFor(() => expect(snapshots.at(-1)?.actions.find((a) => a.id === 'probe.needsDep')?.enabled).toEqual({ enabled: true }));
  });

  it('snapshots an action its eligibility rule rules out as not enabled', () => {
    const gated = { id: 'probe.gated', eligible: { when: () => false }, invoker: { timing: 'immediate', run: () => {} } } as unknown as Action;
    const depReg = { get: (key: string) => (key === 'ruleCtx' ? () => ({}) : undefined) } as unknown as Parameters<typeof snapshotEnabled>[1];
    expect(snapshotEnabled(gated, depReg)).toEqual({ enabled: false, reason: 'ineligible' });
    expect(snapshotEnabled(gated, null)).toBeUndefined();
  });
});

describe('summarizeSurface', () => {
  it('flags every catalogued gesture kind a tool binds, longPress and pinch included', () => {
    const surface = summarizeSurface({ bindings: [{ spec: { kind: 'longPress' } }, { spec: { kind: 'pinch' } }] });
    expect(Object.keys(surface.gestures).sort()).toEqual([...GESTURE_CATALOG_KEYS].sort());
    expect(surface.gestures.longPress).toBe(true);
    expect(surface.gestures.pinch).toBe(true);
    expect(surface.gestures.drag).toBe(false);
  });
});

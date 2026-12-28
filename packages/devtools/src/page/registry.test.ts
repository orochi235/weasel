import { describe, it, expect } from 'vitest';
import {
  buildToolOffhandBindings, createDepRegistry, createToolOffhandAction, resolveBindingOverrides, TOOL_OFFHAND_ID,
  type Action, type BindingOverrides, type Contribution, type DepName, type DepRegistry,
} from '@weasel-js/routing';
import { formatShortcut, held, unbound } from '@weasel-js/gestures';
import { describeRegistry } from './registry';

const rect = {
  id: 'rect',
  eligibility: { focus: true },
  presentation: { label: 'Rectangle', icon: 'editing:rect', group: 'shapes' },
  bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { shape: 'rect' } } }],
  cursor: 'crosshair',
} as unknown as Contribution<unknown>;

const wheel = {
  id: 'wheel-zoom',
  eligibility: { always: true },
  bindings: [{ spec: { kind: 'wheel' }, actionId: 'viewport.zoom' }],
  actions: [{ id: 'viewport.zoom', label: 'Zoom' }],
  deps: { zoom: () => 1 },
  overlay: {},
} as unknown as Contribution<unknown>;

const preset = { id: 'snap', eligibility: { always: true }, presentation: { hide: true } } as unknown as Contribution<unknown>;

const actions: Action[] = [
  {
    id: 'flip', label: 'Flip', icon: 'core:flip' as never, group: 'arrange', tags: ['mirror'], shortcut: '⇧H',
    requires: ['selection' as DepName],
    invoker: { timing: 'immediate', run: () => {} } as never,
    variants: [{ key: 'h', label: 'Horizontal', params: { axis: 'x' } }],
    defaultBinding: [{ spec: { kind: 'key', key: 'h', mods: { shift: true } } as never, opts: { params: { axis: 'x' } } }],
    enabled: (deps) => ((deps as { selection?: unknown[] } | undefined)?.selection?.length ? true : 'selection-required'),
    active: () => false,
  },
  { id: 'undo', label: 'Undo', scope: 'hotkey', preview: () => {}, eligible: { capability: 'edits' } as never },
];

function setup() {
  const deps = createDepRegistry();
  deps.register('selection' as DepName, (() => []) as never);
  return describeRegistry({
    tools: { registry: { rect }, ambient: [wheel], shortcuts: { rect: [{ key: 'R', mod: false, alt: false, shift: false }] } },
    contributions: [preset],
    actions: { list: () => actions },
    deps,
    routingKinds: ['rect', 'container'],
  });
}

describe('describeRegistry', () => {
  it('lists tools, always-on entries and preset contributions with their bindings', () => {
    const { tools } = setup();
    expect(tools.map((t) => [t.id, t.slot])).toEqual([['rect', 'tool'], ['wheel-zoom', 'ambient'], ['snap', 'contribution']]);
    expect(tools[0]).toEqual({
      id: 'rect', slot: 'tool', label: 'Rectangle', icon: 'editing:rect', group: 'shapes', shortcut: 'R', hotkey: null,
      hidden: false, cursor: 'crosshair', eligibility: { focus: true },
      bindings: [{ actionId: 'insert', spec: { kind: 'drag' }, routes: expect.any(Array), opts: { params: { shape: 'rect' } } }],
      actions: [], deps: [], hasOverlay: false,
    });
    expect(tools[0]!.bindings[0]!.routes.length).toBeGreaterThan(0);
    expect(tools[1]).toMatchObject({ label: 'wheel-zoom', actions: ['viewport.zoom'], deps: ['zoom'], hasOverlay: true });
    expect(tools[2]).toMatchObject({ hidden: true });
  });

  it('describes each action, asking enabled and active with the deps it requires', () => {
    const { actions: out } = setup();
    expect(out[0]).toEqual({
      id: 'flip', label: 'Flip', icon: 'core:flip', group: 'arrange', tags: ['mirror'], shortcut: '⇧H',
      scope: 'ambient', invoker: 'immediate', requires: ['selection'],
      variants: [{ key: 'h', label: 'Horizontal', icon: null, params: { axis: 'x' }, enabled: 'selection-required', active: false }],
      enabled: 'selection-required', active: false, hasPreview: false, eligible: null,
      bindings: [{ actionId: 'flip', spec: { kind: 'key', key: 'h', mods: { shift: true } }, routes: expect.any(Array), opts: { params: { axis: 'x' } } }],
    });
    expect(out[1]).toMatchObject({
      id: 'undo', scope: 'hotkey', invoker: null, enabled: true, active: null, hasPreview: true,
      eligible: { capability: 'edits' }, bindings: [],
    });
  });

  it('asks each variant’s own state with its params, reading the action’s deps once', () => {
    let reads = 0;
    const deps = createDepRegistry();
    deps.register('selection' as DepName, (() => { reads++; return ['in']; }) as never);
    const zoom: Action = {
      id: 'zoom', label: 'Zoom', requires: ['selection' as DepName],
      variants: [{ key: 'in', label: 'In', params: { dir: 'in' } }, { key: 'out', label: 'Out', params: { dir: 'out' } }],
      enabled: (_deps, _at, _carried, params) => (params?.dir === 'in' ? 'at-limit' as never : true),
      active: (bag, params) => (bag as unknown as { selection: string[] }).selection.includes(params?.dir as string),
    };
    const [out] = describeRegistry({
      tools: { registry: {}, ambient: [], shortcuts: {} }, contributions: [], actions: { list: () => [zoom] }, deps, routingKinds: [],
    }).actions;
    expect(out).toMatchObject({ enabled: true, active: false });
    expect(out!.variants.map(({ key, enabled, active }) => [key, enabled, active])).toEqual([['in', 'at-limit', true], ['out', true, false]]);
    expect(reads).toBe(1);
  });

  it('asks whether a variant is enabled at the point and in the view its params name', () => {
    const go: Action = {
      id: 'go', label: 'Go',
      variants: [
        { key: 'detail', label: 'Detail', params: { viewId: 'detail' } },
        { key: 'right', label: 'Right', params: { world: { x: 5, y: 0 } } },
        { key: 'left', label: 'Left', params: { world: { x: -5, y: 0 } } },
      ],
      enabled: (_deps, at, _carried, _params, viewId) => (viewId === 'detail' || (at?.x ?? 0) > 0 ? true : 'elsewhere' as never),
    };
    const [out] = describeRegistry({
      tools: { registry: {}, ambient: [], shortcuts: {} }, contributions: [], actions: { list: () => [go] }, deps: null, routingKinds: [],
    }).actions;
    expect(out!.enabled).toBe('elsewhere');
    expect(out!.variants.map((v) => [v.key, v.enabled])).toEqual([['detail', true], ['right', true], ['left', 'elsewhere']]);
  });

  it('reads an action’s shortcut from its key bindings when it names none', () => {
    const dup: Action = { id: 'duplicate', label: 'Duplicate', defaultBinding: [{ spec: { kind: 'key', key: 'd', mods: { mod: true } } as never }] };
    const out = describeRegistry({
      tools: { registry: {}, ambient: [], shortcuts: {} }, contributions: [], actions: { list: () => [dup] }, deps: null, routingKinds: [],
    });
    expect(out.actions[0]!.shortcut).toBe(formatShortcut({ key: 'd', mod: true, alt: false, shift: false }));
  });

  it('describes an action whose deps throw when read, and the rest of the registry', () => {
    const broken: Action = { id: 'broken', label: 'Broken', requires: ['selection' as DepName], enabled: () => true };
    const deps = { get: () => { throw new Error('dep not ready'); }, list: () => [] } as unknown as DepRegistry;
    const out = describeRegistry({
      tools: { registry: { rect }, ambient: [], shortcuts: {} }, contributions: [], actions: { list: () => [broken, actions[1]!] },
      deps, routingKinds: [],
    });
    expect(out.actions[0]).toMatchObject({ id: 'broken', enabled: 'threw: Error: dep not ready', active: null });
    expect(out.actions[1]).toMatchObject({ id: 'undo' });
    expect(out.tools).toHaveLength(1);
  });

  it('describes the entry an id routes to when several slots share it, and its slot', () => {
    const drag = (label: string, actionId: string, eligibility: object) => ({
      id: 'shared', eligibility, presentation: { label }, bindings: [{ spec: { kind: 'drag' }, actionId }],
    }) as unknown as Contribution<unknown>;
    const tool = drag('Tool', 'a', { focus: true });
    const ambient = drag('Ambient', 'b', { always: true });
    const contribution = drag('Preset', 'c', { claimed: true });
    const sharedOf = (registry: Record<string, Contribution<unknown>>, always: Contribution<unknown>[], presets: Contribution<unknown>[]) => {
      const { tools } = describeRegistry({
        tools: { registry: { ...registry, rect }, ambient: always, shortcuts: {} }, contributions: presets, actions: null, deps: null, routingKinds: [],
      });
      expect(tools).toHaveLength(2);
      const { slot, label, eligibility, bindings } = tools.find((t) => t.id === 'shared')!;
      return { slot, label, eligibility, actionIds: bindings.map((b) => b.actionId) };
    };
    const asAmbient = { slot: 'ambient', label: 'Ambient', eligibility: { always: true }, actionIds: ['b'] };
    expect(sharedOf({ shared: tool }, [ambient], [])).toEqual({ ...asAmbient, eligibility: { always: true, focus: true } });
    expect(sharedOf({}, [ambient], [contribution])).toEqual(asAmbient);
    expect(sharedOf({ shared: tool }, [], [contribution]))
      .toEqual({ slot: 'contribution', label: 'Preset', eligibility: { claimed: true }, actionIds: ['c'] });
  });

  it('lists tool bindings under their overrides', () => {
    const { tools } = describeRegistry({
      tools: { registry: { rect }, ambient: [wheel], shortcuts: { rect: [{ key: 'R', mod: false, alt: false, shift: false }] } },
      contributions: [],
      actions: null,
      overrides: new Map([['rect#0', { kind: 'click' }], ['wheel-zoom#0', null]]),
      deps: null,
      routingKinds: [],
    });
    expect(tools[0]!.bindings.map((b) => b.spec)).toEqual([{ kind: 'click' }]);
    expect(tools[1]!.bindings).toEqual([]);
  });

  describe('the keys that hold a tool', () => {
    const offhand = createToolOffhandAction(buildToolOffhandBindings([{ toolId: 'rect', key: ' ' }]));
    const holding = (bindings: object[], id = 'pen') => ({ id, eligibility: { focus: true }, bindings }) as unknown as Contribution<unknown>;
    const holds = (key: string, opts: object) => ({ spec: held(key), actionId: TOOL_OFFHAND_ID, opts });
    const hotkeys = (pen: Contribution<unknown>, action = offhand, overrides: BindingOverrides = {}) => {
      const { tools } = describeRegistry({
        tools: { registry: { rect, pen }, ambient: [wheel], shortcuts: {} }, contributions: [], actions: { list: () => [action] },
        overrides: resolveBindingOverrides([overrides]), deps: null, routingKinds: [],
      });
      return Object.fromEntries(tools.map((t) => [t.id, t.hotkey]));
    };

    it('lists every key bound to it by the params a binding passes, whatever its id and whoever declares it', () => {
      expect(hotkeys(holding([]))).toEqual({ rect: 'Space', pen: null, 'wheel-zoom': null });
      const pen = holding([
        holds('X', { params: { toolId: 'rect' } }),
        holds('Y', { id: `${TOOL_OFFHAND_ID}.rect`, params: () => ({ toolId: 'wheel-zoom' }) }),
        holds('Q', { id: 'mine', params: { toolId: 'pen' } }),
        holds('Q', { params: { toolId: 'pen' } }),
        { spec: { kind: 'keyHeld', key: 'j', mods: { ctrl: true } }, actionId: TOOL_OFFHAND_ID, opts: { params: { toolId: 'pen' } } },
      ]);
      expect(hotkeys(pen)).toEqual({ rect: 'Space / X', pen: 'Q / J', 'wheel-zoom': 'Y' });
    });

    it('lists the keycaps a binding holds by physical code, each once', () => {
      const pen = holding([
        { spec: { kind: 'keyHeld', key: 'F13', code: 'ShiftLeft' }, actionId: TOOL_OFFHAND_ID, opts: { params: { toolId: 'pen' } } },
        { spec: { kind: 'keyHeld', key: ']', code: 'BracketRight' }, actionId: TOOL_OFFHAND_ID, opts: { params: { toolId: 'rect' } } },
      ]);
      expect(hotkeys(pen)).toMatchObject({ pen: 'F13 / Shift', rect: 'Space / ]' });
    });

    it('lists a key as rebound, and none for one unbound', () => {
      const pen = holding([holds('X', { params: { toolId: 'rect' } }), holds('Q', { id: 'mine', params: { toolId: 'pen' } })]);
      expect(hotkeys(pen, offhand, { 'pen#0': held('Z'), mine: unbound() })).toMatchObject({ rect: 'Space / Z', pen: null });
    });
  });

  it('lists the deps the registry answers, and the routing kinds', () => {
    const r = setup();
    expect(r.deps).toEqual([{ name: 'selection', depth: 0, stacked: 1 }]);
    expect(r.routingKinds).toEqual(['rect', 'container']);
  });
});

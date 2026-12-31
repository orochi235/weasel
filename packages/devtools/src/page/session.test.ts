import { afterAll, beforeEach, describe, it, expect, vi } from 'vitest';
import { createDispatchTrace, createTraceRing, type NodeId } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core';
import type { CoordTraceEntry } from '@weasel-js/core';
import { createDevtoolsHook } from './hook';
import { DEVTOOLS_PROTOCOL, type PageMessage, type PanelMessage } from './protocol';
import { createDevtoolsRoot, type DevtoolsRootSource } from './root';
import { createInPageTransports } from './transport';
import { recordHistory } from './history';
import type { DevtoolsHistoryRecord, DevtoolsRegistry } from './protocol';

const P = DEVTOOLS_PROTOCOL;

function setup() {
  const scene = createScene<{ label: string; draw?: () => void }, string>({ systemLayers: [{ id: 'main' }] });
  const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { label: 'g' } });
  const leaf = scene.add({
    kind: 'mark', layer: 'main', parent: group, locked: true,
    pose: { x: 1, y: 2, width: 3, height: 4 }, data: { label: 'leaf', draw() {} },
  });
  let selection: readonly string[] = [];
  let tool: string | null = 'select';
  const setOverride = vi.fn();
  const trace = createDispatchTrace(10, false);
  const coords = createTraceRing<CoordTraceEntry>(10, false);
  const history = createTraceRing<DevtoolsHistoryRecord>(200, false);
  recordHistory(scene.history, history);
  const probes = new Map<string, () => unknown>();
  const registryListeners = new Set<(area: 'registry') => void>();
  const registry: DevtoolsRegistry = { tools: [], actions: [], deps: [{ name: 'selection', depth: 0, stacked: 1 }], routingKinds: ['rect'] };
  const source: DevtoolsRootSource = {
    label: () => 'main canvas',
    dimension: '2d',
    scene: () => scene as never,
    selection: () => selection,
    select: (ids) => { selection = ids; },
    view: () => ({ x: 0, y: 0, scale: { x: 2, y: 2 } }),
    activeTool: () => tool,
    tools: () => ['select', 'rect'],
    setTool: (id) => { tool = id; },
    trace,
    coords,
    frame: () => ({ drawCalls: 3 }),
    overlays: () => ({ bounds: true, theme: { bounds: 'red' } }),
    setOverride,
    registry: () => registry,
    subscribe: (l) => { registryListeners.add(l); return () => { registryListeners.delete(l); }; },
    history,
    probes,
  };
  const root = createDevtoolsRoot(source);
  let flush: (() => void) | null = null;
  const hook = createDevtoolsHook({ schedule: (f) => { flush = f; } });
  const unregister = hook.register(root);
  const { page, panel } = createInPageTransports();
  const close = hook.connect(page);
  const heard: PageMessage[] = [];
  panel.onMessage((m) => heard.push(m));
  let nextId = 1;
  const ask = (body: Record<string, unknown>) => {
    const requestId = nextId++;
    panel.send({ protocol: P, requestId, rootId: root.id, ...body } as PanelMessage);
    return heard.find((m) => (m.type === 'result' || m.type === 'error') && m.requestId === requestId);
  };
  const result = (body: Record<string, unknown>) => {
    const reply = ask(body);
    if (reply?.type !== 'result') throw new Error(`expected a result, got ${JSON.stringify(reply)}`);
    return reply.result;
  };
  return {
    scene, group, leaf, root, hook, probes, panel, heard, ask, result, close, unregister, trace, coords, setOverride,
    registryChanged: () => { for (const l of registryListeners) l('registry'); },
    flush: () => { const f = flush; flush = null; f?.(); },
    get selection() { return selection; },
    get tool() { return tool; },
  };
}

describe('devtools session', () => {
  it('answers yo with sup naming the roots', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.heard[0]).toMatchObject({
      type: 'sup', protocol: P, roots: [{ id: t.root.id, label: 'main canvas', dimension: '2d' }],
    });
  });

  it('refuses requests before yo, and any message in another protocol', () => {
    const t = setup();
    expect(t.ask({ type: 'get-state' })).toMatchObject({ type: 'error', message: /yo/ });
    t.panel.send({ type: 'yo', protocol: P + 1 });
    expect(t.heard.at(-1)).toMatchObject({ type: 'error', requestId: null, message: /protocol mismatch/ });
    expect(t.heard.some((m) => m.type === 'sup')).toBe(false);
  });

  it('walks the scene tree a level at a time and serializes a node', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.result({ type: 'get-children' })).toEqual([
      { id: t.group, kind: 'group', layer: 'main', childCount: 1, hidden: false, locked: false, pickable: true },
    ]);
    expect(t.result({ type: 'get-children', nodeId: t.group })).toMatchObject([{ id: t.leaf, locked: true }]);
    expect(t.result({ type: 'get-node', nodeId: t.leaf })).toMatchObject({
      parent: t.group, pose: { x: 1, y: 2, width: 3, height: 4 }, data: { label: 'leaf', draw: { $type: 'function', name: 'draw' } },
    });
    expect(t.ask({ type: 'get-node', nodeId: 'nope' })).toMatchObject({ type: 'error', message: 'no node "nope"' });
    expect(t.ask({ type: 'get-state', rootId: 'root-x' })).toMatchObject({ type: 'error', message: 'no root "root-x"' });
  });

  it('answers a handler that throws a non-error, or a probe that does, with what it threw', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.root.source.select = () => { throw 'not ready'; };
    expect(t.ask({ type: 'select', ids: [] })).toMatchObject({ type: 'error', message: 'not ready' });
    t.root.source.select = () => { throw null; };
    expect(t.ask({ type: 'select', ids: [] })).toMatchObject({ type: 'error', message: 'null' });
    t.probes.set('late', () => { throw 'not ready'; });
    expect(t.result({ type: 'get-state' })).toMatchObject({ probes: { late: '[threw: not ready]' } });
  });

  it('reports state, frame stats and probes', () => {
    const t = setup();
    t.probes.set('answer', () => 42);
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.result({ type: 'get-state' })).toEqual({
      selection: [], view: { x: 0, y: 0, scale: { x: 2, y: 2 } }, activeTool: 'select',
      tools: ['select', 'rect'], overlays: { bounds: true }, probes: { answer: 42 },
    });
    expect(t.result({ type: 'get-frame' })).toEqual({ drawCalls: 3 });
  });

  it('turns tracing on while connected, and hands back what was traced since a cursor', () => {
    const t = setup();
    t.trace.recordModeSwitch('m', null, 'a');
    expect(t.trace.since(0).entries).toEqual([]);
    t.panel.send({ type: 'yo', protocol: P });
    t.trace.recordModeSwitch('m', 'a', 'b');
    t.coords.push({ ts: 1, clientX: 0, clientY: 0, rect: null, view: null, world: { x: 0, y: 0 }, fallback: true, via: 'fallback' });
    const first = t.result({ type: 'get-trace', cursor: 0, coordCursor: 0 }) as { cursor: number };
    expect(first).toMatchObject({ entries: [{ kind: 'mode', to: 'b' }], cursor: 1, live: null, coords: { cursor: 1 } });
    expect(t.result({ type: 'get-trace', cursor: first.cursor })).toEqual({ entries: [], cursor: 1, live: null });
    t.panel.send({ type: 'bye', protocol: P });
    t.trace.recordModeSwitch('m', 'b', 'c');
    expect(t.trace.since(1).entries).toEqual([]);
  });

  it('coalesces change notices into one per root per frame, with versions', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.root.notify('selection');
    t.root.notify('selection');
    t.scene.setPose(t.group as NodeId, { x: 9, y: 9, width: 10, height: 10 });
    expect(t.heard.filter((m) => m.type === 'changed')).toEqual([]);
    t.flush();
    expect(t.heard.filter((m) => m.type === 'changed')).toEqual([
      { type: 'changed', protocol: P, rootId: t.root.id, areas: { selection: 2, scene: expect.any(Number), history: 1 } },
    ]);
  });

  it('steers selection and tool, and refuses a tool that is not registered', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.result({ type: 'select', ids: [t.leaf] })).toBeNull();
    expect(t.selection).toEqual([t.leaf]);
    t.result({ type: 'set-tool', toolId: 'rect' });
    expect(t.tool).toBe('rect');
    expect(t.ask({ type: 'set-tool', toolId: 'lasso' })).toMatchObject({ type: 'error', message: 'no tool "lasso"' });
  });

  it('lays overlays and highlight over the canvas, and drops them when the panel leaves', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.result({ type: 'set-overlays', overlays: { hitboxes: true } });
    t.result({ type: 'highlight', ids: [t.leaf] });
    t.result({ type: 'set-overlays', overlays: { fps: true } });
    expect(t.setOverride).toHaveBeenLastCalledWith({ overlays: { hitboxes: true, fps: true }, highlight: [t.leaf] });
    t.close();
    expect(t.setOverride).toHaveBeenLastCalledWith(null);
  });

  it('takes an undefined overlay flag as leaving that flag as it was', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.result({ type: 'set-overlays', overlays: { bounds: undefined } });
    expect(t.setOverride).not.toHaveBeenCalled();
    t.result({ type: 'set-overlays', overlays: { hitboxes: true } });
    t.result({ type: 'set-overlays', overlays: { hitboxes: undefined, fps: true } });
    expect(t.setOverride).toHaveBeenLastCalledWith({ overlays: { hitboxes: true, fps: true }, highlight: [] });
  });

  it('merges the overrides two panels lay over one canvas, and one leaving takes only its own away', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    const second = createInPageTransports();
    const closeSecond = t.hook.connect(second.page);
    second.panel.send({ type: 'yo', protocol: P });
    let id = 100;
    const ask = (body: Record<string, unknown>) =>
      second.panel.send({ protocol: P, requestId: id++, rootId: t.root.id, ...body } as PanelMessage);
    t.result({ type: 'set-overlays', overlays: { hitboxes: true, fps: true } });
    ask({ type: 'highlight', ids: [t.leaf] });
    ask({ type: 'set-overlays', overlays: { fps: false } });
    expect(t.setOverride).toHaveBeenLastCalledWith({ overlays: { hitboxes: true, fps: false }, highlight: [t.leaf] });
    t.close();
    expect(t.setOverride).toHaveBeenLastCalledWith({ overlays: { fps: false }, highlight: [t.leaf] });
    closeSecond();
    expect(t.setOverride).toHaveBeenLastCalledWith(null);
  });

  it('refuses a trace or history cursor that is not a whole number at least 0', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    for (const cursor of [Number.NaN, Infinity, 1.5, -1]) {
      expect(t.ask({ type: 'get-trace', cursor })).toMatchObject({ type: 'error', message: /not a devtools request/ });
      expect(t.ask({ type: 'get-history', cursor })).toMatchObject({ type: 'error', message: /not a devtools request/ });
    }
    expect(t.ask({ type: 'get-trace', cursor: 0, coordCursor: Number.NaN })).toMatchObject({ type: 'error' });
    expect(t.ask({ type: 'get-trace', cursor: 0 })).toMatchObject({ type: 'result' });
  });

  it('drops the overrides of the panel instance before a second yo', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.result({ type: 'highlight', ids: [t.leaf] });
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.setOverride).toHaveBeenLastCalledWith(null);
    expect(t.heard.filter((m) => m.type === 'sup')).toHaveLength(2);
  });

  describe('answering a request that names a session', () => {
    const errorTo = (session: string, message: RegExp) => ({ type: 'error', requestId: 7, session, message });
    const getState = (t: ReturnType<typeof setup>, session: string, extra: object = {}) =>
      t.panel.send({ type: 'get-state', protocol: P, requestId: 7, rootId: t.root.id, session, ...extra } as PanelMessage);
    const greet = (t: ReturnType<typeof setup>, session: string) => t.panel.send({ type: 'yo', protocol: P, session });

    it('refuses it to that session before any yo, malformed or not', () => {
      const t = setup();
      getState(t, 'early');
      expect(t.heard.at(-1)).toMatchObject(errorTo('early', /yo/));
      getState(t, 'early', { rootId: 3 });
      expect(t.heard.at(-1)).toMatchObject(errorTo('early', /not a devtools request/));
    });

    it('ignores a malformed one meant for another session', () => {
      const t = setup();
      greet(t, 'a');
      getState(t, 'b', { rootId: 3 });
      expect(t.heard).toHaveLength(1);
      getState(t, 'a', { rootId: 3 });
      expect(t.heard.at(-1)).toMatchObject(errorTo('a', /not a devtools request/));
    });

    it('refuses one whose type has no text', () => {
      const t = setup();
      greet(t, 'a');
      getState(t, 'a', { type: { toString: null, valueOf: null } });
      expect(t.heard.at(-1)).toMatchObject(errorTo('a', /not a devtools request/));
    });

    it.each([['answers', () => 1], ['throws', () => { throw new Error('late'); }]])(
      'drops the reply when a new panel greets before the request %s', (_how, then) => {
        const t = setup();
        greet(t, 'a');
        t.root.source.view = () => { greet(t, 'b'); return then(); };
        getState(t, 'a');
        expect(t.heard.map((m) => [m.type, m.session])).toEqual([['sup', 'a'], ['sup', 'b']]);
      },
    );

    it('drops the reply when the session closes before the request answers', () => {
      const t = setup();
      greet(t, 'a');
      t.probes.set('closes', () => { t.close(); });
      getState(t, 'a');
      expect(t.heard).toHaveLength(1);
    });

    it('greets only the later panel when clearing the last one brings it', () => {
      const t = setup();
      greet(t, 'a');
      t.result({ type: 'highlight', ids: [t.leaf] });
      t.setOverride.mockImplementationOnce(() => greet(t, 'c'));
      greet(t, 'b');
      expect(t.heard.filter((m) => m.type === 'sup').map((m) => m.session)).toEqual(['a', 'c']);
    });
  });

  describe('with a root that throws while it lets go', () => {
    /** Two overridden roots, the first refusing to be reset. */
    function twoRoots() {
      const t = setup();
      const second = vi.fn();
      const other = createDevtoolsRoot({ ...t.root.source, probes: undefined, setOverride: second });
      t.hook.register(other);
      t.panel.send({ type: 'yo', protocol: P });
      t.result({ type: 'highlight', ids: [t.leaf] });
      t.result({ type: 'highlight', ids: [t.leaf], rootId: other.id });
      t.setOverride.mockImplementation(() => { throw new Error('disposed'); });
      return { ...t, second };
    }
    const reported = vi.spyOn(console, 'error');
    beforeEach(() => { reported.mockReset().mockImplementation(() => {}); });
    afterAll(() => { reported.mockRestore(); });

    it('still clears the other canvases when it closes', () => {
      const t = twoRoots();
      expect(() => t.close()).not.toThrow();
      expect(t.second).toHaveBeenLastCalledWith(null);
      expect(reported).toHaveBeenCalledTimes(1);
      expect(t.trace.recording()).toBe(false);
    });

    it('still greets a new panel, over canvases cleared of the last one', () => {
      const t = twoRoots();
      t.panel.send({ type: 'yo', protocol: P, session: 'next' });
      expect(t.second).toHaveBeenLastCalledWith(null);
      expect(t.heard.at(-1)).toMatchObject({ type: 'sup', session: 'next' });
    });

    it('still drops overrides and its other watches when one watch will not end', () => {
      const t = setup();
      const watch = t.trace.watch;
      t.trace.watch = () => { watch(); return () => { throw new Error('gone'); }; };
      t.panel.send({ type: 'yo', protocol: P });
      t.result({ type: 'highlight', ids: [t.leaf] });
      expect(t.coords.recording()).toBe(true);
      t.close();
      expect(t.coords.recording()).toBe(false);
      expect(t.setOverride).toHaveBeenLastCalledWith(null);
      expect(reported).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps the overrides of a panel whose own session says yo again', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P, session: 's' } as PanelMessage);
    t.panel.send({ type: 'highlight', protocol: P, session: 's', requestId: 1, rootId: t.root.id, ids: [t.leaf] } as PanelMessage);
    t.panel.send({ type: 'yo', protocol: P, session: 's' } as PanelMessage);
    expect(t.setOverride).not.toHaveBeenCalledWith(null);
    expect(t.heard.filter((m) => m.type === 'sup')).toHaveLength(2);
  });

  it('refuses another protocol with a null requestId when the message carries an undefined one', () => {
    const t = setup();
    t.panel.send({ type: 'get-state', protocol: P + 1, requestId: undefined } as unknown as PanelMessage);
    expect(t.heard.at(-1)).toMatchObject({ type: 'error', requestId: null, message: /protocol mismatch/ });
  });

  it.each([['b'], [undefined]])('refuses another panel\'s yo in another protocol, naming session %s, and serves on', (session) => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P, session: 'a' });
    t.result({ type: 'highlight', ids: [t.leaf], session: 'a' });
    t.setOverride.mockClear();
    t.panel.send({ type: 'yo', protocol: P + 1, ...(session && { session }) });
    expect(t.heard.at(-1)).toEqual({
      type: 'error', protocol: P, requestId: null, message: `protocol mismatch: the page speaks ${P}, the panel ${P + 1}`,
      ...(session && { session }),
    });
    const heard = t.heard.length;
    t.panel.send({ type: 'get-state', protocol: P + 1, session: 'b', requestId: 1, rootId: t.root.id } as PanelMessage);
    expect(t.heard).toHaveLength(heard);
    expect(t.setOverride).not.toHaveBeenCalled();
    expect(t.trace.recording()).toBe(true);
    expect(t.ask({ type: 'get-state', session: 'a' })).toMatchObject({ type: 'result', session: 'a' });
  });

  it('drops an override the panel has emptied', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.result({ type: 'highlight', ids: [t.leaf] });
    t.result({ type: 'highlight', ids: [] });
    expect(t.setOverride).toHaveBeenLastCalledWith(null);
  });

  it('drops its override from a root that is unregistered while its canvas stays', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.result({ type: 'highlight', ids: [t.leaf] });
    t.unregister();
    expect(t.setOverride).toHaveBeenLastCalledWith(null);
  });

  it('announces roots that come and go after the handshake', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.unregister();
    expect(t.heard.at(-1)).toEqual({ type: 'root-removed', protocol: P, rootId: t.root.id });
    t.hook.register(t.root);
    expect(t.heard.at(-1)).toMatchObject({ type: 'root-added', root: { id: t.root.id } });
  });

  it('describes what the root has registered, and says when that changes', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.result({ type: 'get-registry' })).toEqual({
      tools: [], actions: [], deps: [{ name: 'selection', depth: 0, stacked: 1 }], routingKinds: ['rect'],
    });
    t.registryChanged();
    t.flush();
    expect(t.heard.filter((m) => m.type === 'changed')).toEqual([
      { type: 'changed', protocol: P, rootId: t.root.id, areas: { registry: 1 } },
    ]);
  });

  it('refuses get-registry and get-history for a root that serves neither', () => {
    const t = setup();
    const bare = createDevtoolsRoot({ ...t.root.source, registry: undefined, history: undefined });
    t.hook.register(bare);
    t.panel.send({ type: 'yo', protocol: P });
    const ask = (type: string) => {
      t.panel.send({ protocol: P, requestId: 99, rootId: bare.id, type, cursor: 0 } as PanelMessage);
      return t.heard.at(-1);
    };
    expect(ask('get-registry')).toMatchObject({ type: 'error', message: 'this root serves no registry' });
    expect(ask('get-history')).toMatchObject({ type: 'error', message: 'no history to read' });
  });

  it('records history steps while connected, and hands back what was recorded since a cursor', () => {
    const t = setup();
    t.scene.setPose(t.group as NodeId, { x: 1, y: 0, width: 10, height: 10 });
    t.panel.send({ type: 'yo', protocol: P });
    expect(t.result({ type: 'get-history', cursor: 0 })).toEqual({
      entries: [], cursor: 0, position: { index: 3, total: 3, canUndo: true, canRedo: false },
    });
    t.scene.setPose(t.group as NodeId, { x: 7, y: 2, width: 10, height: 10 });
    t.scene.undo();
    t.flush();
    expect(t.heard.filter((m) => m.type === 'changed').at(-1)).toMatchObject({ areas: { history: 2 } });
    const slice = t.result({ type: 'get-history', cursor: 0, historyEntries: true }) as {
      entries: { step: string; entries: { label: string; ops: { targets: string[] }[] }[] }[];
      cursor: number; position: unknown; historyEntries: { label: string }[];
    };
    expect(slice.entries.map((r) => r.step)).toEqual(['push', 'undo']);
    expect(slice.entries[0]!.entries[0]!.ops[0]!.targets).toEqual([t.group]);
    expect(slice).toMatchObject({ cursor: 2, position: { index: 3, total: 4, canUndo: true, canRedo: true } });
    expect(slice.historyEntries).toHaveLength(4);
    expect(t.result({ type: 'get-history', cursor: slice.cursor })).toMatchObject({ entries: [], cursor: 2 });
    t.panel.send({ type: 'bye', protocol: P });
    t.scene.redo();
    expect((t.root.source.history!.since(2)).entries).toEqual([]);
  });

  it('names a recorded step\'s entries by the same ids as the stack listing', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    t.scene.setPose(t.group as NodeId, { x: 4, y: 0, width: 10, height: 10 });
    const slice = t.result({ type: 'get-history', cursor: 0, historyEntries: true }) as {
      entries: { entries: { id: unknown }[] }[]; historyEntries: { id: unknown }[];
    };
    expect(slice.entries[0]!.entries[0]!.id).toBe(slice.historyEntries.at(-1)!.id);
  });

  it('answers canUndo and canRedo from the same stack as index and total while a journal is open', () => {
    const t = setup();
    t.panel.send({ type: 'yo', protocol: P });
    const journal = t.scene.history.beginJournal({ label: 'session' });
    expect(t.result({ type: 'get-history', cursor: 0 })).toMatchObject({
      position: { index: 2, total: 2, canUndo: true, canRedo: false },
    });
    journal.cancel();
  });
});

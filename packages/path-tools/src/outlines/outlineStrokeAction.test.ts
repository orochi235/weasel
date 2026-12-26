import { describe, it, expect, vi } from 'vitest';
import { rootsTreeForTests as rootsTree, stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { createActionDeps, ActionDisabledReason, type ImmediateInvoker } from '@weasel-js/routing';
import type { DepRegistry } from '@weasel-js/routing/react';
import { pathFromD } from '@weasel-js/geom';
import { type AnyScene, asNodeId, NodeOutlineError, type NodeOutline, type PathPaint } from '@weasel-js/core';
import type { CreateOutlinesAdapter } from './createOutlines';
import { outlineStrokeAction } from './outlineStrokeAction';

const STROKED: PathPaint = { fill: null, stroke: { paint: { color: '#000' }, width: { px: 8 } } };

function makeAdapter(paints: Record<string, PathPaint>, ids = Object.keys(paints)) {
  const created: { height: number }[] = [];
  const adapter: CreateOutlinesAdapter = {
    ...rootsTree(),
    getSelection: () => ids.map(asNodeId),
    getOutline: () => undefined,
    getWorldPath: (id) => (paints[id] ? pathFromD('M0 0 L50 0') : undefined),
    getPaint: (id) => paints[id],
    createPathNode: (path) => {
      const ys = [...(path as { coords: Float32Array }).coords].filter((_, i) => i % 2 === 1);
      created.push({ height: Math.max(...ys) - Math.min(...ys) });
      return { id: 'outlined' };
    },
    applyOps: vi.fn(),
  };
  return { adapter, created };
}

const selectionOf = (ids: string[]) => {
  let held = ids.map(asNodeId);
  return { get: () => held, set: (next: readonly string[]) => { held = next.map(asNodeId); } };
};

describe('outlineStrokeAction', () => {
  it('declares every dep it reads', () => {
    const { adapter } = makeAdapter({});
    const bag: Record<string, unknown> = { operands: selectionOf([]), createOutlinesAdapter: adapter };
    const registry = { get: (name: string) => bag[name] } as unknown as DepRegistry;
    const deps = createActionDeps(outlineStrokeAction, registry);
    expect(() => outlineStrokeAction.enabled?.(deps)).not.toThrow();
    expect(() => (outlineStrokeAction.invoker as ImmediateInvoker).run(deps, {})).not.toThrow();
  });

  it('is enabled only while the selection holds a stroked path', () => {
    const { adapter } = makeAdapter({ line: STROKED, plain: { fill: { paint: { color: '#888' } } } });
    const on = (ids: string[]) =>
      outlineStrokeAction.enabled?.(stubDeps({ operands: selectionOf(ids), createOutlinesAdapter: adapter }));
    expect(on(['plain', 'line'])).toBe(true);
    expect(on(['plain'])).toBe(ActionDisabledReason.NotApplicable);
    expect(on([])).toBe(ActionDisabledReason.SelectionRequired);
  });

  it('is off for a stroked node whose world path the adapter does not give, which run would leave alone', () => {
    const { adapter } = makeAdapter({ line: STROKED });
    adapter.getWorldPath = () => undefined;
    const deps = stubDeps({ operands: selectionOf(['line']), createOutlinesAdapter: adapter });
    expect(outlineStrokeAction.enabled?.(deps)).toBe(ActionDisabledReason.NotApplicable);
  });

  it('is off for a stroke that covers nothing, which run would leave alone', () => {
    const { adapter, created } = makeAdapter({ hair: { fill: null, stroke: { paint: { color: '#000' }, width: 0 } } });
    const deps = stubDeps({ operands: selectionOf(['hair']), createOutlinesAdapter: adapter });
    expect(outlineStrokeAction.enabled?.(deps)).toBe(ActionDisabledReason.NotApplicable);
    (outlineStrokeAction.invoker as ImmediateInvoker).run(deps, {});
    expect(created).toHaveLength(0);
  });

  it('is off for stroked text that sets no glyphs, alone, and on beside a stroked path or a face still loading', () => {
    const { adapter } = makeAdapter({ line: STROKED });
    const blank: NodeOutline = { stroked: true, path: () => pathFromD('M0 0 L50 0'), parts: () => [], load: () => Promise.resolve() };
    const loading: NodeOutline = {
      stroked: true, path: () => pathFromD('M0 0 L50 0'), load: () => new Promise(() => {}),
      parts: () => { throw new NodeOutlineError('not yet', { summary: 'not yet', pending: true }); },
    };
    adapter.getOutline = (id) => (id === 'blank' ? blank : id === 'loading' ? loading : undefined);
    const on = (ids: string[]) =>
      outlineStrokeAction.enabled?.(stubDeps({ operands: selectionOf(ids), createOutlinesAdapter: adapter }));
    expect(on(['blank'])).toBe(ActionDisabledReason.NotApplicable);
    expect(on(['blank', 'line'])).toBe(true);
    expect(on(['blank', 'loading'])).toBe(true);
  });

  it('outlines a { px } width at the view scale', () => {
    const { adapter, created } = makeAdapter({ line: STROKED });
    const view = { get: () => ({ x: 0, y: 0, scale: { x: 4, y: 4 } }) };
    (outlineStrokeAction.invoker as ImmediateInvoker).run(
      stubDeps({ operands: selectionOf(['line']), createOutlinesAdapter: adapter, view }), {},
    );
    expect(created).toHaveLength(1);
    expect(created[0]!.height).toBeCloseTo(2);
  });

  describe('over an outline still loading', () => {
    /** A stroked line of `ids` each, unbuilt until `land` is called. */
    function loading(ids: string[]) {
      const { adapter, created } = makeAdapter({}, ids);
      let land = () => {};
      const landed = new Promise<void>((resolve) => { land = resolve; });
      let ready = false;
      void landed.then(() => { ready = true; });
      const outline: NodeOutline = {
        stroked: true,
        path: () => pathFromD('M0 0 L50 0'),
        parts: () => {
          if (!ready) throw new NodeOutlineError('not yet', { summary: 'not yet', pending: true });
          return [{ path: pathFromD('M0 0 L50 0'), ...STROKED }];
        },
        load: () => landed,
      };
      adapter.getWorldPath = () => undefined;
      adapter.getOutline = () => outline;
      const sources: string[] = [];
      const mint = adapter.createPathNode;
      adapter.createPathNode = (path, sourceId, spec) => { sources.push(sourceId); return mint(path, sourceId, spec); };
      adapter.getNode = (id) => ({ id });
      const settle = async () => { land(); await new Promise((resolve) => setTimeout(resolve, 0)); };
      return { adapter, created, sources, settle };
    }

    it('outlines a { px } width at the zoom it lands on', async () => {
      const { adapter, created, settle } = loading(['t']);
      let scale = 1;
      const view = { get: () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }) };
      (outlineStrokeAction.invoker as ImmediateInvoker).run(
        stubDeps({ operands: selectionOf(['t']), createOutlinesAdapter: adapter, view }), {},
      );
      scale = 2;
      await settle();
      expect(created[0]!.height).toBeCloseTo(4);
    });

    it('converts nothing in a scene swapped in while it waits, though it holds a stroked text of the same id', async () => {
      const { adapter, created, settle } = loading(['t']);
      const notices = { warn: vi.fn() };
      let scene = { name: 'first' } as unknown as AnyScene;
      adapter.getScene = () => scene;
      const outline = adapter.getOutline(asNodeId('t'))!;
      const load = outline.load;
      outline.load = () => { scene = { name: 'second' } as unknown as AnyScene; return load(); };
      let held = [asNodeId('t')];
      const operands = { get: () => held, set: (ids: readonly string[]) => { held = ids.map(asNodeId); } };
      (outlineStrokeAction.invoker as ImmediateInvoker).run(stubDeps({ operands, createOutlinesAdapter: adapter, notices }), {});
      await settle();
      expect(created).toEqual([]);
      expect(adapter.applyOps).not.toHaveBeenCalled();
      expect(notices.warn).not.toHaveBeenCalled();
      expect(held).toEqual(['t']);
    });

    it('converts the operands it began with, though the host reuses their array', async () => {
      const { adapter, sources, settle } = loading(['t']);
      const live = [asNodeId('t')];
      const operands = { get: () => live, set: () => {} };
      (outlineStrokeAction.invoker as ImmediateInvoker).run(stubDeps({ operands, createOutlinesAdapter: adapter }), {});
      live[0] = asNodeId('other');
      await settle();
      expect(sources).toEqual(['t']);
    });
  });
});

/**
 * The Create Outlines action and its retry over outlines still loading, through a stub outline. A
 * text face loading for real is text-tools' `textOutline.createOutlinesAction.test.ts`.
 */
import { describe, it, expect, vi } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { rootsTreeForTests as rootsTree, stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { createActionDeps, ActionDisabledReason, BETWEEN_GESTURES, type ImmediateInvoker } from '@weasel-js/routing';
import type { DepRegistry } from '@weasel-js/routing/react';
import { type AnyScene, asNodeId, NodeOutlineError, type NodeOutline } from '@weasel-js/core';
import type { CreateOutlinesAdapter } from './createOutlines';
import { createOutlinesAction, runCreateOutlines } from './createOutlinesAction';

/** An outline that throws `pending` until `load()` settles, or for good when `never` lands. */
function lateOutline({ never = false }: { never?: boolean } = {}): NodeOutline {
  let landed = false;
  const parts = () => {
    if (!landed || never) {
      throw new NodeOutlineError('not yet', { summary: 'The gem "nowhere" is uncut', pending: !landed });
    }
    return [{ path: rectPath(0, 0, 10, 10), fill: { paint: { kind: 'solid', color: '#000' } } }] as const;
  };
  return {
    stroked: false,
    path: () => parts()[0].path,
    parts,
    load: () => { landed = true; return Promise.resolve(); },
  };
}

function makeAdapter(outlines: Record<string, NodeOutline>, ids = Object.keys(outlines)) {
  const applyOps = vi.fn();
  const adapter: CreateOutlinesAdapter = {
    ...rootsTree([], (id) => (id in outlines ? { id } : undefined)),
    getSelection: () => ids.map(asNodeId),
    getOutline: (id) => outlines[id],
    createPathNode: () => ({ id: 'outlined' }),
    applyOps,
  };
  return { adapter, applyOps };
}

const selectionOf = (ids: string[]) => {
  let held = ids.map(asNodeId);
  return { get: () => held, set: (next: readonly string[]) => { held = next.map(asNodeId); } };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createOutlinesAction', () => {
  it('declares every dep it reads', () => {
    const { adapter } = makeAdapter({});
    const bag: Record<string, unknown> = { operands: selectionOf([]), createOutlinesAdapter: adapter };
    const registry = { get: (name: string) => bag[name] } as unknown as DepRegistry;
    const deps = createActionDeps(createOutlinesAction, registry);
    expect(() => createOutlinesAction.enabled?.(deps)).not.toThrow();
    expect(() => (createOutlinesAction.invoker as ImmediateInvoker).run(deps, {})).not.toThrow();
  });

  it('is enabled only while the selection holds a node with an outline', () => {
    const { adapter } = makeAdapter({ g: lateOutline() });
    expect(createOutlinesAction.enabled?.(stubDeps({ operands: selectionOf(['g']), createOutlinesAdapter: adapter })))
      .toBe(true);
    expect(createOutlinesAction.enabled?.(stubDeps({ operands: selectionOf(['shape']), createOutlinesAdapter: adapter })))
      .toBe(ActionDisabledReason.NotApplicable);
    expect(createOutlinesAction.enabled?.(stubDeps({ operands: selectionOf([]), createOutlinesAdapter: adapter })))
      .toBe(ActionDisabledReason.SelectionRequired);
  });

  it('is not enabled for a node whose outline inks nothing, such as an empty text', () => {
    const empty: NodeOutline = { stroked: false, path: () => rectPath(0, 0, 0, 0), parts: () => [], load: () => Promise.resolve() };
    const { adapter } = makeAdapter({ g: empty });
    expect(createOutlinesAction.enabled?.(stubDeps({ operands: selectionOf(['g']), createOutlinesAdapter: adapter })))
      .toBe(ActionDisabledReason.NotApplicable);
  });

  it('warns the user, rather than rejecting unheard, when minting a path throws', async () => {
    const notices = { warn: vi.fn() };
    const { adapter } = makeAdapter({ g: lateOutline() });
    adapter.createPathNode = () => { throw new Error('no room'); };
    (createOutlinesAction.invoker as ImmediateInvoker).run(stubDeps({ operands: selectionOf(['g']), createOutlinesAdapter: adapter, notices }), {});
    await settle();
    expect(notices.warn).toHaveBeenCalledWith('Create Outlines failed', { description: 'no room' });
  });

  it('binds Mod+Enter', () => {
    expect(createOutlinesAction.defaultBinding).toEqual([{ spec: { kind: 'key', key: 'Enter', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'createOutlines.key' } }]);
  });
});

describe('runCreateOutlines', () => {
  it('waits for outlines that are still loading, then converts', async () => {
    const { adapter, applyOps } = makeAdapter({ g: lateOutline() });
    const result = await runCreateOutlines(adapter);
    expect(result.kind).toBe('applied');
    expect(applyOps).toHaveBeenCalledTimes(1);
  });

  it('converts what was selected when it was asked, once the outline loads', async () => {
    let selected = ['a'];
    const converted: string[] = [];
    const { adapter } = makeAdapter({ a: lateOutline(), b: lateOutline() });
    adapter.getSelection = () => selected.map(asNodeId);
    adapter.createPathNode = (_path, source) => { converted.push(source); return { id: `outlined-${source}` }; };
    const pending = runCreateOutlines(adapter);
    selected = ['b'];
    expect((await pending).kind).toBe('applied');
    expect(converted).toEqual(['a']);
  });

  it('warns and changes nothing when an outline cannot be built at all', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { adapter, applyOps } = makeAdapter({ g: lateOutline({ never: true }) });
    const result = await runCreateOutlines(adapter);
    expect(result.kind).toBe('failed');
    expect(applyOps).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('nowhere'));
    warn.mockRestore();
  });

  it("tells the user through the host's notices when it has them", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const notices = { warn: vi.fn() };
    const { adapter } = makeAdapter({ g: lateOutline({ never: true }) });
    await runCreateOutlines(adapter, notices);
    expect(notices.warn).toHaveBeenCalledWith(expect.stringContaining('nowhere'), expect.objectContaining({ id: 'outlines' }));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('converts the operands a host supplies, and hands the result back to them', async () => {
    const { adapter, applyOps } = makeAdapter({ g: lateOutline(), h: lateOutline() }, ['h']);
    adapter.createPathNode = (_path, source) => ({ id: `outlined-${source}` });
    let held = [asNodeId('g')];
    const operands = { get: () => held, set: (ids: readonly string[]) => { held = ids.map(asNodeId); } };
    let converted = false;
    adapter.getNode = (id) => (id === 'g' && converted ? undefined : { id });
    applyOps.mockImplementation(() => { converted = true; });
    (createOutlinesAction.invoker as ImmediateInvoker).run(stubDeps({ operands, createOutlinesAdapter: adapter }), {});
    await settle();
    expect(applyOps).toHaveBeenCalledTimes(1);
    expect(held).toEqual(['outlined-g']);
  });

  it('warns rather than rejecting when a face fails to load', async () => {
    const notices = { warn: vi.fn() };
    const outline = lateOutline();
    outline.load = () => Promise.reject(new Error('no such face'));
    const { adapter, applyOps } = makeAdapter({ g: outline });
    const result = await runCreateOutlines(adapter, notices);
    expect(result.kind).toBe('failed');
    expect(applyOps).not.toHaveBeenCalled();
    expect(notices.warn).toHaveBeenCalledTimes(1);
  });

  it('retries through an adapter whose methods read private fields', async () => {
    const outline = lateOutline();
    class PrivateAdapter {
      readonly #outlines: Record<string, NodeOutline> = { g: outline };
      readonly applied: unknown[] = [];
      getSelection() { return [asNodeId('g')]; }
      getOutline(id: string) { return this.#outlines[id]; }
      createPathNode() { return { id: 'outlined' }; }
      getNode(id: string) { return this.#outlines[id] ? { id } : undefined; }
      getParent() { return null; }
      getChildren() { return Object.keys(this.#outlines); }
      applyOps(ops: unknown[]) { this.applied.push(ops); }
    }
    const adapter = new PrivateAdapter();
    expect((await runCreateOutlines(adapter)).kind).toBe('applied');
    expect(adapter.applied).toHaveLength(1);
  });

  it('leaves a node deleted while it waits out of the selection it sets', async () => {
    let selected = ['g', 'r'];
    const live = new Set(['g', 'r']);
    const { adapter, applyOps } = makeAdapter({ g: lateOutline() });
    adapter.getSelection = () => selected.map(asNodeId);
    adapter.getNode = (id) => (live.has(id) ? { id } : undefined);
    const pending = runCreateOutlines(adapter);
    live.delete('r');
    selected = ['g'];
    expect((await pending).kind).toBe('applied');
    const ops = applyOps.mock.calls[0]![0] as { args: { from?: unknown; to?: unknown } }[];
    const selection = ops.at(-1)!.args;
    expect(selection.from).toEqual(['g']);
    expect(selection.to).toEqual(['outlined']);
  });

  it('converts nothing in a scene swapped in while it waits, though it holds a text of the same id', async () => {
    const notices = { warn: vi.fn() };
    const outline = lateOutline();
    const { adapter, applyOps } = makeAdapter({ g: outline });
    const created: string[] = [];
    adapter.createPathNode = (_path, source) => { created.push(source); return { id: `outlined-${source}` }; };
    let scene = { name: 'first' } as unknown as AnyScene;
    adapter.getScene = () => scene;
    const load = outline.load;
    outline.load = () => { scene = { name: 'second' } as unknown as AnyScene; return load(); };
    let held = [asNodeId('g')];
    const operands = { get: () => held, set: (ids: readonly string[]) => { held = ids.map(asNodeId); } };
    (createOutlinesAction.invoker as ImmediateInvoker).run(stubDeps({ operands, createOutlinesAdapter: adapter, notices }), {});
    await settle();
    expect(created).toEqual([]);
    expect(applyOps).not.toHaveBeenCalled();
    expect(notices.warn).not.toHaveBeenCalled();
    expect(held).toEqual(['g']);
  });
});

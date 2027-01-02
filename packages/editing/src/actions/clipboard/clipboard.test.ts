/**
 * Tests for the `clipboard.copy` / `clipboard.cut` descriptors.
 */
import { describe, it, expect, vi } from 'vitest';
import { clipboardCopyAction, clipboardCutAction, clipboardPasteAction, createClipboardCutAction } from './action';
import type { ClipboardDep } from '@weasel-js/core/engine';
import { ActionDisabledReason, BETWEEN_GESTURES, type ImmediateInvoker } from '@weasel-js/routing';
import type { NodeId, Op } from '@weasel-js/core';
import { asNodeId } from '@weasel-js/core/engine';

function makeStubScene(ids: string[]) {
  const nodes = new Map<string, { id: NodeId; kind: 'mark'; layer: string; pose: unknown; data: unknown; parent: null }>();
  for (const id of ids) {
    nodes.set(id, { id: asNodeId(id), kind: 'mark', layer: 'main', pose: {}, data: {}, parent: null });
  }
  const applyBatchLog: Array<{ ops: Op[]; label: string }> = [];
  return {
    scene: {
      get: (id: NodeId) => nodes.get(id),
      childrenOf: () => [],
      get roots() { return [...nodes.keys()].map(asNodeId); },
      isLocked: () => false,
      removalClosure: (want: readonly NodeId[]) => [...want],
      remove: vi.fn(),
      applyBatch: vi.fn((ops: Op[], label: string) => { applyBatchLog.push({ ops, label }); }),
    },
    applyBatchLog,
  };
}

function makeClipboard() {
  const copy = vi.fn<(ids?: readonly string[]) => boolean>(() => true);
  const clipboard: ClipboardDep = { copy, paste: vi.fn(), isEmpty: () => false };
  return Object.assign(clipboard, { copy });
}

function makeSelection(ids: string[]) {
  let current = ids;
  return { get: () => current, set: vi.fn((next: string[]) => { current = next; }) };
}

describe('clipboardCopyAction (descriptor)', () => {
  it('is Cmd/Ctrl+C', () => {
    expect(clipboardCopyAction.id).toBe('clipboard.copy');
    expect(clipboardCopyAction.defaultBinding).toEqual([{ spec: { kind: 'key', key: 'c', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'clipboard.copy.key' } }]);
  });

  it('delegates to the clipboard dep', () => {
    const clipboard = makeClipboard();
    (clipboardCopyAction.invoker as ImmediateInvoker).run({ clipboard } as never);
    expect(clipboard.copy).toHaveBeenCalledTimes(1);
  });

  it('no-ops without the dep', () => {
    expect(() => (clipboardCopyAction.invoker as ImmediateInvoker).run({} as never)).not.toThrow();
  });
});

describe('clipboardCutAction (descriptor)', () => {
  it('is Cmd/Ctrl+X — distinct from the bare `x` a consumer may bind', () => {
    expect(clipboardCutAction.id).toBe('clipboard.cut');
    expect(clipboardCutAction.defaultBinding).toEqual([{
      spec: { kind: 'key', key: 'x', mods: { mod: true }, phase: [{ channel: '*', phase: 'initial' }] },
      opts: { id: 'clipboard.cut.key' },
    }]);
  });

  it('copies BEFORE deleting, commits one batch, and clears the selection', () => {
    const { scene, applyBatchLog } = makeStubScene(['a', 'b']);
    const clipboard = makeClipboard();
    const selection = makeSelection(['a', 'b']);
    const order: string[] = [];
    clipboard.copy.mockImplementation(() => { order.push('copy'); return true; });
    const applyOps = vi.fn((ops: Op[], label: string) => { order.push(`apply:${label}:${ops.length}`); });

    (clipboardCutAction.invoker as ImmediateInvoker).run({ clipboard, scene, operands: selection, applyOps } as never);

    expect(order).toEqual(['copy', 'apply:Cut:3']);
    expect(applyBatchLog).toHaveLength(0);
    // The batch's last op clears the selection.
    expect((applyOps.mock.calls[0]![0].at(-1)!.args as { to: readonly string[] }).to).toEqual([]);
  });

  it('falls back to scene.applyBatch without an applyOps hook', () => {
    const { scene, applyBatchLog } = makeStubScene(['a']);
    (clipboardCutAction.invoker as ImmediateInvoker).run({
      clipboard: makeClipboard(), scene, operands: makeSelection(['a']),
    } as never);
    expect(applyBatchLog.map((e) => e.label)).toEqual(['Cut']);
  });

  it('copies only what it deletes, leaving a selected page out of both', () => {
    const { scene } = makeStubScene(['page', 'a']);
    (scene.get('page' as NodeId) as { page?: unknown }).page = {};
    const clipboard = makeClipboard();
    const applyOps = vi.fn();
    (clipboardCutAction.invoker as ImmediateInvoker).run({
      clipboard, scene, operands: makeSelection(['page', 'a']), applyOps,
    } as never);
    expect(clipboard.copy).toHaveBeenCalledWith(['a']);
    const deleted = (applyOps.mock.calls[0]![0] as Op[]).filter((op) => op.name === 'delete');
    expect(deleted).toHaveLength(1);
  });

  it('hands a custom commit the operands Delete would, page included', () => {
    const { scene } = makeStubScene(['page', 'a']);
    (scene.get('page' as NodeId) as { page?: unknown }).page = {};
    const clipboard = makeClipboard();
    const commit = vi.fn();
    (createClipboardCutAction({ commit }).invoker as ImmediateInvoker).run({
      clipboard, scene, operands: makeSelection(['page', 'a']), applyOps: vi.fn(),
    } as never);
    expect(clipboard.copy).toHaveBeenCalledWith(['a']);
    expect(commit).toHaveBeenCalledWith(['page', 'a'], expect.anything());
  });

  it('leaves the clipboard and operands alone when the custom commit refuses to remove them', () => {
    const { scene } = makeStubScene(['a']);
    const clipboard = makeClipboard();
    const operands = makeSelection(['a']);
    const commit = vi.fn();
    const cut = createClipboardCutAction({ canCommit: () => ActionDisabledReason.Locked, commit });
    const deps = { clipboard, scene, operands, applyOps: vi.fn() } as never;
    expect(cut.enabled?.(deps)).toBe(ActionDisabledReason.Locked);
    (cut.invoker as ImmediateInvoker).run(deps, {});
    expect(clipboard.copy).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
    expect(operands.get()).toEqual(['a']);
  });

  it('deletes nothing when the copy took nothing', () => {
    const { scene, applyBatchLog } = makeStubScene(['a']);
    const clipboard = makeClipboard();
    clipboard.copy.mockReturnValue(false);
    const applyOps = vi.fn();
    (clipboardCutAction.invoker as ImmediateInvoker).run({
      clipboard, scene, operands: makeSelection(['a']), applyOps,
    } as never);
    expect(applyOps).not.toHaveBeenCalled();
    expect(applyBatchLog).toHaveLength(0);
  });

  it('removes through the commit it is given, as createDeleteAction does', () => {
    const { scene, applyBatchLog } = makeStubScene(['a']);
    const clipboard = makeClipboard();
    const commit = vi.fn();
    const applyOps = vi.fn();
    const operands = makeSelection(['a']);
    (createClipboardCutAction({ commit }).invoker as ImmediateInvoker).run({ clipboard, scene, operands, applyOps } as never);
    expect(clipboard.copy).toHaveBeenCalledWith(['a']);
    expect(commit).toHaveBeenCalledWith(['a'], expect.objectContaining({ scene }));
    expect(applyOps).not.toHaveBeenCalled();
    expect(applyBatchLog).toHaveLength(0);
  });

  it('does not copy an empty selection', () => {
    const { scene } = makeStubScene([]);
    const clipboard = makeClipboard();
    (clipboardCutAction.invoker as ImmediateInvoker).run({
      clipboard, scene, operands: makeSelection([]),
    } as never);
    expect(clipboard.copy).not.toHaveBeenCalled();
  });
});

describe('clipboard.copy and clipboard.cut enabled', () => {
  it('is disabled when no clipboard dep is wired, as Paste is', () => {
    const { scene } = makeStubScene(['a']);
    const deps = { scene, operands: makeSelection(['a']) } as never;
    expect(clipboardCopyAction.enabled?.(deps)).toBe('not-applicable');
    expect(clipboardCutAction.enabled?.(deps)).toBe('not-applicable');
  });

  it('is enabled with a clipboard and a selection', () => {
    const { scene } = makeStubScene(['a']);
    const deps = { scene, operands: makeSelection(['a']), clipboard: makeClipboard() } as never;
    expect(clipboardCopyAction.enabled?.(deps)).toBe(true);
    expect(clipboardCutAction.enabled?.(deps)).toBe(true);
  });
});

describe('clipboardPasteAction', () => {
  const clipboard = (empty: boolean): ClipboardDep => ({ copy: vi.fn(() => true), paste: vi.fn(), isEmpty: () => empty });

  it('has no key binding — Cmd+V arrives as a paste event', () => {
    expect(clipboardPasteAction.defaultBinding).toBeUndefined();
  });

  it('is enabled only while the clipboard holds something', () => {
    expect(clipboardPasteAction.enabled?.({ clipboard: clipboard(false) })).toBe(true);
    expect(clipboardPasteAction.enabled?.({ clipboard: clipboard(true) })).toBe('not-applicable');
  });

  it('runs the clipboard dep\'s paste', () => {
    const dep = clipboard(false);
    (clipboardPasteAction.invoker as ImmediateInvoker).run({ clipboard: dep });
    expect(dep.paste).toHaveBeenCalledTimes(1);
  });
});

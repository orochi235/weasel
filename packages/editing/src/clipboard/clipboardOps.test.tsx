import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useClipboardOps } from './clipboardOps';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import type { InsertAdapter } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/history';
import { asNodeId } from '@weasel-js/core/engine';
import { PointerContextProvider, usePointerContext } from '@weasel-js/routing/react';
import type { ReactNode } from 'react';
import { WEASEL_CLIPBOARD_MIME, WEASEL_CLIPBOARD_MIME_WEB, buildWeaselClipboardText } from './wireFormat';
import { rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';

interface Obj { id: string; x: number; y: number }

function makeAdapter(initial: { selection?: string[]; offsetOverride?: { dx: number; dy: number } } = {}) {
  let selection = [...(initial.selection ?? [])];
  let nextId = 0;
  const inserts: Obj[] = [];
  const batches: { ops: Op[]; label?: string }[] = [];
  const pasteCtxLog: ({ dropPoint?: { x: number; y: number } } | undefined)[] = [];
  const adapter: InsertAdapter<Obj> = {
    ...rootsTree<Obj>(),
    commitInsert: () => null,
    commitPaste(clipboard, offset, ctx) {
      pasteCtxLog.push(ctx?.dropPoint ? { dropPoint: ctx.dropPoint } : undefined);
      const out: Obj[] = [];
      for (const raw of clipboard.items) {
        const src = raw as Obj;
        out.push({ id: `n${nextId++}`, x: src.x + offset.dx, y: src.y + offset.dy });
      }
      return out;
    },
    snapshotSelection(ids) {
      // For tests, build snapshots from a virtual pool that mirrors `inserts` plus seeded items.
      const pool = inserts;
      const items = pool.filter((p) => ids.includes(p.id));
      return { items };
    },
    getPasteOffset: initial.offsetOverride
      ? () => initial.offsetOverride!
      : () => ({ dx: 1, dy: 1 }),
    insertNode: (o) => { inserts.push(o); },
    setSelection: (ids) => { selection = [...ids]; },
    getSelection: () => selection,
    applyOps: (ops, label) => {
      batches.push({ ops, label });
      for (const op of ops) op.apply(adapter as never);
    },
  };
  return {
    adapter,
    inserts,
    batches,
    pasteCtxLog,
    getSelection: () => selection,
    seed(o: Obj) { inserts.push(o); selection = [o.id]; },
  };
}

describe('useClipboardOps', () => {
  it('isEmpty starts true', () => {
    const { adapter } = makeAdapter();
    const { result } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [] }));
    expect(result.current.isEmpty()).toBe(true);
  });

  it('copy with empty selection no-ops; isEmpty stays true', () => {
    const { adapter } = makeAdapter();
    const { result } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [] }));
    act(() => { expect(result.current.copy()).toBe(false); });
    expect(result.current.isEmpty()).toBe(true);
  });

  it('copy says whether it took anything: not when the adapter cannot snapshot', () => {
    const { adapter, seed } = makeAdapter();
    seed({ id: 'a', x: 0, y: 0 });
    const { snapshotSelection: _, ...blind } = adapter;
    const { result } = renderHook(() => useClipboardOps(blind as InsertAdapter<Obj>, { getSelection: () => [asNodeId('a')] }));
    act(() => { expect(result.current.copy()).toBe(false); });
    const { result: seeing } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [asNodeId('a')] }));
    act(() => { expect(seeing.current.copy()).toBe(true); });
  });

  it('copy given ids copies those rather than the selection', () => {
    const { adapter, seed, batches } = makeAdapter();
    seed({ id: 'a', x: 0, y: 0 });
    seed({ id: 'b', x: 5, y: 5 });
    const { result } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [asNodeId('b')] }));
    act(() => { result.current.copy(['a']); });
    act(() => { result.current.paste(); });
    const inserted = batches[0]!.ops.filter((op) => op.name === 'insert');
    expect(inserted).toHaveLength(1);
    expect((inserted[0]!.args as { node: Obj }).node).toMatchObject({ x: 1, y: 1 });
  });

  it('paste with empty clipboard no-ops; no batch emitted', () => {
    const { adapter, batches } = makeAdapter();
    const { result } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [] }));
    act(() => { result.current.paste(); });
    expect(batches).toEqual([]);
  });

  it('copy then paste emits one applyOps with N InsertOps + one SetSelectionOp', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.batches).toHaveLength(1);
    expect(helpers.batches[0].label).toBe('Paste');
    // 1 InsertOp + 1 SetSelectionOp
    expect(helpers.batches[0].ops).toHaveLength(2);
    // Second op is a SetSelection op pointing at the new id 'n0'.
    expect(helpers.getSelection()).toEqual(['n0']);
  });

  it('cascading paste shifts each call by the offset', () => {
    const helpers = makeAdapter({ offsetOverride: { dx: 1, dy: 1 } });
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    act(() => { result.current.paste(); });
    // Each paste places the copy again, one step further on: n0 at (1,1), n1 at (2,2).
    const made = helpers.inserts.filter((o) => o.id.startsWith('n'));
    expect(made.map((o) => ({ x: o.x, y: o.y }))).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ]);
  });

  it('honors options.getSelection over adapter.getSelection (which doesn\'t exist on InsertAdapter)', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    let calls = 0;
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => { calls += 1; return [asNodeId('a')]; },
      }),
    );
    act(() => { result.current.copy(); });
    expect(calls).toBeGreaterThan(0);
    expect(result.current.isEmpty()).toBe(false);
  });

  it('onPasteOmitted is told what a paste left out, and skips a paste that omitted nothing', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const commitPaste = helpers.adapter.commitPaste!;
    let omit = true;
    helpers.adapter.commitPaste = (clipboard, offset, ctx) => {
      if (omit) ctx?.onOmit?.({ id: 'edge', reason: 'dependency-not-copied', missing: ['b'] });
      return commitPaste(clipboard, offset, ctx);
    };
    const seen: unknown[] = [];
    const pasted: unknown[] = [];
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        onPaste: (_ids, omitted) => pasted.push(omitted),
        onPasteOmitted: (omitted) => {
          expect(helpers.getSelection()).toEqual(['n0']);
          helpers.adapter.setSelection(['a']);
          seen.push(omitted);
        },
      }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.getSelection()).toEqual(['a']);
    omit = false;
    act(() => { result.current.paste(); });
    expect(seen).toEqual([[{ id: 'edge', reason: 'dependency-not-copied', missing: ['b'] }]]);
    // `onPaste` hears of both, the clean one with nothing left out.
    expect(pasted).toEqual([[{ id: 'edge', reason: 'dependency-not-copied', missing: ['b'] }], []]);
  });

  it('reports a paste that made nothing even when the adapter supplied no omissions', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    helpers.adapter.commitPaste = () => [];
    const onPaste = vi.fn();
    const onPasteOmitted = vi.fn();
    const { result } = renderHook(() => useClipboardOps(helpers.adapter, {
      getSelection: () => [asNodeId('a')], onPaste, onPasteOmitted,
    }));
    act(() => { result.current.copy(); result.current.paste(); });
    expect(onPasteOmitted).toHaveBeenCalledWith([]);
    expect(onPaste).not.toHaveBeenCalled();
    expect(helpers.batches).toEqual([]);
  });

  it('onPaste callback receives the new ids', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const seen: string[][] = [];
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        onPaste: (ids) => seen.push(ids),
      }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(seen).toEqual([['n0']]);
  });

  it('passes { dropPoint } as third arg when getDropPoint returns a point', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        getDropPoint: () => ({ x: 50, y: 60 }),
      }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.pasteCtxLog).toEqual([{ dropPoint: { x: 50, y: 60 } }]);
  });

  it('passes undefined ctx when getDropPoint returns null', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        getDropPoint: () => null,
      }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.pasteCtxLog).toEqual([undefined]);
  });

  it('omits ctx when getDropPoint option is not provided (regression)', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.pasteCtxLog).toEqual([undefined]);
  });

  it('calls getDropPoint exactly once per paste()', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    let calls = 0;
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        getDropPoint: () => { calls++; return { x: 1, y: 2 }; },
      }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(calls).toBe(1);
  });

  it('multiple pastes work when adapter state lags inserts (React-state adapter)', () => {
    // A React-backed adapter doesn't flush `setItems` synchronously inside
    // dispatchApplyBatch, so `snapshotSelection(newIds)` right after commit
    // would return empty. The hook never reads back what a paste made.
    let nextId = 0;
    const inserts: { id: string; x: number; y: number }[] = [];
    // `snapshotSelection` reads `pool`, which is intentionally NOT updated by
    // `insertNode` (mimics React state that hasn't flushed yet).
    const pool: { id: string; x: number; y: number }[] = [{ id: 'a', x: 0, y: 0 }];
    const adapter: InsertAdapter<{ id: string; x: number; y: number }> = {
      ...rootsTree<{ id: string; x: number; y: number }>(),
      commitInsert: () => null,
      commitPaste(clipboard, offset) {
        return (clipboard.items as { id: string; x: number; y: number }[]).map((src) => ({
          id: `n${nextId++}`, x: src.x + offset.dx, y: src.y + offset.dy,
        }));
      },
      snapshotSelection: (ids) => ({ items: pool.filter((p) => ids.includes(p.id)) }),
      getPasteOffset: () => ({ dx: 1, dy: 1 }),
      insertNode: (o) => { inserts.push(o); /* note: NOT pushed into pool */ },
      setSelection: () => {},
      getSelection: () => [asNodeId('a')],
    };
    const { result } = renderHook(() =>
      useClipboardOps(adapter, { getSelection: () => [asNodeId('a')] }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    act(() => { result.current.paste(); });
    act(() => { result.current.paste(); });
    expect(inserts.map((o) => ({ x: o.x, y: o.y }))).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 3 },
    ]);
  });

  it('steps on from the world-space snapshot once a lagging adapter holds the last paste', () => {
    // The page the copies land on starts at x = 100: commitPaste hands back local poses, a snapshot world ones.
    type Obj = { id: string; x: number; y: number };
    let nextId = 0;
    const inserts: Obj[] = [];
    const pool: Obj[] = [{ id: 'a', x: 0, y: 0 }];
    const adapter: InsertAdapter<Obj> = {
      ...rootsTree<Obj>(),
      commitInsert: () => null,
      commitPaste: (clipboard, offset) => (clipboard.items as Obj[]).map((src) => ({
        id: `n${nextId++}`, x: src.x + offset.dx - 100, y: src.y + offset.dy,
      })),
      snapshotSelection: (ids) => ({ items: pool.filter((p) => ids.includes(p.id)) }),
      getPasteOffset: () => ({ dx: 1, dy: 1 }),
      insertNode: (o) => { inserts.push(o); },
      setSelection: () => {},
      getSelection: () => [asNodeId('a')],
    };
    const flush = () => { for (const o of inserts) if (!pool.some((p) => p.id === o.id)) pool.push({ ...o, x: o.x + 100 }); };
    const { result } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [asNodeId('a')] }));
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    flush();
    act(() => { result.current.paste(); });
    expect(inserts.map((o) => o.x)).toEqual([-99, -98]);
  });

  it('still cascades: second paste reads the just-pasted ids as source', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        getDropPoint: () => ({ x: 50, y: 60 }),
      }),
    );
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    act(() => { result.current.paste(); });
    expect(helpers.pasteCtxLog).toHaveLength(2);
    const made = helpers.inserts.filter((o) => o.id.startsWith('n'));
    expect(made.map((o) => ({ x: o.x, y: o.y }))).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ]);
  });

  it('falls back to the surrounding PointerContext when no explicit getDropPoint is supplied', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    // Capture the context value so we can publish a synthetic pointer position
    // and observe it flowing through to commitPaste's ctx arg.
    let ctxHandle: ReturnType<typeof usePointerContext> = null;
    function ProbeAndPaste() {
      ctxHandle = usePointerContext();
      return null;
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <PointerContextProvider>
        <ProbeAndPaste />
        {children}
      </PointerContextProvider>
    );
    const { result } = renderHook(
      () => useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
      { wrapper },
    );
    // Publish a synthetic pointer position into the context's store.
    ctxHandle!.set({ world: { x: 77, y: 88 }, viewId: null });
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.pasteCtxLog).toEqual([{ dropPoint: { x: 77, y: 88 } }]);
  });

  it('explicit getDropPoint wins over the surrounding PointerContext', () => {
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    let ctxHandle: ReturnType<typeof usePointerContext> = null;
    function Probe() { ctxHandle = usePointerContext(); return null; }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <PointerContextProvider>
        <Probe />
        {children}
      </PointerContextProvider>
    );
    const { result } = renderHook(
      () => useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        getDropPoint: () => ({ x: 1, y: 2 }),
      }),
      { wrapper },
    );
    ctxHandle!.set({ world: { x: 999, y: 999 }, viewId: null });
    act(() => { result.current.copy(); });
    act(() => { result.current.paste(); });
    expect(helpers.pasteCtxLog).toEqual([{ dropPoint: { x: 1, y: 2 } }]);
  });
});

describe('useClipboardOps — a run of pastes places the copy as it was taken', () => {
  type Obj = { id: string; x: number; y: number };
  /** The copies land in a container at world x = 100, so commitPaste hands back local poses. `decline` makes the
   *  next paste make nothing; `omit` leaves that id out of the next paste. */
  function setup() {
    let nextId = 0;
    const inserts: Obj[] = [];
    const pool: Obj[] = [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 5, y: 0 }];
    const flags = { decline: false, omit: null as string | null };
    const adapter: InsertAdapter<Obj> = {
      ...rootsTree<Obj>(),
      commitInsert: () => null,
      commitPaste: (clipboard, offset) => {
        if (flags.decline) return [];
        return (clipboard.items as Obj[]).filter((src) => src.id !== flags.omit).map((src) => ({
          id: `n${nextId++}`, x: src.x + offset.dx - 100, y: src.y + offset.dy,
        }));
      },
      snapshotSelection: (ids) => ({ items: pool.filter((p) => ids.includes(p.id)) }),
      getPasteOffset: () => ({ dx: 1, dy: 1 }),
      // Never added to `pool`: the adapter has not flushed any paste.
      insertNode: (o) => { inserts.push(o); },
      setSelection: () => {},
      getSelection: () => [],
    };
    const { result } = renderHook(() => useClipboardOps(adapter, { getSelection: () => [asNodeId('a'), asNodeId('b')] }));
    act(() => { result.current.copy(); });
    const paste = () => act(() => { result.current.paste(); });
    return { inserts, pool, flags, paste, xs: () => inserts.map((o) => o.x) };
  }

  it('steps each paste on from the last in world, before the adapter flushes either', () => {
    const h = setup();
    h.paste();
    h.paste();
    expect(h.xs()).toEqual([-99, -94, -98, -93]);
  });

  it('takes the step a declined paste would have taken on the next paste', () => {
    const h = setup();
    h.paste();
    h.flags.decline = true;
    h.paste();
    h.flags.decline = false;
    h.paste();
    expect(h.xs()).toEqual([-99, -94, -98, -93]);
  });

  it('pastes the copy, not an edit made to the pasted nodes since', () => {
    const h = setup();
    h.paste();
    h.inserts.splice(1, 1);
    h.inserts[0]!.x = 500;
    h.paste();
    expect(h.xs()).toEqual([500, -98, -93]);
  });

  it('pastes a node an earlier paste left out once it can', () => {
    const h = setup();
    h.flags.omit = 'b';
    h.paste();
    h.flags.omit = null;
    h.paste();
    expect(h.xs()).toEqual([-99, -98, -93]);
  });
});

describe('useClipboardOps — OS clipboard flavor seam', () => {
  // Real Chromium accepts only these MIME types unprefixed; every other type
  // must carry the "web " prefix or the ClipboardItem constructor throws.
  const WELL_KNOWN = new Set(['text/plain', 'text/html', 'image/png']);

  // Minimal jsdom stand-in for the real ClipboardItem — jsdom doesn't ship
  // one. Captures the constructor arg so tests can inspect the flavors a
  // write attempt carried, and — mirroring real Chromium — throws if any
  // type is neither well-known nor "web "-prefixed.
  class FakeClipboardItem {
    types: string[];
    private parts: Record<string, Blob>;
    constructor(items: Record<string, Blob>) {
      for (const mime of Object.keys(items)) {
        if (!WELL_KNOWN.has(mime) && !mime.startsWith('web ')) {
          throw new Error(`FakeClipboardItem: type "${mime}" requires the "web " prefix`);
        }
      }
      this.parts = items;
      this.types = Object.keys(items);
    }
    async getType(type: string): Promise<Blob> {
      const blob = this.parts[type];
      if (!blob) throw new Error(`FakeClipboardItem has no type "${type}"`);
      return blob;
    }
  }

  let hadClipboard = false;
  let originalClipboard: unknown;
  let hadClipboardItem = false;
  let originalClipboardItem: unknown;

  beforeEach(() => {
    hadClipboard = Object.prototype.hasOwnProperty.call(navigator, 'clipboard');
    originalClipboard = (navigator as unknown as { clipboard?: unknown }).clipboard;
    hadClipboardItem = Object.prototype.hasOwnProperty.call(globalThis, 'ClipboardItem');
    originalClipboardItem = (globalThis as unknown as { ClipboardItem?: unknown }).ClipboardItem;
    if (typeof (globalThis as unknown as { ClipboardItem?: unknown }).ClipboardItem === 'undefined') {
      (globalThis as unknown as { ClipboardItem: unknown }).ClipboardItem = FakeClipboardItem;
    }
  });

  afterEach(() => {
    if (hadClipboard) {
      Object.assign(navigator, { clipboard: originalClipboard });
    } else {
      delete (navigator as unknown as { clipboard?: unknown }).clipboard;
    }
    if (hadClipboardItem) {
      (globalThis as unknown as { ClipboardItem: unknown }).ClipboardItem = originalClipboardItem;
    } else {
      delete (globalThis as unknown as { ClipboardItem?: unknown }).ClipboardItem;
    }
  });

  // jsdom's Blob doesn't implement `.text()`/`.arrayBuffer()`; FileReader is
  // the one API jsdom does implement for reading Blob content synchronously
  // enough to await.
  function readBlobText(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
      reader.readAsText(blob);
    });
  }

  async function blobText(item: InstanceType<typeof FakeClipboardItem>, type: string): Promise<string> {
    return readBlobText(await item.getType(type));
  }

  it('(a) copy with default flavors calls write once with the web-prefixed custom MIME and text/plain', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    act(() => { result.current.copy(); });
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    const items = write.mock.calls[0][0] as InstanceType<typeof FakeClipboardItem>[];
    expect(items).toHaveLength(1);
    const item = items[0];
    expect(item.types).toContain(WEASEL_CLIPBOARD_MIME_WEB);
    expect(item.types).toContain('text/plain');
    const expected = buildWeaselClipboardText([{ id: 'a', x: 0, y: 0 }]);
    expect(await blobText(item, WEASEL_CLIPBOARD_MIME_WEB)).toBe(expected);
    expect(await blobText(item, 'text/plain')).toBe(expected);
  });

  it('(b) first write rejection retries with ONLY well-known flavors then resolves', async () => {
    const write = vi.fn()
      .mockRejectedValueOnce(new Error('custom format unsupported'))
      .mockResolvedValueOnce(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    act(() => { result.current.copy(); });
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    const secondItem = write.mock.calls[1][0][0] as InstanceType<typeof FakeClipboardItem>;
    expect(secondItem.types).not.toContain(WEASEL_CLIPBOARD_MIME_WEB);
    expect(secondItem.types).not.toContain(WEASEL_CLIPBOARD_MIME);
    // Retry drops every non-well-known type outright — only 'text/plain'
    // survives from the default flavor map.
    expect(secondItem.types).toEqual(['text/plain']);
  });

  it('(c) both write rejections do not throw; in-memory paste still works', async () => {
    const write = vi.fn().mockRejectedValue(new Error('nope'));
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    expect(() => act(() => { result.current.copy(); })).not.toThrow();
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
    act(() => { result.current.paste(); });
    expect(helpers.batches).toHaveLength(1);
  });

  it('(d) missing navigator.clipboard does not throw', () => {
    delete (navigator as unknown as { clipboard?: unknown }).clipboard;
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, { getSelection: () => [asNodeId('a')] }),
    );
    expect(() => act(() => { result.current.copy(); })).not.toThrow();
    expect(result.current.isEmpty()).toBe(false);
  });

  it('(e) produceFlavors override with a non-well-known MIME (image/svg+xml) succeeds first-attempt, arriving web-prefixed', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        produceFlavors: () => ({ 'image/svg+xml': '<svg/>' }),
      }),
    );
    act(() => { result.current.copy(); });
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    const item = write.mock.calls[0][0][0] as InstanceType<typeof FakeClipboardItem>;
    expect(item.types).toEqual(['web image/svg+xml']);
    expect(await blobText(item, 'web image/svg+xml')).toBe('<svg/>');
  });

  it('(e2) a flavor produced as a promise is written once it resolves, in the same write', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    let resolve!: (svg: string) => void;
    const svg = new Promise<string>((r) => { resolve = r; });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        produceFlavors: () => ({ 'image/svg+xml': svg, 'text/plain': 'now' }),
      }),
    );
    act(() => { result.current.copy(); });
    // The write is issued before the flavor settles, so it stays inside the gesture.
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    const item = write.mock.calls[0][0][0] as InstanceType<typeof FakeClipboardItem>;
    resolve('<svg/>');
    expect(await blobText(item, 'web image/svg+xml')).toBe('<svg/>');
    expect(await blobText(item, 'text/plain')).toBe('now');
  });

  it('(f) produceFlavors returning an empty object skips the write entirely', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        produceFlavors: () => ({}),
      }),
    );
    act(() => { result.current.copy(); });
    // Give the microtask/macrotask queue a chance to run; write must never fire.
    await new Promise((r) => setTimeout(r, 0));
    expect(write).not.toHaveBeenCalled();
  });

  it('(g) jsonReplacer reaches the default flavor builder', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const replacer = (key: string, value: unknown) => (key === 'x' ? 'REPLACED' : value);
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        jsonReplacer: replacer,
      }),
    );
    act(() => { result.current.copy(); });
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    const item = write.mock.calls[0][0][0] as InstanceType<typeof FakeClipboardItem>;
    const text = await blobText(item, 'text/plain');
    expect(text).toBe(buildWeaselClipboardText([{ id: 'a', x: 0, y: 0 }], replacer));
    expect(text).toContain('REPLACED');
  });

  it('(h) a throwing produceFlavors does not throw from copy(); write never called; in-memory paste still works', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    const helpers = makeAdapter();
    helpers.seed({ id: 'a', x: 0, y: 0 });
    const { result } = renderHook(() =>
      useClipboardOps(helpers.adapter, {
        getSelection: () => [asNodeId('a')],
        produceFlavors: () => { throw new Error('boom'); },
      }),
    );
    expect(() => act(() => { result.current.copy(); })).not.toThrow();
    // Give the microtask/macrotask queue a chance to run; write must never fire.
    await new Promise((r) => setTimeout(r, 0));
    expect(write).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('produceFlavors threw'), expect.any(Error));
    error.mockRestore();
    act(() => { result.current.paste(); });
    expect(helpers.batches).toHaveLength(1);
  });
});

describe('useClipboardOps — abandoned render', () => {
  it('pastes with the committed options, not ones from a render React threw away', () => {
    const h = makeAdapter();
    h.seed({ id: 'o1', x: 0, y: 0 });
    let api: ReturnType<typeof useClipboardOps> | undefined;
    function Probe({ label }: { label?: string }) {
      const r = useClipboardOps(h.adapter, { getSelection: () => h.getSelection().map(asNodeId), pasteLabel: label });
      if (label === 'A') api = r;
      return null;
    }
    renderThenAbandon('A', 'B', (label) => <Probe label={label} />);
    act(() => { api!.copy(); });
    act(() => { api!.paste(); });
    expect(h.batches.map((b) => b.label)).toEqual(['A']);
  });
});

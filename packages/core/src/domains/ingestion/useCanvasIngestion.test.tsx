import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { itemTypesFromDataTransfer, type ActionsRegistry } from '@weasel-js/routing';
import type { InsertAdapter } from 'core/adapters/types';
import { getContentHandlers, type ContentHandlerEntry } from './contentHandlers';
import { useCanvasIngestion, type CanvasIngestionOptions } from './useCanvasIngestion';
import { rootsTree } from 'core/adapters/testing/rootsTree';

type Adapter = InsertAdapter<{ id: string }>;

const pasting: Adapter = {
  ...rootsTree(),
  insertNode: () => {}, setSelection: () => {}, getSelection: () => [], commitPaste: () => [],
};
const { commitPaste: _commitPaste, ...notPasting } = pasting;

function registryStub(ran = true) {
  const trigger = vi.fn(() => ran);
  return { registry: { trigger } as unknown as ActionsRegistry, trigger };
}

function mount(opts: {
  adapter?: Adapter;
  registry?: ActionsRegistry | null;
  options?: CanvasIngestionOptions;
  presetHandlers?: readonly ContentHandlerEntry[];
} = {}) {
  const { adapter = pasting, registry = null, presetHandlers } = opts;
  return renderHook(
    ({ options }: { options?: CanvasIngestionOptions }) =>
      useCanvasIngestion(adapter, () => registry, options, presetHandlers),
    { initialProps: { options: opts.options } },
  );
}

const TEXT = { kind: 'string', mime: 'text/plain', text: 'hi' } as const;

describe('useCanvasIngestion: ingest', () => {
  it('hands nothing on, and reports false, while there is no registry', () => {
    const { result } = mount({ registry: null });
    expect(result.current.ingest([TEXT])).toBe(false);
  });

  it('answers false for an empty list without asking for the registry', () => {
    const getRegistry = vi.fn(() => null);
    const { result } = renderHook(() => useCanvasIngestion(pasting, getRegistry, undefined));
    expect(result.current.ingest([])).toBe(false);
    expect(getRegistry).not.toHaveBeenCalled();
  });

  it('triggers the ingest action with the items, turning a File into an item', () => {
    const { registry, trigger } = registryStub();
    const { result } = mount({ registry });
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    expect(result.current.ingest([file], { x: 3, y: 4 })).toBe(true);
    expect(trigger).toHaveBeenCalledWith('ingest', {
      items: [expect.objectContaining({ kind: 'file', file })], world: { x: 3, y: 4 },
    });
    result.current.ingest([TEXT]);
    expect(trigger).toHaveBeenLastCalledWith('ingest', { items: [TEXT] });
  });

  it('reports what the trigger reports', () => {
    const { result } = mount({ registry: registryStub(false).registry });
    expect(result.current.ingest([TEXT])).toBe(false);
  });

  it('keeps one ingest function across renders', () => {
    const { result, rerender } = mount({ options: {} });
    const first = result.current.ingest;
    rerender({ options: { clipboard: { enabled: false } } });
    expect(result.current.ingest).toBe(first);
  });
});

describe('useCanvasIngestion: clipboard', () => {
  it('is the adapter and the reviver', () => {
    const reviver = (_k: string, v: unknown) => v;
    const { result } = mount({ options: { clipboard: { reviver } } });
    expect(result.current.clipboard?.adapter).toBe(pasting);
    expect(result.current.clipboard?.reviver).toBe(reviver);
  });

  it('is absent when disabled, or when the adapter cannot commit a paste', () => {
    expect(mount({ options: { clipboard: { enabled: false } } }).result.current.clipboard).toBeUndefined();
    expect(mount({ adapter: notPasting }).result.current.clipboard).toBeUndefined();
  });

  it.each(['onOmitted', 'onPaste'] as const)('calls the latest %s without being rebuilt for it', (name) => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = mount({ options: { clipboard: { [name]: first } } });
    const ctx = result.current.clipboard!;
    rerender({ options: { clipboard: { [name]: second } } });
    expect(result.current.clipboard).toBe(ctx);
    if (name === 'onPaste') ctx.onPaste!([], []);
    else ctx.onOmitted!([]);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('useCanvasIngestion: handlers', () => {
  const entry = { id: 'app:x', match: 'application/x', handle: () => {} };
  const ids = (handlers: readonly { id: string }[]) => handlers.map((h) => h.id);

  // What presets bring, as `presets.ingest` brings the kit's and a text preset its own.
  const handler = (id: string): ContentHandlerEntry => ({ id, match: 'application/x', handle: () => {} });
  const PRESETS = [handler('kit:image'), handler('kit:svg'), handler('kit:weasel-json'), handler('text:x')];

  it('are the canvas’s own, then its presets’, and none goes in the page-wide registry', () => {
    const before = ids(getContentHandlers());
    const { result } = mount({ options: { handlers: [entry] }, presetHandlers: PRESETS });
    expect(ids(result.current.handlers)).toEqual(['app:x', 'kit:image', 'kit:svg', 'kit:weasel-json', 'text:x']);
    expect(ids(getContentHandlers())).toEqual(before);
  });

  it('kitHandlers false drops every kit handler a preset brings; omit drops the ids named', () => {
    expect(ids(mount({ options: { handlers: [entry], kitHandlers: false }, presetHandlers: PRESETS }).result.current.handlers))
      .toEqual(['app:x', 'text:x']);
    expect(ids(mount({ options: { kitHandlers: { omit: ['kit:svg'] } }, presetHandlers: PRESETS }).result.current.handlers))
      .toEqual(['kit:image', 'kit:weasel-json', 'text:x']);
  });

  it('warns once about an omit entry naming no kit handler the presets brought', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      mount({ options: { kitHandlers: { omit: ['kit:svg', 'kit:imag', 'text:x'] } }, presetHandlers: PRESETS });
      mount({ options: { kitHandlers: { omit: ['kit:imag'] } }, presetHandlers: PRESETS });
      const named = warn.mock.calls.map(([message]) => String(message));
      expect(named).toHaveLength(2);
      expect(named[0]).toContain("'kit:imag'");
      expect(named[1]).toContain("'text:x'");
    } finally {
      warn.mockRestore();
    }
  });

  it('keeps one list across renders while the omit list is the same', () => {
    const { result, rerender } = mount({ options: { kitHandlers: { omit: ['kit:svg'] } }, presetHandlers: PRESETS });
    const first = result.current.handlers;
    rerender({ options: { kitHandlers: { omit: ['kit:svg'] } } });
    expect(result.current.handlers).toBe(first);
  });

  it('admits the exact MIMEs its handlers name while mounted', () => {
    const own = { id: 'app:shape', match: 'application/x-app-shape', handle: () => {} };
    const drag = { items: [{ kind: 'string', type: own.match }], types: [own.match] } as unknown as DataTransfer;
    const { unmount } = mount({ options: { handlers: [own] } });
    expect(itemTypesFromDataTransfer(drag)).toEqual([{ pending: 'string', mime: own.match }]);
    unmount();
    expect(itemTypesFromDataTransfer(drag)).toEqual([]);
  });
});

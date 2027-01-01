import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  registerContentHandler,
  contentHandlerRegistry,
  getContentHandlers,
  runIngest,
  couldClaim,
  admitHandlerMimes,
  _resetContentHandlersForTests,
  type IngestCtx,
} from './contentHandlers';
import { itemTypesFromDataTransfer, type IngestItem } from '@weasel-js/routing';
import { render } from '@testing-library/react';
import { createElement, StrictMode, useEffect } from 'react';

const png: IngestItem = { kind: 'file', mime: 'image/png', file: new File(['x'], 'a.png', { type: 'image/png' }) };
const csv: IngestItem = { kind: 'file', mime: 'text/csv', file: new File(['x'], 'a.csv', { type: 'text/csv' }) };
const txt: IngestItem = { kind: 'string', mime: 'text/plain', text: 'hi' };

const ctx = { point: null } as unknown as IngestCtx;

function Registers() {
  useEffect(() => registerContentHandler({ id: 'app:csv', match: 'text/csv', handle: () => {} }), []);
  return null;
}

beforeEach(() => _resetContentHandlersForTests());
afterEach(() => vi.restoreAllMocks());

describe('registerContentHandler', () => {
  it('reflects handlers by id, the same entry registered again held until both registrations release', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const handle = vi.fn();
    const csvHandler = { id: 'app:csv', match: 'text/csv', handle };
    const offFirst = registerContentHandler(csvHandler);
    const offSecond = registerContentHandler(csvHandler);
    const [entry] = contentHandlerRegistry.entries();
    expect(entry!.key).toBe('app:csv');
    expect(entry!.value).toBe(csvHandler);
    expect(entry!.shadowed.map((r) => r.value)).toEqual([csvHandler]);
    expect(getContentHandlers()).toHaveLength(1);
    offSecond();
    expect(contentHandlerRegistry.get('app:csv')).toBe(csvHandler);
    offFirst();
    expect(contentHandlerRegistry.has('app:csv')).toBe(false);
  });

  it('retires a handler replaced from its registration notice', () => {
    const first = { id: 'reentrant', match: 'application/x-original', handle: () => {} };
    const second = { ...first, match: 'application/x-replacement' };
    let disposeSecond: (() => void) | undefined;
    const unsubscribe = contentHandlerRegistry.subscribe(() => {
      if (contentHandlerRegistry.get(first.id) === first) {
        disposeSecond = registerContentHandler(second, { replace: true });
      }
    });
    const disposeFirst = registerContentHandler(first);
    unsubscribe();
    expect(disposeSecond).toBeDefined();
    disposeSecond?.();
    expect(contentHandlerRegistry.has(first.id)).toBe(false);
    expect(itemTypesFromDataTransfer(dragOf(first.match, second.match))).toEqual([]);
    disposeFirst();
  });

  it('publishes removal after releasing the last MIME admission', () => {
    const mime = 'application/x-removal';
    const dispose = registerContentHandler({ id: 'removal', match: mime, handle: () => {} });
    const seen = vi.fn(() => itemTypesFromDataTransfer(dragOf(mime)));
    const unsubscribe = contentHandlerRegistry.subscribe(seen);
    dispose();
    unsubscribe();
    expect(seen).toHaveReturnedWith([]);
  });

  it('returns a disposer that removes the entry; double-call is safe', () => {
    const off = registerContentHandler({ id: 't', match: 'text/plain', handle: () => {} });
    expect(getContentHandlers().some((h) => h.id === 't')).toBe(true);
    off();
    expect(getContentHandlers().some((h) => h.id === 't')).toBe(false);
    // Register a second handler to verify the second off() doesn't remove it via a stale splice index.
    const off2 = registerContentHandler({ id: 'u', match: 'text/plain', handle: () => {} });
    off(); // second call — must be a no-op
    expect(getContentHandlers().some((h) => h.id === 'u')).toBe(true);
    off2();
  });

  it('an app handler under a kit id is silent: the kit\'s come by preset, never through the page registry', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerContentHandler({ id: 'kit:image', match: 'image/*', handle: () => {} });
    expect(warn).not.toHaveBeenCalled();
  });

  it('a component registering in an effect under StrictMode mounts without a clash', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { unmount } = render(createElement(StrictMode, null, createElement(Registers)));
    expect(contentHandlerRegistry.entries().map((e) => [e.key, e.shadowed.length])).toEqual([['app:csv', 0]]);
    expect(warn).not.toHaveBeenCalled();
    unmount();
  });
});

describe('registerContentHandler under a taken id', () => {
  it('throws for a different entry, and takes the place of the old one with replace', () => {
    const stale = { id: 'app:csv', match: 'text/csv', handle: () => {} };
    const fresh = { id: 'app:csv', match: 'text/csv', handle: () => {} };
    const offStale = registerContentHandler(stale);
    registerContentHandler(stale)();
    expect(() => registerContentHandler(fresh)).toThrow(/content handler "app:csv" is already registered with a different value/);
    const offFresh = registerContentHandler(fresh, { replace: true });
    expect(getContentHandlers()).toEqual([fresh]);
    offStale();
    expect(getContentHandlers()).toEqual([fresh]);
    offFresh();
    expect(getContentHandlers()).toEqual([]);
  });
});

describe('runIngest', () => {
  it('partitions items across handlers by priority; first match takes its items', async () => {
    const img = vi.fn();
    const rest = vi.fn();
    registerContentHandler({ id: 'img', match: 'image/*', priority: 10, handle: img });
    registerContentHandler({ id: 'any', match: () => true, priority: 0, handle: rest });
    await runIngest([png, csv, txt], ctx);
    expect(img).toHaveBeenCalledWith([png], ctx);
    expect(rest).toHaveBeenCalledWith([csv, txt], ctx);
  });

  it('supports string[] and predicate match forms', async () => {
    const h = vi.fn();
    registerContentHandler({ id: 'multi', match: ['text/csv', 'text/plain'], handle: h });
    await runIngest([png, csv, txt], ctx);
    expect(h).toHaveBeenCalledWith([csv, txt], ctx);
  });

  it('a throwing handler warns and does not block others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ok = vi.fn();
    registerContentHandler({ id: 'boom', match: 'image/*', priority: 10, handle: () => { throw new Error('x'); } });
    registerContentHandler({ id: 'ok', match: 'text/plain', handle: ok });
    await runIngest([png, txt], ctx);
    expect(ok).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it('a rejecting async handler warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerContentHandler({ id: 'rej', match: 'image/*', handle: async () => { throw new Error('x'); } });
    await runIngest([png], ctx);
    expect(warn).toHaveBeenCalled();
  });

  it('unmatched items are silently ignored (dwarn is debug-gated)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await runIngest([txt], ctx); // no handlers registered
    expect(warn).not.toHaveBeenCalled();
  });

  it('same-priority handlers keep registration order', async () => {
    const first = vi.fn();
    const second = vi.fn();
    registerContentHandler({ id: 'first', match: 'image/*', handle: first });
    registerContentHandler({ id: 'second', match: 'image/*', handle: second });
    await runIngest([png], ctx);
    expect(first).toHaveBeenCalledWith([png], ctx);
    expect(second).not.toHaveBeenCalled();
  });

  it('a throwing match predicate warns and treats item as non-match; later handler still receives it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ok = vi.fn();
    registerContentHandler({
      id: 'boom-pred',
      priority: 10,
      match: () => { throw new Error('predicate exploded'); },
      handle: vi.fn(),
    });
    registerContentHandler({ id: 'fallback', priority: 0, match: 'image/*', handle: ok });
    await runIngest([png], ctx);
    expect(ok).toHaveBeenCalledWith([png], ctx);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"boom-pred" match predicate threw'),
      expect.any(Error),
    );
  });

  it('`handlers` routes through that list and leaves the registry out', async () => {
    const registered = vi.fn();
    const low = vi.fn();
    const high = vi.fn();
    registerContentHandler({ id: 'registered', match: () => true, priority: 100, handle: registered });
    await runIngest([png, txt], ctx, {
      handlers: [
        { id: 'low', match: () => true, priority: 0, handle: low },
        { id: 'high', match: 'text/plain', priority: 5, handle: high },
      ],
    });
    expect(registered).not.toHaveBeenCalled();
    expect(high).toHaveBeenCalledWith([txt], ctx);
    expect(low).toHaveBeenCalledWith([png], ctx);
  });

  it('handlers run concurrently (deadlocks under sequential execution)', async () => {
    // Handler A awaits a deferred that handler B resolves synchronously on its
    // own items. If handlers ran sequentially A would never get its resolution.
    let resolveDeferred!: () => void;
    const deferred = new Promise<void>((res) => { resolveDeferred = res; });

    registerContentHandler({
      id: 'waiter',
      priority: 10,
      match: 'image/*',
      handle: async () => { await deferred; },
    });
    registerContentHandler({
      id: 'resolver',
      priority: 0,
      match: 'text/plain',
      handle: () => { resolveDeferred(); },
    });

    // Under concurrent execution this completes; under sequential it times out.
    await runIngest([png, txt], ctx);
  });
});

describe('a registered handler\'s own MIME', () => {
  const dragOf = (...types: string[]) => ({
    items: types.map((type) => ({ kind: 'string', type })),
    types,
  }) as unknown as DataTransfer;

  it('is kept on a drop while the handler is registered', () => {
    const off = registerContentHandler({
      id: 'app:stencil', match: (it) => it.mime === 'application/x-app-stencil', types: ['application/x-app-stencil'], handle: () => {},
    });
    expect(itemTypesFromDataTransfer(dragOf('application/x-app-stencil'))).toEqual([{ pending: 'string', mime: 'application/x-app-stencil' }]);
    off();
    expect(itemTypesFromDataTransfer(dragOf('application/x-app-stencil'))).toEqual([]);
  });

  it('is read from a glob-free string match too, and released by the test reset', () => {
    registerContentHandler({ id: 'app:csv', match: ['text/csv', 'image/*'], handle: () => {} });
    expect(itemTypesFromDataTransfer(dragOf('text/csv'))).toEqual([{ pending: 'string', mime: 'text/csv' }]);
    _resetContentHandlersForTests();
    expect(itemTypesFromDataTransfer(dragOf('text/csv'))).toEqual([]);
  });

  it('is released when a replacement under the same id takes the handler\'s place', () => {
    registerContentHandler({ id: 'app:clip', match: 'application/x-app-old', handle: () => {} });
    const off = registerContentHandler({ id: 'app:clip', match: 'application/x-app-new', handle: () => {} }, { replace: true });
    expect(itemTypesFromDataTransfer(dragOf('application/x-app-old'))).toEqual([]);
    expect(itemTypesFromDataTransfer(dragOf('application/x-app-new'))).toEqual([{ pending: 'string', mime: 'application/x-app-new' }]);
    off();
    expect(itemTypesFromDataTransfer(dragOf('application/x-app-new'))).toEqual([]);
  });

  it('admits no glob and no application/octet-stream', () => {
    const off = registerContentHandler({
      id: 'app:any', match: () => true, types: ['image/*', 'application/octet-stream', '*/*'], handle: () => {},
    });
    expect(itemTypesFromDataTransfer(dragOf('image/png', 'application/octet-stream'))).toEqual([]);
    off();
  });
});

describe('a handler naming a MIME with parameters', () => {
  it('is refused at registration, since items are matched on the bare type', () => {
    const entry = { id: 'app:csv', match: 'text/csv;charset=utf-8', handle: () => {} };
    expect(() => registerContentHandler(entry)).toThrow(/MIME parameters are stripped on arrival/);
    expect(() => admitHandlerMimes([{ ...entry, match: () => true, types: ['text/csv; header=present'] }])).toThrow(/parameters/);
    expect(getContentHandlers()).toEqual([]);
  });

  it('matches an item still carrying parameters by its bare type', async () => {
    const handle = vi.fn();
    registerContentHandler({ id: 'app:csv', match: 'text/csv', handle });
    const typed: IngestItem = { kind: 'string', mime: 'text/csv;charset=utf-8', text: 'a,b' };
    await runIngest([typed], ctx);
    expect(handle).toHaveBeenCalledWith([typed], ctx);
  });
});

describe('couldClaim', () => {
  it('refuses a drag of unknown MIME when no handler is there to take it', () => {
    const hovering = [{ mime: '*/*' } as IngestItem];
    expect(couldClaim(hovering, [])).toBe(false);
    expect(couldClaim(hovering, [{ id: 'app:csv', match: 'text/csv', handle: () => {} }])).toBe(true);
  });
});

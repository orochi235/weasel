import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ingestAction } from './ingest';
import { MOVE_NODES_REQUIRES, registerContentHandler } from '@weasel-js/core';
import { _resetContentHandlersForTests } from '@weasel-js/core/test-seams';
import type { IngestItem } from '@weasel-js/routing';

const png: IngestItem = { kind: 'file', mime: 'image/png', file: new File(['x'], 'a.png', { type: 'image/png' }) };

function deps() {
  return {
    scene: {} as never,
    operands: {} as never,
    insert: { commit: vi.fn() },
    applyOps: vi.fn(),
    ingestion: { viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }) },
  };
}

function runIngestAction(d: unknown, params?: Record<string, unknown>) {
  if (ingestAction.invoker?.timing !== 'immediate') throw new Error('expected immediate invoker');
  ingestAction.invoker.run(d as never, params);
}

beforeEach(() => _resetContentHandlersForTests());

describe('ingestAction', () => {
  it('checks materialized items with the same arrival context as landing', async () => {
    const d = deps();
    const world = { x: 10, y: 20 };
    const handle = vi.fn();
    registerContentHandler({
      id: 'contextual', types: ['image/*'], handle,
      match: (item, ctx) => ctx?.scene === d.scene && ctx?.point?.x === world.x && ctx.items?.includes(item) === true,
    });
    expect(ingestAction.enabled?.(d as never, world, { items: [png] })).toBe(true);
    runIngestAction(d, { items: [png], world });
    await vi.waitFor(() => expect(handle).toHaveBeenCalledOnce());
  });

  it('routes params.items through the handler registry with a point', async () => {
    const handle = vi.fn();
    registerContentHandler({ id: 't', match: 'image/*', handle });
    runIngestAction(deps(), { items: [png], world: { x: 10, y: 20 } });
    await vi.waitFor(() => expect(handle).toHaveBeenCalled());
    const [items, ctx] = handle.mock.calls[0];
    expect(items).toEqual([png]);
    expect(ctx.point).toEqual({ x: 10, y: 20 });
  });

  it('point is null when the event carried none (paste)', async () => {
    const handle = vi.fn();
    registerContentHandler({ id: 't', match: 'image/*', handle });
    runIngestAction(deps(), { items: [png] });
    await vi.waitFor(() => expect(handle).toHaveBeenCalled());
    expect(handle.mock.calls[0][1].point).toBeNull();
  });

  it('ctx.viewportWorldRect and resolveSrc read through the ingestion dep', async () => {
    const handle = vi.fn();
    registerContentHandler({ id: 't', match: 'image/*', handle });
    const resolveSrc = async () => 'x';
    const d = deps();
    (d.ingestion as Record<string, unknown>).resolveSrc = resolveSrc;
    runIngestAction(d, { items: [png] });
    await vi.waitFor(() => expect(handle).toHaveBeenCalled());
    const ctx = handle.mock.calls[0][1];
    expect(ctx.viewportWorldRect()).toEqual({ x: 0, y: 0, width: 800, height: 600 });
    expect(ctx.resolveSrc).toBe(resolveSrc);
  });

  it('declares every dep moveNodes reads, so a handler can move what it inserts', () => {
    for (const name of MOVE_NODES_REQUIRES) expect(ingestAction.requires).toContain(name);
  });

  it('declares the snap dep and hands it to handlers as ctx.snap', async () => {
    expect(ingestAction.requires).toContain('snap');
    const handle = vi.fn();
    registerContentHandler({ id: 't', match: 'image/*', handle });
    const snap = { begin: vi.fn() };
    runIngestAction({ ...deps(), snap }, { items: [png], world: { x: 10, y: 20 } });
    await vi.waitFor(() => expect(handle).toHaveBeenCalled());
    expect(handle.mock.calls[0][1].snap).toBe(snap);
  });

  it('no-ops without items or without the ingestion dep', () => {
    expect(() => runIngestAction(deps(), undefined)).not.toThrow();
    expect(() => runIngestAction({}, { items: [png] })).not.toThrow();
  });

  it('defaultBinding: drop + paste, both with all-optional modifiers', () => {
    const bindings = (ingestAction.defaultBinding as Array<{ spec: { kind: string; mods?: Record<string, string> } }>)
      .map((b) => b.spec);
    const kinds = bindings.map((b) => b.kind).sort();
    expect(kinds).toEqual(['drop', 'paste']);
    for (const b of bindings) {
      expect(b.mods).toEqual({ alt: 'optional', ctrl: 'optional', meta: 'optional', shift: 'optional' });
    }
  });
});

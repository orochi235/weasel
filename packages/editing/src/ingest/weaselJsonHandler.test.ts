import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { kitWeaselJsonHandler } from './weaselJsonHandler';
import { kitSvgHandler, __setSvgMeasureForTests, _resetSvgHandlerSeamsForTests } from './svgHandler';
import { kitImageHandler, __setFileToDataUriForTests, _resetImageHandlerSeamsForTests } from './imageHandler';
import { createScene, registerContentHandler, runIngest, type IngestCtx } from '@weasel-js/core';
import { _resetContentHandlersForTests, rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';
import { waitFor } from '@testing-library/react';
import { ingestFromEvent } from '../actions/edit/ingest';
import type { IngestItem } from '@weasel-js/routing';
import { WEASEL_CLIPBOARD_MIME, WEASEL_CLIPBOARD_MIME_WEB, buildWeaselClipboardText, embedWeaselMetadataInSvg } from '../clipboard';

const NODES = [
  { id: 'a', parent: null, pose: { x: 1, y: 2 }, data: { fill: '#f00' } },
  { id: 'b', parent: 'a', pose: { x: 0, y: 0 }, data: {} },
];

const stringItem = (text: string, mime = WEASEL_CLIPBOARD_MIME): IngestItem =>
  ({ kind: 'string', mime, text });

const matches = (item: IngestItem): boolean =>
  (kitWeaselJsonHandler.match as (item: IngestItem) => boolean)(item);

/** Stub `InsertAdapter` whose commitPaste mints `paste-N` ids. */
function stubAdapter() {
  return {
    ...rootsTree(),
    insertNode: vi.fn(),
    setSelection: vi.fn(),
    getSelection: () => [],
    getPasteOffset: vi.fn(() => ({ dx: 12, dy: 12 })),
    commitPaste: vi.fn((
      clipboard: { items: unknown[] },
      _offset?: { dx: number; dy: number },
      _ctx?: { dropPoint?: { x: number; y: number } },
    ) => clipboard.items.map((n, i) => ({ ...(n as object), id: `paste-${i}` }))),
  };
}

type TestCtx = IngestCtx & {
  applyOps: Mock;
  operands: { get: Mock; set: Mock };
};

function ctx(overrides: Partial<IngestCtx> = {}): TestCtx {
  return {
    point: null,
    viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    insert: { commit: vi.fn() },
    applyOps: vi.fn(),
    scene: {} as never,
    operands: { get: vi.fn(() => ['old']), set: vi.fn() },
    deps: {},
    ...overrides,
  } as never;
}

beforeEach(() => {
  _resetContentHandlersForTests();
});

describe('kitWeaselJsonHandler.match', () => {
  it('matches the custom MIME', () => {
    expect(matches(stringItem('anything', WEASEL_CLIPBOARD_MIME))).toBe(true);
  });

  it('matches the web-prefixed Chromium spelling', () => {
    expect(matches(stringItem('anything', WEASEL_CLIPBOARD_MIME_WEB))).toBe(true);
  });

  it('matches text/plain carrying a sniffable weasel payload', () => {
    expect(matches(stringItem(buildWeaselClipboardText(NODES), 'text/plain'))).toBe(true);
  });

  it('declines non-string items even when they carry the custom MIME', () => {
    const file = new File(['x'], 'x.json', { type: WEASEL_CLIPBOARD_MIME });
    expect(matches({ kind: 'file', mime: WEASEL_CLIPBOARD_MIME, file })).toBe(false);
    expect(matches({ kind: 'file', mime: WEASEL_CLIPBOARD_MIME_WEB, file })).toBe(false);
  });

  it('declines non-weasel text/plain', () => {
    expect(matches(stringItem('just some prose', 'text/plain'))).toBe(false);
    expect(matches(stringItem('{"nodes":[]}', 'text/plain'))).toBe(false);
    expect(matches(stringItem('{"weaselClipboard":2,"nodes":[]}', 'text/plain'))).toBe(false);
  });

  it('sits above the other kit handlers and below consumer default 0', () => {
    expect(kitWeaselJsonHandler.priority).toBe(-50);
    expect(kitWeaselJsonHandler.priority!).toBeGreaterThan(kitSvgHandler.priority!);
    expect(kitWeaselJsonHandler.priority!).toBeGreaterThan(kitImageHandler.priority!);
    expect(kitWeaselJsonHandler.priority!).toBeLessThan(0);
  });
});

describe('kitWeaselJsonHandler.handle — paste', () => {
  it('tells ctx.clipboard.onPaste what each paste made and left out, after it is applied', async () => {
    const adapter = stubAdapter();
    const omission = { id: 'b', reason: 'dependency-not-copied', missing: ['z'] };
    adapter.commitPaste.mockImplementationOnce((clipboard, _offset, pasteCtx) => {
      (pasteCtx as { onOmit?: (o: unknown) => void } | undefined)?.onOmit?.(omission);
      return [{ ...(clipboard.items[0] as object), id: 'paste-0' }];
    });
    const onPaste = vi.fn();
    const c = ctx({ clipboard: { adapter, onPaste } });
    const text = buildWeaselClipboardText(NODES);
    await kitWeaselJsonHandler.handle([stringItem(text)], c);
    await kitWeaselJsonHandler.handle([stringItem(text)], c);
    expect(onPaste.mock.calls).toEqual([[['paste-0'], [omission]], [['paste-0', 'paste-1'], []]]);
    expect(c.applyOps.mock.invocationCallOrder[0]).toBeLessThan(onPaste.mock.invocationCallOrder[0]);
  });

  it('tells ctx.clipboard.onOmitted what the paste left out', async () => {
    const adapter = stubAdapter();
    adapter.commitPaste.mockImplementation((clipboard, _offset, pasteCtx) => {
      (pasteCtx as { onOmit?: (o: unknown) => void } | undefined)
        ?.onOmit?.({ id: 'b', reason: 'dependency-not-copied', missing: ['z'] });
      return [{ ...(clipboard.items[0] as object), id: 'paste-0' }];
    });
    const onOmitted = vi.fn();
    const c = ctx({ clipboard: { adapter, onOmitted } });
    await kitWeaselJsonHandler.handle([stringItem(buildWeaselClipboardText(NODES))], c);
    expect(onOmitted).toHaveBeenCalledWith([{ id: 'b', reason: 'dependency-not-copied', missing: ['z'] }]);
  });

  it('steps a run of pastes of one payload on from the last, as the in-memory paste does', async () => {
    const made = new Map<string, { id: string; pose: { x: number; y: number } }>();
    let n = 0;
    const adapter = {
      ...stubAdapter(),
      commitPaste: vi.fn((clipboard: { items: unknown[] }, offset?: { dx: number; dy: number }) =>
        clipboard.items.map((raw) => {
          const node = raw as { pose: { x: number; y: number } };
          const out = { ...(raw as object), id: `p${n++}`, pose: { x: node.pose.x + (offset?.dx ?? 0), y: node.pose.y + (offset?.dy ?? 0) } };
          made.set(out.id, out);
          return out;
        })),
      snapshotSelection: (ids: string[]) => ({ items: ids.map((id) => made.get(id)!) }),
    };
    const c = ctx({ clipboard: { adapter } });
    const text = buildWeaselClipboardText([NODES[0]]);
    for (let i = 0; i < 3; i++) await kitWeaselJsonHandler.handle([stringItem(text)], c);
    const xs = c.applyOps.mock.calls.map(([ops]) => ops[0].args.node.pose.x);
    expect(xs).toEqual([13, 25, 37]);
  });

  it('steps on from the world-space snapshot once a lagging adapter holds the last paste', async () => {
    // A page at x=100: a node lands at page-local x, and the adapter answers its world x only once flushed.
    const PAGE_X = 100;
    const made = new Map<string, { id: string; pose: { x: number; y: number } }>();
    let flushed = false;
    let n = 0;
    const adapter = {
      ...stubAdapter(),
      commitPaste: vi.fn((clipboard: { items: unknown[] }, offset?: { dx: number; dy: number }) =>
        clipboard.items.map((raw) => {
          const node = raw as { pose: { x: number; y: number } };
          const out = { ...(raw as object), id: `p${n++}`, pose: { x: node.pose.x + (offset?.dx ?? 0) - PAGE_X, y: node.pose.y } };
          made.set(out.id, out);
          return out;
        })),
      snapshotSelection: (ids: string[]) => ({
        items: flushed ? ids.map((id) => { const m = made.get(id)!; return { ...m, pose: { ...m.pose, x: m.pose.x + PAGE_X } }; }) : [],
      }),
    };
    const c = ctx({ clipboard: { adapter } });
    const text = buildWeaselClipboardText([{ ...NODES[0], pose: { x: 101, y: 2 } }]);
    await kitWeaselJsonHandler.handle([stringItem(text)], c);
    flushed = true;
    await kitWeaselJsonHandler.handle([stringItem(text)], c);
    const xs = c.applyOps.mock.calls.map(([ops]) => ops[0].args.node.pose.x + PAGE_X);
    expect(xs).toEqual([113, 125]);
  });

  it('keeps a paste run where it was across a drop of the same payload', async () => {
    const made = new Map<string, { id: string; pose: { x: number; y: number } }>();
    let n = 0;
    const adapter = {
      ...stubAdapter(),
      commitPaste: vi.fn((clipboard: { items: unknown[] }, offset?: { dx: number; dy: number }, pctx?: { dropPoint?: { x: number; y: number } }) =>
        clipboard.items.map((raw) => {
          const node = raw as { pose: { x: number; y: number } };
          const pose = pctx?.dropPoint ?? { x: node.pose.x + (offset?.dx ?? 0), y: node.pose.y + (offset?.dy ?? 0) };
          const out = { ...(raw as object), id: `p${n++}`, pose };
          made.set(out.id, out);
          return out;
        })),
      snapshotSelection: (ids: string[]) => ({ items: ids.map((id) => made.get(id)!) }),
    };
    const text = buildWeaselClipboardText([NODES[0]]);
    const paste = ctx({ clipboard: { adapter } });
    await kitWeaselJsonHandler.handle([stringItem(text)], paste);
    await kitWeaselJsonHandler.handle([stringItem(text)], ctx({ clipboard: { adapter }, point: { x: 500, y: 500 } }));
    await kitWeaselJsonHandler.handle([stringItem(text)], paste);
    const xs = paste.applyOps.mock.calls.map(([ops]) => ops[0].args.node.pose.x);
    expect(xs).toEqual([13, 25]);
  });

  it('pastes the first flavor holding a usable copy when an earlier one is unusable', async () => {
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter } });
    await kitWeaselJsonHandler.handle([
      stringItem('', WEASEL_CLIPBOARD_MIME),
      stringItem(buildWeaselClipboardText(NODES), 'text/plain'),
    ], c);
    expect(adapter.commitPaste).toHaveBeenCalledTimes(1);
    expect(c.applyOps).toHaveBeenCalledTimes(1);
  });

  it('lands a drop at its point: ctx.point is threaded to commitPaste as dropPoint', async () => {
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter }, point: { x: 300, y: 200 } });
    await kitWeaselJsonHandler.handle([stringItem(buildWeaselClipboardText(NODES))], c);
    expect(adapter.commitPaste.mock.calls[0][2]).toEqual({ dropPoint: { x: 300, y: 200 } });
  });

  it('commits the paste through ctx.clipboard.adapter and applies insert + selection ops', async () => {
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter } });
    await kitWeaselJsonHandler.handle([stringItem(buildWeaselClipboardText(NODES))], c);

    expect(adapter.commitPaste).toHaveBeenCalledTimes(1);
    // ctx.point is null for paste — no dropPoint ctx is threaded (the shared
    // materializePaste always passes the ctx slot, undefined when absent).
    expect(adapter.commitPaste).toHaveBeenCalledWith({ items: NODES }, { dx: 12, dy: 12 }, undefined);
    expect(adapter.commitPaste.mock.calls[0][2]).toBeUndefined();

    expect(c.applyOps).toHaveBeenCalledTimes(1);
    const [ops, label] = c.applyOps.mock.calls[0];
    expect(label).toBe('Paste');
    expect(ops).toHaveLength(3);
    expect(ops[0].name).toBe('insert');
    expect(ops[0].args.node.id).toBe('paste-0');
    expect(ops[1].name).toBe('insert');
    expect(ops[1].args.node.id).toBe('paste-1');
    expect(ops[2].name).toBe('setSelection');
    expect(ops[2].args).toMatchObject({ from: ['old'], to: ['paste-0', 'paste-1'] });

    expect(c.operands.set).not.toHaveBeenCalled();
  });

  it('writes selection once through the event ingestion fallback', async () => {
    const scene = createScene({ systemLayers: [{ id: 'main' }] });
    const set = vi.fn();
    const adapter = stubAdapter();
    const pose = { x: 1, y: 2, width: 10, height: 10 };
    const items = [stringItem(buildWeaselClipboardText([{ id: 'original', kind: 'mark', layer: 'main', pose, data: {} }]))];
    const viewportWorldRect = () => ({ x: 0, y: 0, width: 100, height: 100 });
    ingestFromEvent({
      scene, operands: { get: () => [], set }, insert: { commit: vi.fn() },
      ingestion: { viewportWorldRect, clipboard: { adapter } },
    }, { items }, { handlers: [kitWeaselJsonHandler] });
    await waitFor(() => expect(scene.roots).toEqual(['paste-0']));
    expect(set.mock.calls).toEqual([[['paste-0']]]);
  });

  it('falls back to a zero offset when the adapter has no getPasteOffset', async () => {
    const adapter = stubAdapter();
    (adapter as { getPasteOffset?: unknown }).getPasteOffset = undefined;
    const c = ctx({ clipboard: { adapter } });
    await kitWeaselJsonHandler.handle([stringItem(buildWeaselClipboardText(NODES))], c);
    expect(adapter.commitPaste).toHaveBeenCalledWith({ items: NODES }, { dx: 0, dy: 0 }, undefined);
  });

  it('threads ctx.clipboard.reviver into the payload parse', async () => {
    const adapter = stubAdapter();
    const reviver = (_k: string, v: unknown) =>
      v && typeof v === 'object' && '$f32' in (v as object)
        ? new Float32Array((v as { $f32: number[] }).$f32) : v;
    const c = ctx({ clipboard: { adapter, reviver } });
    const text = buildWeaselClipboardText([{ id: 'a', buf: { $f32: [1, 2] } }]);
    await kitWeaselJsonHandler.handle([stringItem(text)], c);
    const snapshot = adapter.commitPaste.mock.calls[0][0] as { items: Array<{ buf: unknown }> };
    expect(snapshot.items[0].buf).toBeInstanceOf(Float32Array);
  });

  it('does nothing when commitPaste creates no nodes', async () => {
    const adapter = stubAdapter();
    adapter.commitPaste.mockReturnValue([]);
    const c = ctx({ clipboard: { adapter } });
    await kitWeaselJsonHandler.handle([stringItem(buildWeaselClipboardText(NODES))], c);
    expect(c.applyOps).not.toHaveBeenCalled();
    expect(c.operands.set).not.toHaveBeenCalled();
  });
});

describe('kitWeaselJsonHandler — declines', () => {
  it('declines a corrupt payload on the custom MIME without acting', async () => {
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter } });
    await kitWeaselJsonHandler.handle([stringItem('{"weaselClipboard":1}')], c);
    expect(adapter.commitPaste).not.toHaveBeenCalled();
    expect(c.applyOps).not.toHaveBeenCalled();
    expect(c.operands.set).not.toHaveBeenCalled();
  });

  it('declines when ctx.clipboard is absent', async () => {
    const c = ctx();
    await kitWeaselJsonHandler.handle([stringItem(buildWeaselClipboardText(NODES))], c);
    expect(c.applyOps).not.toHaveBeenCalled();
    expect(c.operands.set).not.toHaveBeenCalled();
  });
});

// ─── SVG-with-embedded-metadata flavor (draw→draw DOM paste fidelity) ───────
// Chromium's DOM paste event carries ONLY text/plain; draw puts SVG there
// with the weasel JSON embedded in <metadata> so nothing is lost in transit.

const PLAIN_SVG = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
const LABELED_NODES = [
  { id: 'a', parent: null, pose: { x: 1, y: 2, width: 10, height: 10 }, data: { fill: '#f00', label: 'my label' } },
];
const metadataSvg = (nodes: unknown[] = LABELED_NODES): string =>
  embedWeaselMetadataInSvg(PLAIN_SVG, buildWeaselClipboardText(nodes));

describe('kitWeaselJsonHandler — SVG with embedded weasel metadata', () => {
  beforeEach(() => {
    _resetSvgHandlerSeamsForTests();
    _resetImageHandlerSeamsForTests();
    __setSvgMeasureForTests(async () => ({ width: 400, height: 300 }));
    __setFileToDataUriForTests(async (f) => `data:${f.type};base64,${f.name}`);
  });

  it('matches text/plain SVG carrying weasel metadata', () => {
    expect(matches(stringItem(metadataSvg(), 'text/plain'))).toBe(true);
  });

  it('does NOT match plain external SVG (no metadata)', () => {
    expect(matches(stringItem(PLAIN_SVG, 'text/plain'))).toBe(false);
  });

  it('matches a payload whose marker key is written with a JSON escape, as text and embedded in SVG', () => {
    const escaped = '{"\\u0077easelClipboard":1,"nodes":[]}';
    expect(matches(stringItem(escaped, 'text/plain'))).toBe(true);
    expect(matches(stringItem(embedWeaselMetadataInSvg(PLAIN_SVG, escaped), 'text/plain'))).toBe(true);
  });

  it('does NOT match SVG with non-weasel metadata', () => {
    const svg = '<svg xmlns="x"><metadata><rdf:RDF>dc</rdf:RDF></metadata><rect/></svg>';
    expect(matches(stringItem(svg, 'text/plain'))).toBe(false);
  });

  it.each(['text/plain', 'image/svg+xml', 'web image/svg+xml'])('pastes the embedded payload from %s with full fidelity', async (mime) => {
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter } });
    await runIngest([stringItem(metadataSvg(), mime)], c, { handlers: [kitWeaselJsonHandler] });

    expect(adapter.commitPaste).toHaveBeenCalledTimes(1);
    const snapshot = adapter.commitPaste.mock.calls[0][0] as { items: typeof LABELED_NODES };
    expect(snapshot.items).toEqual(LABELED_NODES);
    expect(snapshot.items[0].data.label).toBe('my label');

    const [ops] = c.applyOps.mock.calls[0];
    expect(ops[0].name).toBe('insert');
    expect(ops[0].args.node.data.label).toBe('my label');
  });

  it('plain external SVG still ingests via kit:svg, untouched by the weasel handler', async () => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter }, point: { x: 0, y: 0 } });
    await runIngest([stringItem(PLAIN_SVG, 'text/plain')], c);
    expect(c.applyOps).not.toHaveBeenCalled();
    expect(adapter.commitPaste).not.toHaveBeenCalled();
    expect((c.insert.commit as Mock)).toHaveBeenCalledTimes(1); // svg image embed
  });

  it('SVG with non-weasel metadata falls through to kit:svg', async () => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter }, point: { x: 0, y: 0 } });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><metadata><rdf:RDF>dc</rdf:RDF></metadata><rect/></svg>';
    await runIngest([stringItem(svg, 'text/plain')], c);
    expect(c.applyOps).not.toHaveBeenCalled();
    expect((c.insert.commit as Mock)).toHaveBeenCalledTimes(1);
  });

  it('does NOT double-paste when the flavor set is custom-MIME + metadata-bearing SVG text', async () => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    const adapter = stubAdapter();
    const c = ctx({ clipboard: { adapter }, point: { x: 0, y: 0 } });
    await runIngest([
      stringItem(buildWeaselClipboardText(LABELED_NODES), WEASEL_CLIPBOARD_MIME),
      stringItem(metadataSvg(), 'text/plain'),
    ], c);
    expect(c.applyOps).toHaveBeenCalledTimes(1); // ONE paste
    expect((c.insert.commit as Mock)).not.toHaveBeenCalled(); // svg fallback declined
  });
});

describe('kitWeaselJsonHandler — a canvas that cannot paste', () => {
  beforeEach(() => {
    _resetSvgHandlerSeamsForTests();
    __setSvgMeasureForTests(async () => ({ width: 400, height: 300 }));
    __setFileToDataUriForTests(async (f) => `data:${f.type};base64,${f.name}`);
  });

  const { commitPaste: _omit, ...noPaste } = stubAdapter();
  it.each([
    ['the clipboard is disabled', {}],
    ['the adapter lacks commitPaste', { clipboard: { adapter: noPaste } }],
  ])('places an SVG carrying a copy as a picture when %s', async (_why, extra) => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    for (const items of [
      [stringItem(metadataSvg(), 'text/plain')],
      [stringItem(buildWeaselClipboardText(LABELED_NODES), WEASEL_CLIPBOARD_MIME), stringItem(metadataSvg(), 'text/plain')],
    ]) {
      const c = ctx({ point: { x: 0, y: 0 }, ...extra } as Partial<IngestCtx>);
      await runIngest(items, c);
      expect(c.applyOps).not.toHaveBeenCalled();
      expect((c.insert.commit as Mock)).toHaveBeenCalledTimes(1);
    }
  });

  it('still claims the raw JSON flavor and lands nothing', async () => {
    const lower = vi.fn();
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler({ id: 'test:text', match: 'text/plain', priority: -200, handle: lower });
    const c = ctx({ point: { x: 0, y: 0 } });
    await runIngest([stringItem(buildWeaselClipboardText(NODES), 'text/plain')], c);
    expect(lower).not.toHaveBeenCalled();
    expect(c.applyOps).not.toHaveBeenCalled();
  });
});

describe('kitWeaselJsonHandler — a weasel copy that pastes nothing', () => {
  it.each([
    ['commitPaste makes nothing', buildWeaselClipboardText(NODES), true],
    ['the payload is unusable', '{"weaselClipboard":1}', false],
  ])('keeps kit:svg from pasting the same copy as an image when %s', async (_why, text, makesNothing) => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    const adapter = stubAdapter();
    if (makesNothing) adapter.commitPaste.mockReturnValue([]);
    const c = ctx({ clipboard: { adapter }, point: { x: 0, y: 0 } });
    await runIngest([stringItem(text, WEASEL_CLIPBOARD_MIME), stringItem(PLAIN_SVG, 'text/plain')], c);
    expect(c.applyOps).not.toHaveBeenCalled();
    expect((c.insert.commit as Mock)).not.toHaveBeenCalled();
  });
});

describe('kitWeaselJsonHandler — runIngest consumption semantics', () => {
  it('non-weasel text/plain stays available to a lower-priority handler', async () => {
    const spy = vi.fn();
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler({ id: 'test:text', match: 'text/plain', priority: -200, handle: spy });
    const c = ctx({ clipboard: { adapter: stubAdapter() } });
    const item = stringItem('just some prose', 'text/plain');
    await runIngest([item], c);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toEqual([item]);
    expect(c.applyOps).not.toHaveBeenCalled();
  });

  it('consumes a weasel text/plain payload so lower handlers never double-ingest it', async () => {
    const spy = vi.fn();
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler({ id: 'test:text', match: 'text/plain', priority: -200, handle: spy });
    const c = ctx({ clipboard: { adapter: stubAdapter() } });
    await runIngest([stringItem(buildWeaselClipboardText(NODES), 'text/plain')], c);
    expect(spy).not.toHaveBeenCalled();
    expect(c.applyOps).toHaveBeenCalledTimes(1);
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  kitSvgHandler,
  isSvgFileItem,
  sniffSvgText,
  __setSvgMeasureForTests,
  _resetSvgHandlerSeamsForTests,
} from './svgHandler';
import {
  kitImageHandler,
  __setImageMeasureForTests,
  __setFileToDataUriForTests,
  _resetImageHandlerSeamsForTests,
} from './imageHandler';
import { ghostBounds } from './ghost';
import { kitWeaselJsonHandler } from './weaselJsonHandler';
import { registerContentHandler, runIngest, type IngestCtx } from '@weasel-js/core';
import { _resetContentHandlersForTests, rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';
import type { IngestItem } from '@weasel-js/routing';
import { WEASEL_CLIPBOARD_MIME, buildWeaselClipboardText } from '../clipboard';

const svgFile = (name = 'pic.svg', type = 'image/svg+xml') =>
  new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], name, { type });
const item = (f: File, mime = f.type || 'application/octet-stream'): IngestItem =>
  ({ kind: 'file', mime, file: f });

function ctx(overrides: Partial<IngestCtx> = {}): IngestCtx & { insert: { commit: ReturnType<typeof vi.fn> } } {
  return {
    point: null,
    viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    insert: { commit: vi.fn() },
    applyOps: vi.fn(),
    scene: {} as never,
    operands: {} as never,
    deps: {},
    ...overrides,
  } as never;
}

beforeEach(() => {
  _resetContentHandlersForTests();
  _resetSvgHandlerSeamsForTests();
  _resetImageHandlerSeamsForTests();
  __setSvgMeasureForTests(async () => ({ width: 400, height: 300 }));
  __setFileToDataUriForTests(async (f) => `data:${f.type || 'application/octet-stream'};base64,${f.name}`);
});

describe('isSvgFileItem / kitSvgHandler.match', () => {
  it('matches image/svg+xml files', () => {
    expect(isSvgFileItem(item(svgFile()))).toBe(true);
  });

  it('sniffs the .svg extension when the MIME is octet-stream (empty File.type)', () => {
    expect(isSvgFileItem(item(svgFile('logo.svg', '')))).toBe(true);
    expect(isSvgFileItem(item(svgFile('LOGO.SVG', '')))).toBe(true);
  });

  it('rejects non-svg files and string items', () => {
    expect(isSvgFileItem(item(svgFile('photo.png', ''), 'application/octet-stream'))).toBe(false);
    expect(isSvgFileItem({ kind: 'file', mime: 'image/png', file: svgFile('a.png', 'image/png') })).toBe(false);
    expect(isSvgFileItem({ kind: 'string', mime: 'image/svg+xml', text: '<svg/>' })).toBe(false);
  });

  it('outranks kit:image so svg files never reach the raster measure path', () => {
    expect(kitSvgHandler.priority!).toBeGreaterThan(kitImageHandler.priority!);
  });
});

describe('kitSvgHandler — default single-node embed', () => {
  it('inserts ONE image node, fit-clamped and centered on the point', async () => {
    const c = ctx({ point: { x: 100, y: 100 } });
    await kitSvgHandler.handle([item(svgFile())], c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
    expect(c.insert.commit).toHaveBeenCalledWith(
      { x: -100, y: -50, width: 400, height: 300 },
      { kind: 'image', src: 'data:image/svg+xml;base64,pic.svg' },
    );
  });

  it('forces the image/svg+xml MIME onto the data URI for sniffed .svg files', async () => {
    const c = ctx({ point: { x: 0, y: 0 } });
    await kitSvgHandler.handle([item(svgFile('logo.svg', ''))], c);
    const [, extras] = c.insert.commit.mock.calls[0];
    expect(extras.src).toBe('data:image/svg+xml;base64,logo.svg');
  });

  it('assigns the SVG MIME before decoding an extension-matched file', async () => {
    _resetSvgHandlerSeamsForTests();
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:svg');
    class ImageProbe {
      naturalWidth = 20;
      naturalHeight = 10;
      async decode() {}
    }
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL: vi.fn() }));
    vi.stubGlobal('Image', ImageProbe);
    try {
      const file = svgFile('logo.svg', 'application/octet-stream');
      const resolveSrc = vi.fn(async () => 'data:image/svg+xml;base64,AA');
      const c = ctx({ resolveSrc });
      await kitSvgHandler.handle([item(file)], c);
      expect(createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/svg+xml', size: file.size }));
      expect(resolveSrc).toHaveBeenCalledWith(file);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('prefers ctx.resolveSrc over the data-URI embed', async () => {
    const c = ctx({ point: { x: 0, y: 0 }, resolveSrc: async () => 'https://cdn/x.svg' });
    await kitSvgHandler.handle([item(svgFile())], c);
    expect(c.insert.commit.mock.calls[0][1]).toEqual({ kind: 'image', src: 'https://cdn/x.svg' });
  });

  it('a file that fails to measure is skipped with a warn; others proceed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let n = 0;
    __setSvgMeasureForTests(async () => {
      if (n++ === 0) throw new Error('bad svg');
      return { width: 10, height: 10 };
    });
    const c = ctx({ point: { x: 0, y: 0 } });
    await kitSvgHandler.handle([item(svgFile('bad.svg')), item(svgFile('ok.svg'))], c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
  });
});

// ─── text/plain SVG fallback flavor ─────────────────────────────────────────
// Safari drops custom MIMEs AND image/svg+xml from async clipboard writes, so
// a paste of draw's flavor set can arrive as text/plain SVG markup only.

const SVG_TEXT = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
const svgTextItem = (text = SVG_TEXT): IngestItem =>
  ({ kind: 'string', mime: 'text/plain', text });
const matches = (i: IngestItem): boolean =>
  (kitSvgHandler.match as (i: IngestItem) => boolean)(i);

/** Ctx with the weasel-paste seam wired (or not) plus selection mocks, for
 *  precedence tests that run BOTH kit handlers through real runIngest. */
function pasteCtx(withClipboard: boolean) {
  const adapter = {
    ...rootsTree(),
    insertNode: vi.fn(),
    setSelection: vi.fn(),
    getSelection: () => [] as string[],
    getPasteOffset: () => ({ dx: 12, dy: 12 }),
    commitPaste: vi.fn((cb: { items: unknown[] }) =>
      cb.items.map((n, i) => ({ ...(n as object), id: `paste-${i}` }))),
  };
  const c = ctx({
    operands: { get: vi.fn(() => []), set: vi.fn() } as never,
    ...(withClipboard ? { clipboard: { adapter } } : {}),
  });
  return { c, adapter };
}

const weaselItem = (): IngestItem => ({
  kind: 'string',
  mime: WEASEL_CLIPBOARD_MIME,
  text: buildWeaselClipboardText([{ id: 'a', parent: null, pose: { x: 1 }, data: {} }]),
});

describe('sniffSvgText', () => {
  it('accepts a bare <svg> prefix (leading whitespace ok)', () => {
    expect(sniffSvgText(SVG_TEXT)).toBe(true);
    expect(sniffSvgText('  \n<svg>')).toBe(true);
    expect(sniffSvgText('<svg/>')).toBe(true);
  });

  it('accepts an XML declaration and comments before <svg>', () => {
    expect(sniffSvgText('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="x">')).toBe(true);
    expect(sniffSvgText('<?xml version="1.0"?>\n<!-- exported -->\n<svg>')).toBe(true);
  });

  it('accepts processing instructions between other prolog entries', () => {
    expect(sniffSvgText('<?xml version="1.0"?><!-- note --><?xml-stylesheet href="drawing.css"?><svg/>')).toBe(true);
  });

  it('accepts the SVG 1.1 DOCTYPE preamble editors export; rejects HTML doctypes', () => {
    expect(sniffSvgText(
      '<?xml version="1.0" encoding="utf-8"?>\n'
      + '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n'
      + '<svg version="1.1" xmlns="http://www.w3.org/2000/svg">',
    )).toBe(true);
    expect(sniffSvgText('<!DOCTYPE svg>\n<svg>')).toBe(true);
    expect(sniffSvgText('<!DOCTYPE html>\n<html><body>hi</body></html>')).toBe(false);
  });

  it('skips a DOCTYPE with an internal subset, whose declarations hold their own angle brackets', () => {
    expect(sniffSvgText(
      '<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "svg11.dtd" [\n'
      + '  <!ENTITY st0 "fill:#f00;">\n  <!-- a > in a comment -->\n  <!ENTITY ns "a]b>">\n]>\n<svg xmlns="x">',
    )).toBe(true);
    expect(sniffSvgText('<!DOCTYPE svg [ <!ENTITY a "x"> ]>\n<html>')).toBe(false);
    expect(sniffSvgText('<!DOCTYPE svg [ <!ENTITY a "x"> \n<svg>')).toBe(false);
  });

  it('rejects prose, mid-document mentions, JSON, and near-miss tags', () => {
    expect(sniffSvgText('plain prose')).toBe(false);
    expect(sniffSvgText('prose mentioning <svg> later')).toBe(false);
    expect(sniffSvgText('{"weaselClipboard":1,"nodes":[]}')).toBe(false);
    expect(sniffSvgText('<svgg>')).toBe(false);
    expect(sniffSvgText('<div><svg></div>')).toBe(false);
  });
});

describe('kitSvgHandler — text/plain SVG fallback', () => {
  it('matches text/plain carrying SVG markup; declines prose and weasel JSON', () => {
    expect(matches(svgTextItem())).toBe(true);
    expect(matches(svgTextItem('plain prose'))).toBe(false);
    // Weasel wire text is JSON — never claimed by the SVG branch, whether or
    // not the weasel handler is registered.
    expect(matches(svgTextItem(buildWeaselClipboardText([{ id: 'a' }])))).toBe(false);
  });

  it('ingests a text/plain SVG item through the same path as an SVG file', async () => {
    const c = ctx({ point: { x: 100, y: 100 } });
    await kitSvgHandler.handle([svgTextItem()], c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
    const [, extras] = c.insert.commit.mock.calls[0];
    expect(extras.kind).toBe('image');
    expect(extras.src).toMatch(/^data:image\/svg\+xml/);
  });

  it('does NOT double-paste: weasel-JSON wins when both flavors arrive in one event', async () => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    const { c } = pasteCtx(true);
    await runIngest([weaselItem(), svgTextItem()], c);
    expect(c.applyOps).toHaveBeenCalledTimes(1); // the weasel paste
    expect(c.insert.commit).not.toHaveBeenCalled(); // svg fallback declined
  });

  it('the SVG text flavor still ingests when the weasel handler declines (clipboard not wired)', async () => {
    registerContentHandler(kitWeaselJsonHandler);
    registerContentHandler(kitSvgHandler);
    const { c } = pasteCtx(false);
    await runIngest([weaselItem(), svgTextItem()], c);
    expect(c.applyOps).not.toHaveBeenCalled(); // weasel declined inert
    expect(c.insert.commit).toHaveBeenCalledTimes(1); // fallback flavor lands
  });
});

describe('kitSvgHandler — strings typed as SVG', () => {
  it.each(['image/svg+xml', 'web image/svg+xml'])('ingests markup a clipboard typed %s', async (mime) => {
    registerContentHandler(kitSvgHandler);
    const items: IngestItem[] = [{ kind: 'string', mime, text: SVG_TEXT }];
    const c = ctx({ point: { x: 0, y: 0 }, items });
    await runIngest(items, c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
  });

  it('lands one copy when the markup rides typed and as text/plain', async () => {
    registerContentHandler(kitSvgHandler);
    const items: IngestItem[] = [svgTextItem(), { kind: 'string', mime: 'image/svg+xml', text: SVG_TEXT }];
    const c = ctx({ point: { x: 0, y: 0 }, items });
    await runIngest(items, c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
  });
});

describe('one arrival across kit handlers', () => {
  it('lands SVG text beside a file no handler takes, as its ghost shows', async () => {
    registerContentHandler(kitSvgHandler);
    registerContentHandler(kitImageHandler);
    const pdf = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    const items = [item(pdf), svgTextItem()];
    const c = ctx({ point: { x: 0, y: 0 }, items });
    await runIngest(items, c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
    const [bounds] = c.insert.commit.mock.calls[0];
    const [ghost] = ghostBounds(items, c, [kitSvgHandler, kitImageHandler]);
    expect(bounds.x + bounds.width / 2).toBe(ghost.x + ghost.width / 2);
    expect(c.insert.commit.mock.calls[0][1].src).toMatch(/^data:image\/svg\+xml/);
  });

  it('cascades an SVG and a raster dropped together, as their ghost did', async () => {
    __setImageMeasureForTests(async () => ({ width: 400, height: 300 }));
    registerContentHandler(kitSvgHandler);
    registerContentHandler(kitImageHandler);
    const png = new File(['x'], 'b.png', { type: 'image/png' });
    const items = [item(svgFile('a.svg')), item(png)];
    const c = ctx({ point: { x: 100, y: 100 }, items });
    await runIngest(items, c);
    const xs = c.insert.commit.mock.calls.map(([b]) => b.x + b.width / 2).sort((a, b) => a - b);
    const ghosts = ghostBounds(items, c, [kitSvgHandler, kitImageHandler]);
    expect(xs).toEqual(ghosts.map((box) => box.x + box.width / 2));
  });

  it('inserts an SVG file once when its markup rides beside it as text/plain', async () => {
    const items = [item(svgFile('a.svg')), svgTextItem()];
    const c = ctx({ point: { x: 0, y: 0 }, items });
    await kitSvgHandler.handle(items, c);
    expect(c.insert.commit).toHaveBeenCalledTimes(1);
  });
});

/** What `exportDocumentSvg` waits for before it writes: a paint kind that loads on demand, and a face text is laid out in. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type NodeShapeEntry, type RectPose, type RenderDiagnostic } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { textCommand } from '@weasel-js/renderer';
import { FIXTURE_FONT, registerFont } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { solidFill } from '@weasel-js/paint';
import { asPaint, registerPaintKindLoader } from '@weasel-js/paint-kinds';
import { parseSvg } from '../read/parse';
import { id, pagedScene, saved, type DocSpec } from '../testing/documentScene';

const PAGES = [{ id: 'p1', width: 200, height: 200 }];

describe('a paint kind that loads on demand', () => {
  const disposers: (() => void)[] = [];
  afterEach(() => {
    for (const d of disposers.splice(0)) d();
    vi.restoreAllMocks();
  });

  /** A document holding one rect filled by `kind`, declared with a loader and not loaded yet. A loaded kind
   *  stays registered, so each test takes its own. */
  function lazyScene(kind: string, load: () => Promise<never> | undefined = () => undefined) {
    disposers.push(registerPaintKindLoader(kind, async () => load() ?? {
      id: kind, label: kind, seed: () => asPaint({ kind }), colorOf: () => '#123456',
      toSvg: (defId: string) => `<linearGradient id="${defId}" data-kind="${kind}"/>`,
    }));
    const a: DocSpec = {
      id: id('a'), kind: 'mark', layer: 'main', parent: null,
      pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10), fill: { paint: asPaint({ kind }) } },
    };
    return pagedScene(PAGES, [a]);
  }

  it('writes its def in a document, with nothing to report', async () => {
    const heard: RenderDiagnostic[] = [];
    const svg = await saved(lazyScene('test-lazy-document'), { onDiagnostic: (d) => heard.push(d) });
    expect(svg).toContain('data-kind="test-lazy-document"');
    expect(heard).toEqual([]);
  });

  it('writes its def in a selection', async () => {
    expect(await saved(lazyScene('test-lazy-selection'), { roots: ['a'] })).toContain('data-kind="test-lazy-selection"');
  });

  it('still writes the file, and says why the def is missing, when the kind fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const heard: string[] = [];
    const svg = await saved(lazyScene('test-lazy-broken', () => Promise.reject(new Error('offline'))), {
      onDiagnostic: (d) => heard.push(d.message),
    });
    expect(svg).toContain('<svg');
    expect(heard.join(' ')).toMatch(/offline/);
  });
});

describe('text in the lines the canvas lays it out into', () => {
  const realFetch = global.fetch;
  const realBitmap = global.createImageBitmap;

  beforeEach(async () => {
    _resetFontRegistryForTests();
    const encoder = new TextEncoder();
    global.fetch = vi.fn().mockImplementation((url: string) => url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT) })
      : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })) })) as typeof fetch;
    global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
    await registerFont('inter', {}, '/f/inter.json', '/f/inter.png');
  });

  afterEach(() => {
    _resetFontRegistryForTests();
    global.fetch = realFetch;
    global.createImageBitmap = realBitmap;
  });

  const viewBox = (svg: string): number[] => / viewBox="([^"]*)"/.exec(svg)![1]!.split(' ').map(Number);

  it.each(['a text node', 'a text a painter draws with no box'])('fits a selection to %s in the face it loads, as once it is loaded', async (kind) => {
    const style = { fontFamily: 'late', fontSize: 32 };
    const painter: NodeShapeEntry<unknown, RectPose> = {
      id: 'test:label', matches: (n) => (n.data as { painted?: boolean } | undefined)?.painted === true,
      paint: (_n, p) => [textCommand(p.x, p.y, 'AB AB AB', style, undefined, undefined, undefined, { fill: solidFill('#000000') })],
    };
    const t: DocSpec = {
      id: id('t'), kind: 'mark', layer: 'main', parent: null, pose: { x: 5, y: 6, width: 10, height: 10 },
      data: kind === 'a text node' ? { text: 'AB AB AB', style } : { painted: true },
    };
    const loading = registerFont('late', {}, '/f/late.json', '/f/late.png');
    const scene = pagedScene(PAGES, [t]);
    const cold = await saved(scene, { roots: ['t'], painters: [painter] });
    await loading;
    const warm = await saved(scene, { roots: ['t'], painters: [painter] });
    expect(viewBox(cold)).toEqual(viewBox(warm));
    expect(viewBox(warm)[2]).toBeGreaterThan(100);
  });

  // FIXTURE_FONT at 32: 'AB AB' is 96 wide, so a third word wraps at 100.
  it('writes a wrapped node as the lines the canvas draws, and reads it back whole', async () => {
    const t: DocSpec = {
      id: id('t'), kind: 'mark', layer: 'main', parent: null, pose: { x: 5, y: 6, width: 100, height: 100 },
      data: { text: 'AB AB AB', style: { fontFamily: 'inter', fontSize: 32, wrap: true } },
    };
    const svg = await saved(pagedScene(PAGES, [t]), { roots: ['t'] });
    const lines = [...svg.matchAll(/<tspan x="([\d.]+)" y="([\d.]+)" data-weasel-lines="0">([^<]*)</g)];
    expect(lines.map((m) => m[3])).toEqual(['AB AB ', 'AB']);
    expect(lines.map((m) => Number(m[1]))).toEqual([5, 5]);
    expect(Number(lines[1]![2])).toBeGreaterThan(Number(lines[0]![2]));
    const n = parseSvg(svg).nodes[0]!;
    if (n.kind !== 'text') throw new Error('expected text');
    expect(n.text).toBe('AB AB AB');
    expect(n.style?.wrap).toBe(true);
  });
});

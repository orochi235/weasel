import { afterEach, describe, expect, it, vi } from 'vitest';
import { asPaint, getPaintKind, registerPaintKindLoader } from '@weasel-js/paint-kinds';
import { registerMarker } from '@weasel-js/stroke';
import type { Paint } from '@weasel-js/paint';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { registerFontOutlines, registerFont } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import type { SvgNode } from '../types';
import { svgNeeds, warmSvg } from './warm';

afterEach(() => { vi.restoreAllMocks(); });

const INTER_METRICS = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../assets/fonts/inter/inter.json'), 'utf8'));

const RECT = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;

const linear = asPaint({
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 },
  stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
});
const mesh = { kind: 'mesh-gradient', patches: [] } as unknown as Paint;
const late = (id: string) => ({ kind: id }) as unknown as Paint;

function box(paint: Paint): SvgNode {
  return { kind: 'path', path: RECT, fill: { kind: 'gradient', paint } };
}

function text(runs: NonNullable<Extract<SvgNode, { kind: 'text' }>['runs']>, extra = {}): SvgNode {
  return { kind: 'text', x: 0, y: 0, width: 10, height: 10, text: runs.map((r) => r.text).join(''), runs, ...extra };
}

/** A loader standing in for a lazily loaded kind, and its disposer. */
function lazyKind(id: string, fail = false) {
  const load = vi.fn(async () => {
    if (fail) throw new Error(`${id} is offline`);
    return { id, label: id, seed: () => late(id), colorOf: () => undefined };
  });
  return { load, dispose: registerPaintKindLoader(id, load) };
}

describe('svgNeeds', () => {
  it('lists the kinds of fills and strokes, run paints included, through nested groups', () => {
    const nodes: SvgNode[] = [
      {
        kind: 'group',
        children: [{
          kind: 'group',
          children: [{
            kind: 'path', path: RECT, fill: { kind: 'none' },
            stroke: { paint: { kind: 'gradient', paint: late('test-stroke') }, width: 1 },
          } as SvgNode],
        }],
      },
      box(linear),
      text([{ text: 'a', fill: { paint: late('test-run') } }], { fill: { paint: late('test-text') } }),
    ];
    expect(svgNeeds(nodes).paintKinds).toEqual(['test-stroke', 'linear-gradient', 'test-text', 'test-run']);
  });

  it('skips a paint the writer puts inline as a color', () => {
    const nodes = [text([{ text: 'a', fill: { paint: asPaint({ kind: 'solid', color: '#f00' }) } }])];
    expect(svgNeeds(nodes).paintKinds).toEqual([]);
  });

  it('lists the face of a run whose script size the writer reads off font metrics, and no other', () => {
    const nodes: SvgNode[] = [
      text([
        { text: 'x', fontFamily: 'plain' },
        { text: '2', script: 'super', fontFamily: 'keyword' },
        { text: 'n', script: 'sub', baselineShift: -0.3, fontFamily: 'metric', bold: true },
      ]),
    ];
    const fonts = svgNeeds(nodes, { viewBox: RECT }).fonts;
    expect(fonts).toContainEqual({ family: 'metric', weight: 700, style: 'normal' });
    expect(fonts.map((f) => f.family)).not.toContain('plain');
    expect(fonts.map((f) => f.family)).not.toContain('keyword');
  });

  it('lists ordinary run faces measured for the default viewBox', () => {
    const visible = text([{ text: 'hello', fontFamily: 'svg-bounds-face' }]);
    const hidden = text([{ text: 'hello', fontFamily: 'svg-hidden-face' }]);
    const nodes: SvgNode[] = [visible, { kind: 'group', hidden: true, children: [hidden] }];
    expect(svgNeeds(nodes).fonts.map((face) => face.family)).toEqual(['svg-bounds-face']);
  });

  it('lists a live text\'s own face, whose metrics place its first baseline', () => {
    const node = { kind: 'text', x: 0, y: 0, width: 10, height: 10, text: 'a', style: { fontFamily: 'svg-needs-base', fontWeight: 'bold' } } as SvgNode;
    expect(svgNeeds([node]).fonts).toEqual([{ family: 'svg-needs-base', weight: 700, style: 'normal' }]);
    const generic = { ...node, style: { fontFamily: 'sans-serif' } } as SvgNode;
    expect(svgNeeds([generic]).fonts).toEqual([]);
  });

  it('runs its paint pre-pass on strokes as the writer draws them, so a dash that draws nothing asks for no kind', () => {
    const dropped = {
      kind: 'path', path: RECT, fill: { kind: 'none' },
      stroke: { paint: { kind: 'gradient', paint: late('test-dropped') }, width: 1, dash: [Infinity, 1] },
    } as SvgNode;
    expect(svgNeeds([dropped]).paintKinds).toEqual([]);
  });

  it('loads nothing by asking', () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    void registerFont('svg-needs-lazy', {}, '/lazy.json', '/lazy.png', { lazy: true }).catch(() => {});
    svgNeeds([text([{ text: '2', script: 'super', baselineShift: 0.4, fontFamily: 'svg-needs-lazy' }])]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('warmSvg', () => {
  it('loads a used mesh kind', async () => {
    expect(getPaintKind('mesh-gradient')).toBeUndefined();
    await warmSvg([{ kind: 'group', children: [box(mesh)] }]);
    expect(getPaintKind('mesh-gradient')).toBeDefined();
  });

  it('never loads a kind the nodes do not use', async () => {
    const unused = lazyKind('test-unused');
    try {
      await warmSvg([box(linear)]);
      expect(unused.load).not.toHaveBeenCalled();
    } finally {
      unused.dispose();
    }
  });

  it('is not broken by an unrelated kind that fails to load', async () => {
    const broken = lazyKind('test-broken', true);
    const used = lazyKind('test-used');
    try {
      await expect(warmSvg([box(late('test-used'))])).resolves.toBeUndefined();
      expect(used.load).toHaveBeenCalledTimes(1);
      expect(broken.load).not.toHaveBeenCalled();
    } finally {
      broken.dispose();
      used.dispose();
    }
  });

  it('rejects when a kind the nodes use fails to load', async () => {
    const broken = lazyKind('test-used-broken', true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(warmSvg([box(late('test-used-broken'))])).rejects.toThrow(/offline/);
    } finally {
      broken.dispose();
    }
  });

  it('reports a registered outline face that fails to load, when outlining text', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const drop = registerFontOutlines('svg-warm-broken', {}, new ArrayBuffer(4), { parser: () => { throw new Error('bad font file'); } });
    try {
      const report = vi.fn();
      const node = { kind: 'text', x: 0, y: 0, width: 10, height: 10, text: 'a', style: { fontFamily: 'svg-warm-broken' } } as SvgNode;
      await warmSvg([node], { text: 'outline' }, report);
      expect(report).toHaveBeenCalledWith(expect.objectContaining({ kind: 'font', subject: 'svg-warm-broken' }));
    } finally {
      drop();
    }
  });

  it('reports the outline face a request resolves to when that one fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(url.endsWith('.json')
      ? { ok: true, json: () => Promise.resolve(INTER_METRICS) }
      : { ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) })));
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 512, height: 256, close: vi.fn() }));
    try {
      await registerFont('svg-warm-regular', { weight: 400 }, '/regular.json', '/regular.png');
      registerFontOutlines('svg-warm-regular', { weight: 400 }, new ArrayBuffer(4), { parser: () => { throw new Error('bad font file'); } });
      const report = vi.fn();
      const node = { kind: 'text', x: 0, y: 0, width: 10, height: 10, text: 'a', style: { fontFamily: 'svg-warm-regular', fontWeight: 700 } } as SvgNode;
      await warmSvg([node], { text: 'outline' }, report);
      expect(report).toHaveBeenCalledWith(expect.objectContaining({ kind: 'font', subject: 'svg-warm-regular' }));
    } finally {
      vi.unstubAllGlobals();
      _resetFontOutlinesForTests();
      _resetFontRegistryForTests();
    }
  });

  it('loads the paint used by an outlined head with a native marker writer', async () => {
    const { load, dispose } = lazyKind('test-outlined-head');
    const removeMarker = registerMarker({
      id: 'test-outlined-head', path: () => RECT, fill: late('test-outlined-head'),
      toSvg: (id) => `<marker id="${id}"/>`,
    });
    const node: SvgNode = {
      kind: 'path', path: RECT, fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, nib: { angle: 0, ratio: 0.5 }, markerMid: 'test-outlined-head' },
    };
    try {
      await warmSvg([node]);
      expect(load).toHaveBeenCalledOnce();
    } finally {
      removeMarker();
      dispose();
    }
  });

  it('passes over a kind nothing registered, which the export warns about instead', async () => {
    await expect(warmSvg([box(late('test-nobody'))])).resolves.toBeUndefined();
  });

  it('loads the face a script run is sized from, and not one that is merely named', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    void registerFont('svg-warm-metric', {}, '/metric.json', '/metric.png', { lazy: true }).catch(() => {});
    void registerFont('svg-warm-plain', {}, '/plain.json', '/plain.png', { lazy: true }).catch(() => {});
    await warmSvg([text([
      { text: 'x', fontFamily: 'svg-warm-plain' },
      { text: '2', script: 'super', baselineShift: 0.4, fontFamily: 'svg-warm-metric' },
    ])], { viewBox: RECT }).catch(() => {});
    const urls = fetch.mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('/metric.json');
    expect(urls).not.toContain('/plain.json');
  });
});

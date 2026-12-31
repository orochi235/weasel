import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { addOnPages, createPageRun, createScene, placedPagesOf, type RectPose } from '@weasel-js/core';
import { boundsOfPath, pathFromD } from '@weasel-js/geom';
import { registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { exportRegionSvg } from './regionSvg';

const BARS: OutlineFace = {
  unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.6, kernOf: () => 0, glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z',
};

const BOX = { x: 20, y: 20, width: 120, height: 60 };

function headline(style: Record<string, unknown> = { fontFamily: 'bars', fontSize: 100 }) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const data = { text: 'HEADLINE', style, fill: { paint: { kind: 'solid', color: '#000' } }, fit: 'shrink' };
  scene.untracked(() => scene.batch('Load', () => {
    createPageRun(scene, [{ id: 'p1', width: 200, height: 100 }]);
    addOnPages(scene, [{ id: 't', kind: 'mark', layer: 'main', pose: BOX, data }] as never);
  }));
  return { scene, page: placedPagesOf(scene)[0]! };
}

beforeEach(() => {
  registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => BARS });
});
afterEach(() => {
  _resetFontOutlinesForTests();
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
});

describe("exportRegionSvg's text modes", () => {
  it('writes live text by default', async () => {
    const { scene, page } = headline();
    expect(await exportRegionSvg(scene, page)).toContain('<text');
  });

  it("writes a shrink-to-fit headline as outlines inside its box with text: 'outline'", async () => {
    const { scene, page } = headline();
    const warnings: string[] = [];
    const svg = await exportRegionSvg(scene, page, { text: 'outline', onDiagnostic: (d) => warnings.push(d.message) });
    expect(warnings).toEqual(['text that shrinks to fit is written at its fitted size and no longer refits']);
    expect(svg).not.toContain('<text');
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const ds = [...doc.querySelectorAll('path')].filter((p) => !p.closest('clipPath')).map((p) => p.getAttribute('d')!).filter(Boolean);
    expect(ds.length).toBeGreaterThan(0);
    const b = boundsOfPath(pathFromD(ds.join(' ')));
    expect(b.x).toBeGreaterThanOrEqual(BOX.x - 1e-6);
    expect(b.x + b.width).toBeLessThanOrEqual(BOX.x + BOX.width + 1e-6);
    expect(b.y + b.height).toBeLessThanOrEqual(BOX.y + BOX.height + 1e-6);
  });

  it("embeds a face registered under a generic name without warning that the family it writes is unregistered", async () => {
    const buf = readFileSync(resolve(import.meta.dirname, '../../../../assets/fonts/inter/inter.ttf'));
    // Built in this realm: the registry tells a buffer by `instanceof ArrayBuffer`.
    const bytes = new ArrayBuffer(buf.byteLength);
    new Uint8Array(bytes).set(buf);
    registerFontOutlines('sans-serif', {}, bytes);
    const { scene, page } = headline({ fontSize: 40 });
    const diagnostics: string[] = [];
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const svg = await exportRegionSvg(scene, page, { text: 'embed', onDiagnostic: (d) => diagnostics.push(d.message) });
      expect(svg).toContain('@font-face{font-family:"sans-serif"');
      expect(diagnostics).toEqual(['text that shrinks to fit is written at its fitted size and no longer refits']);
      expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([]);
    } finally {
      warn.mockRestore();
    }
  });
});

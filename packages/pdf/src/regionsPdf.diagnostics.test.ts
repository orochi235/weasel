/** What a PDF export reports drawing without, through `@weasel-js/export`'s common `onDiagnostic`, and its strict refusal. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type NodeShapeEntry, type RectPose, registerNodeShape } from '@weasel-js/core';
import { getImageBitmap, imageStatus } from '@weasel-js/renderer';
import { ExportIncompleteError, exportRegions, type ExportDiagnostic } from '@weasel-js/export';
import { plainScene } from '@weasel-js/export/testing/plainScene';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import { exportRegionsPdf, registerPdfExport } from './regionsPdf';

const drops: (() => void)[] = [];
beforeEach(() => {
  _resetImageCacheForTests();
  __setImageLoaderForTests(async () => { throw new Error('404'); });
});
afterEach(() => {
  for (const drop of drops.splice(0)) drop();
  _resetImageCacheForTests();
});

function withLostPicture() {
  const { scene, pages } = plainScene();
  scene.add({ id: 'i', kind: 'mark', layer: 'main', parent: null, pose: { x: 300, y: 10, width: 20, height: 20 }, data: { image: { src: '/gone.png' } } } as never);
  return { scene, pages };
}

describe('exportRegionsPdf diagnostics', () => {
  it('names a picture on a later page that failed to load, and still writes every page', async () => {
    const { scene, pages } = withLostPicture();
    const heard: ExportDiagnostic[] = [];
    const blob = await exportRegionsPdf(scene, pages, { compress: false, onDiagnostic: (d) => heard.push(d) });
    expect(blob.type).toBe('application/pdf');
    expect(heard).toEqual([expect.objectContaining({ kind: 'image', subject: '/gone.png' })]);
  });

  it('reports nothing for pages it writes whole', async () => {
    const { scene, pages } = plainScene();
    const heard: ExportDiagnostic[] = [];
    await exportRegionsPdf(scene, pages, { compress: false, onDiagnostic: (d) => heard.push(d) });
    expect(heard).toEqual([]);
  });

  it('writes nothing under strict, through the pdf format too', async () => {
    const { scene, pages } = withLostPicture();
    await expect(exportRegionsPdf(scene, pages, { compress: false, strict: true })).rejects.toBeInstanceOf(ExportIncompleteError);
    drops.push(registerPdfExport());
    await expect(exportRegions(scene, pages, 'pdf', { compress: false, strict: true })).rejects.toThrow(/\/gone\.png/);
  });

  it('names a picture only the painter registered while another loaded asks for', async () => {
    const lossy = (paint: NodeShapeEntry<unknown, RectPose>['paint']) => drops.push(registerNodeShape<unknown, RectPose>({
      id: 'test:lossy', matches: (node) => (node.data as { lossy?: boolean } | undefined)?.lossy === true, paint,
    }, { priority: 'high', replace: true }));
    getImageBitmap('/gone.png');
    await vi.waitFor(() => expect(imageStatus('/gone.png')).toBe('error'));
    const run = async (strict: boolean) => {
      const { scene, pages } = plainScene();
      scene.add({ id: 'x', kind: 'mark', layer: 'main', parent: null, pose: { x: 150, y: 10, width: 20, height: 20 }, data: { lossy: true } } as never);
      let swapped = false;
      lossy(() => {
        // Registered once the warmed plan is made, before the plan written is.
        if (!swapped) queueMicrotask(() => lossy(() => {
          getImageBitmap('/gone.png');
          return [];
        }));
        swapped = true;
        return [];
      });
      const heard: ExportDiagnostic[] = [];
      const done = exportRegionsPdf(scene, pages, { compress: false, strict, onDiagnostic: (d) => heard.push(d) });
      if (strict) await expect(done).rejects.toBeInstanceOf(ExportIncompleteError);
      else await done;
      return heard;
    };
    for (const strict of [false, true]) {
      expect(await run(strict)).toEqual([expect.objectContaining({ kind: 'image', subject: '/gone.png' })]);
      for (const drop of drops.splice(0)) drop();
    }
  });
});

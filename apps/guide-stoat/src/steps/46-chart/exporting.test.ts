import { afterEach, expect, it } from 'vitest';
import { placedPagesOf, renamePage } from '@weasel-js/core';
import { registerExportFormat, type ExportFormat } from '@weasel-js/export';
import { createFirstScene } from './document';
import { exportBoxes } from './exporting';
import { exportBoxes as exportBoxes40 } from '../40-export/exporting';
import { exportBoxes as exportBoxes47 } from '../47-diagram/exporting';

type Export = (...args: Parameters<typeof exportBoxes>) => ReturnType<typeof exportBoxes>;

let release = () => {};
afterEach(() => release());

/** An SVG format that reads its regions, lets `meanwhile` edit the document as a load would, and reads them again, as
 *  an export does when the document changed while it loaded. */
function svgThatWaits(meanwhile: () => void) {
  const format: ExportFormat = {
    id: 'svg', label: 'SVG', mimeType: 'image/svg+xml', extension: 'svg', multiRegion: false,
    async export(scene, regions) {
      const read = () => (typeof regions === 'function' ? regions(scene) : regions);
      read();
      await Promise.resolve();
      meanwhile();
      return new Blob([read().map((r) => r.name).join()]);
    },
  };
  release = registerExportFormat(format);
}

it.each([
  ['46', exportBoxes],
  ['40', exportBoxes40 as unknown as Export],
  ['47', exportBoxes47 as unknown as Export],
])('step %s names the file for the page as the export drew it, renamed while it waited', async (_step, run) => {
  const scene = createFirstScene();
  const [first] = placedPagesOf(scene);
  svgThatWaits(() => renamePage(scene, first!.id, 'Renamed'));
  const file = await run(scene, 'svg', [first!], () => {});
  expect(await file.blob.text()).toBe('Renamed');
  expect(file.name).toBe('stoat - Renamed.svg');
});

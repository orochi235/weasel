/** The pages a PDF export writes, read back from the file. */
import { describe, expect, it } from 'vitest';
import { plainScene } from '@weasel-js/export/testing/plainScene';
import { checkPdf } from './pdfCheck.fixture';
import { readContent } from './pdfReader.fixture';
import { exportRegionsPdf } from './regionsPdf';

function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => fail(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('exportRegionsPdf', () => {
  it('cuts a page at its own edges when one side rounds up to whole points and the other down', async () => {
    const { scene } = plainScene();
    const blob = await exportRegionsPdf(scene, [{ x: 0, y: 0, width: 101, height: 103 }], { compress: false });
    const { pdf } = checkPdf(await bytesOf(blob));
    const rects = [...pdf.objects.values()].flatMap((o) => (o.stream ? readContent(o.stream.data) : []))
      .filter((o) => o.op === 're').map((o) => o.args);
    expect(rects).toContainEqual([0, 0, 75.75, 77.25]);
  });
});
